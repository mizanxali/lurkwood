import { instinct, legalActions, type Action, type BattleState, type Ending } from '../src/core/battle';
import { powerOf, trainingCap } from '../src/core/creature';
import { Rng } from '../src/core/rng';
import { capacity, creatureOf, type Save } from '../src/core/save';
import { STAT_KEYS } from '../src/core/species';
import { MAX_ROAMING } from '../src/core/tuning';
import { log } from '../src/dev/log';
import type { GameStore } from '../src/state/store';
import type { LiveBattle, NearbyTrainer } from '../src/state/types';
import type { Temper } from './cast';

const STEP = 250;
const S = 1000;
/** How long an ended raid waits for its creature before it is put away. */
const HAND_OVER_WAIT = 90 * S;
/** A duel whose other side went quiet is given up. */
const DUEL_PATIENCE = 90 * S;
const SULK = 90 * S;
/** Berries kept back, so there is always enough for a bubble. */
const PURSE = 45;

export interface BrainOptions {
  /** Goes stealing on its own. */
  steal?: boolean;
  /** Takes the controls when it is raided, instead of leaving it to instinct. */
  defend?: boolean;
  /** Never picks these on its own: the other trainers on this Mac. */
  spare?: (address: string) => boolean;
  clock?: () => number;
  rng?: Rng;
}

export interface Outcome {
  ok: boolean;
  /** `stolen`, how the fight ended, or why there was none. */
  what: Ending | 'stolen' | 'pending' | 'refused';
  why?: string;
}

/**
 * Plays the game the way a person does: it reads the view the screens read and
 * calls the actions the buttons call. It knows no rule the store does not check.
 */
export class Brain {
  private timer: ReturnType<typeof setInterval> | null = null;
  private due = new Map<string, number>();
  private avoid = new Map<string, number>();
  private ended: ((o: Outcome) => void) | null = null;
  private busy = false;
  private clock: () => number;
  private rng: Rng;

  constructor(private store: GameStore, private temper: Temper, private o: BrainOptions = {}) {
    this.clock = o.clock ?? Date.now;
    this.rng = o.rng ?? new Rng(`${temper.alias}:${Math.random()}`);
  }

  start() {
    this.timer ??= setInterval(() => {
      try {
        this.step();
      } catch (e) {
        log('brain', String((e as Error)?.stack ?? e));
      }
    }, STEP);
  }

  stop() {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  set(o: Pick<BrainOptions, 'steal' | 'defend'>) {
    this.o = { ...this.o, ...o };
  }

  // Orders ---------------------------------------------------------------------

  /** Raids one creature now and resolves when it is over, whatever came of it. */
  async raid(trainer: string, creatureId: string): Promise<Outcome> {
    const v = this.store.getView();
    if (v.battle || v.busy || this.busy) return { ok: false, what: 'refused', why: 'It is busy with something else.' };
    this.busy = true;
    try {
      if (v.save && v.save.creatures.length >= capacity(v.save)) this.makeRoom(v.save);
      const before = v.toast?.id;
      const over = new Promise<Outcome>(resolve => {
        this.ended = resolve;
      });
      await this.store.actions.raid(trainer, creatureId);
      const after = this.store.getView();
      if (after.battle?.kind === 'raid') return await over;
      this.ended = null;
      return { ok: false, what: 'refused', why: after.toast?.id !== before ? after.toast?.text : undefined };
    } finally {
      this.busy = false;
    }
  }

  // One step ---------------------------------------------------------------------

  private step() {
    const v = this.store.getView();
    if (!v.save) return;
    if (v.battle) return this.fight(v.battle, v.save);
    if (v.invite) {
      if (this.thought(`invite:${v.invite.id}`)) {
        log('takes up the duel with', v.invite.alias);
        this.store.actions.answerInvite(true);
      }
      return;
    }
    if (this.o.defend && v.alert && v.save.hosted) {
      if (this.thought(`alert:${v.save.hosted.raidId}`)) this.store.actions.defend();
      return;
    }
    if (v.busy || this.busy) return;
    if (this.every('chores', 5 * S)) this.chores(v.save);
    else if (this.every('bubble', this.temper.bubbleEvery)) this.bubble(v.save);
    else if (this.o.steal && this.every('steal', this.temper.stealEvery)) this.prowl(v.save, v.nearby);
  }

  /** True once per `ms`, give or take a third, and never right at the start. */
  private every(what: string, ms: number): boolean {
    const now = this.clock();
    const at = this.due.get(what);
    if (at !== undefined && at > now) return false;
    this.due.set(what, now + Math.floor((ms * this.rng.range(67, 133)) / 100));
    return at !== undefined;
  }

  /** True once the trainer has thought this over for as long as it tends to. */
  private thought(what: string): boolean {
    const now = this.clock();
    const at = this.due.get(what);
    if (at === undefined) this.due.set(what, now + this.rng.range(...this.temper.pace));
    if (at === undefined || at > now) return false;
    this.due.delete(what);
    return true;
  }

  // Fighting ----------------------------------------------------------------------

  private fight(b: LiveBattle, s: Save) {
    const now = this.clock();
    const mark = `quiet:${b.kind}:${b.state.setup.seed}:${b.seq}:${b.state.ending}`;
    let since = this.due.get(mark);
    if (since === undefined) {
      for (const k of this.due.keys()) if (k.startsWith('quiet:')) this.due.delete(k);
      this.due.set(mark, (since = now));
    }
    const quiet = now - since;

    if (b.state.ending) {
      if (b.handOver === 'pending' && quiet < HAND_OVER_WAIT) return;
      if (!this.thought(`close:${b.state.setup.seed}`)) return;
      const { ending } = b.state;
      const flip = b.mySide === 1 && (ending === 'won' || ending === 'lost');
      log(b.kind, 'over:', flip ? (ending === 'won' ? 'lost' : 'won') : ending, `after ${b.state.round} rounds`);
      this.store.actions.closeBattle();
      if (b.kind === 'raid') this.report(b);
      return;
    }
    if (b.waiting) {
      const left = b.kind === 'duel' ? quiet > DUEL_PATIENCE : b.kind === 'defence' && !s.hosted;
      if (left) {
        log(b.kind, 'given up: the other side went quiet');
        this.store.actions.closeBattle();
      }
      return;
    }
    if (this.thought(`move:${b.state.setup.seed}:${b.state.round}`)) this.store.actions.act(this.move(b.state, b.mySide));
  }

  private move(s: BattleState, side: 0 | 1): Action {
    const foe = s.teams[1][s.active[1]];
    const snare = side === 0 && legalActions(s, side).some(a => a.t === 'snare');
    return snare && foe.hp < foe.stats.hp * this.temper.snareBelow ? { t: 'snare' } : instinct(s, side);
  }

  private report(b: LiveBattle) {
    const done = this.ended;
    this.ended = null;
    const { ending } = b.state;
    if (ending !== 'caught') done?.({ ok: ending === 'won', what: ending! });
    else if (b.handOver === 'done') done?.({ ok: true, what: 'stolen' });
    else if (b.handOver === 'pending') done?.({ ok: true, what: 'pending' });
    else done?.({ ok: false, what: 'caught', why: b.handOver?.failed });
  }

  // Life in the den -----------------------------------------------------------------

  /** At most one thing at a time, so it reads like someone tapping. */
  private chores(s: Save) {
    const a = this.store.actions;
    const now = this.clock();
    const full = s.creatures.length >= capacity(s);
    const egg = s.eggs.find(e => e.hatchAt <= now);
    if (egg && !full) {
      const c = a.hatch(egg.id);
      if (c) log('hatched', c.species, `level ${c.level}`, c.rarity);
      return;
    }
    const idle = s.creatures.filter(c => !s.roaming.includes(c.id)).sort((x, y) => powerOf(y) - powerOf(x));
    if (s.roaming.length < MAX_ROAMING && idle.length) {
      log('sends out', idle[0].species);
      return a.setRoaming(idle[0].id, true);
    }
    if (full && (egg || this.o.steal) && this.makeRoom(s)) return;
    if (s.berries >= PURSE * 2 && this.rng.chance(300)) {
      const c = creatureOf(s, this.rng.pick(s.roaming));
      const stat = this.rng.pick(STAT_KEYS);
      if (c && (c.training[stat] ?? 0) < trainingCap(c.level)) a.train(c.id, stat);
    }
  }

  /** Lets the weakest one in the den go. */
  private makeRoom(s: Save): boolean {
    const [weakest] = s.creatures
      .filter(c => !c.starter && !s.roaming.includes(c.id))
      .sort((x, y) => powerOf(x) - powerOf(y));
    if (!weakest) return false;
    log('lets go', weakest.species, `level ${weakest.level}`);
    this.store.actions.release(weakest.id);
    return true;
  }

  /** Shields its best one, but always leaves something to steal. */
  private bubble(s: Save) {
    const now = this.clock();
    const open = s.roaming
      .map(id => creatureOf(s, id)!)
      .filter(c => c && !c.starter && !(s.bubbles[c.id] > now) && s.hosted?.creatureId !== c.id)
      .sort((x, y) => powerOf(y) - powerOf(x));
    if (open.length < 2 || s.berries < PURSE) return;
    log('puts a bubble around', open[0].species);
    this.store.actions.bubble(open[0].id);
  }

  // Stealing on its own ----------------------------------------------------------------

  private prowl(s: Save, nearby: NearbyTrainer[]) {
    const now = this.clock();
    if (s.hunt || s.snares < 1 || s.creatures.length >= capacity(s)) return;
    const prey = nearby
      .filter(t => !this.o.spare?.(t.address) && (this.avoid.get(t.address) ?? 0) <= now)
      .flatMap(t => t.creatures.map(c => ({ t, c })))
      .filter(({ t, c }) =>
        !c.starter && !c.raided && !c.bubble && (c.revenge || (!t.mercy && t.coolUntil <= now)));
    if (!prey.length) return;
    const { t, c } = prey.find(p => p.c.revenge) ?? this.rng.pick(prey);
    log('goes after', t.alias, 'for', c.species, `level ${c.level}`);
    this.raid(t.address, c.id).then(o => {
      if (o.what === 'refused') this.avoid.set(t.address, this.clock() + SULK);
      log('raid:', o.what, o.why ?? '');
    });
  }
}
