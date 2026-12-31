import {
  activeOf, catchChance, instinct, isLegal, legalActions, playRound, startBattle,
  type Action, type BattleState,
} from '../../core/battle';
import { remember } from '../../core/collection';
import { makeCreature, nameOf, type Creature, type Link } from '../../core/creature';
import {
  acceptCreature, beginHunt, collectSpoils, draftLink, dropHunt, finishSpar, handOver, huntState,
  noteDefence, openRaid, prepareRaid, REFUSALS, recordRound, teamOf,
} from '../../core/raid';
import { freshSeed, Rng } from '../../core/rng';
import {
  award, creatureOf, equip, GameError, hatch, isWanted, makeLead, meet, newSave, note, raiseBubble,
  release, setRoaming, tick, train, trainerLevel, type Save,
} from '../../core/save';
import type { Rarity, SpeciesId } from '../../core/species';
import type { GameActions, GameView, LiveBattle, MeshStatus, NearbyTrainer, Range } from '../../state/types';

/**
 * Everything the screens can meet, without a radio. It keeps whole saves for
 * three made-up neighbours and runs the real rules between them and the player.
 */

interface Rival {
  save: Save;
  range: Range;
  here: boolean;
  coolUntil: number;
}

const rng = () => new Rng(freshSeed() + Date.now());

type Seedling = [SpeciesId, number, Rarity, Partial<Creature>?];

const rival = (alias: string, xp: number, heat: number, team: Seedling[]): Save => {
  const now = Date.now();
  const me = `fake:${alias.toLowerCase()}`;
  const base = newSave(alias, me, 'fox', now, rng());
  const creatures = team.map(([species, level, rarity, over]) =>
    makeCreature(rng(), me, now, { species, level, rarity, loyalty: 70, ...over }));
  return { ...base, creatures, roaming: creatures.map(c => c.id), trainerXp: xp, heat, heatAt: now };
};

const link = (from: string, alias: string, to: string, at: number, n: number): Link =>
  ({ from, alias, to, at, n, key: '', sig: '' });

export type Scene =
  | 'fresh' | 'forest' | 'empty' | 'raid' | 'defence' | 'spar' | 'duel' | 'alert' | 'invite'
  | 'evolve' | 'busy' | 'toasts' | 'egg' | 'berries' | 'no-permission' | 'error' | 'starting' | 'late' | 'rich';

export class FakeGame {
  view: GameView = {
    ready: true, save: null, now: Date.now(), mesh: 'on', nearby: [], battle: null,
    alert: null, invite: null, toast: null, busy: null,
  };
  readonly actions: GameActions;
  /** The next catch gets lost on the way home. */
  failNext = false;
  private listeners = new Set<() => void>();
  private rivals: Rival[] = [];
  private host: Rival | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;
  private toastId = 0;

  constructor() {
    const soft = <A extends unknown[], R>(f: (...a: A) => R, fallback: R) => (...a: A): R => {
      try {
        return f(...a);
      } catch (e) {
        this.say(e instanceof GameError ? e.message : String(e), 'bad');
        return fallback;
      }
    };
    const change = <A extends unknown[]>(f: (s: Save, ...a: A) => Save) =>
      soft((...a: A) => this.keep(f(this.fresh(), ...a)), undefined);
    this.actions = {
      begin: async (alias, starter) => {
        this.set({ busy: 'Waking the forest...' });
        await this.later(700);
        this.keep(newSave(alias, 'fake:me', starter, Date.now(), rng()));
        this.set({ busy: null, mesh: 'starting' });
        await this.later(1200);
        this.populate();
        this.set({ mesh: 'on' });
      },
      raid: async (who, id) => this.raid(who, id),
      spar: soft(() => this.spar(), undefined),
      act: soft(a => this.act(a), undefined),
      closeBattle: () => this.set({ battle: null }),
      defend: soft(() => this.defend(), undefined),
      dismissAlert: () => this.set({ alert: null }),
      setRoaming: change(setRoaming),
      makeLead: change(makeLead),
      release: change(release),
      train: change(train),
      equip: change(equip),
      bubble: change((s: Save, id: string) => raiseBubble(s, id, Date.now())),
      hatch: soft((id: string): Creature | null => {
        const r = hatch(this.fresh(), id, Date.now(), rng());
        this.keep(r.save);
        return r.creature;
      }, null),
      challenge: async who => {
        const r = this.rivals.find(x => x.save.me === who);
        if (!r) return;
        this.set({ busy: `Waiting for ${r.save.alias}...` });
        await this.later(1500);
        this.set({ busy: null });
        this.duel(r, 0);
      },
      answerInvite: yes => {
        this.set({ invite: null });
        if (yes) this.duel(this.rivals[1], 1);
      },
      clearToast: () => this.set({ toast: null }),
      retryMesh: async () => {
        this.set({ mesh: 'starting' });
        await this.later(1200);
        this.set({ mesh: 'on' });
      },
      reset: async () => {
        this.set({ busy: 'Leaving the forest...' });
        await this.later(700);
        this.rivals = [];
        this.set({ save: null, busy: null, battle: null, nearby: [], alert: null, invite: null });
      },
    };
  }

  subscribe = (f: () => void) => {
    this.listeners.add(f);
    this.timer ??= setInterval(() => this.pulse(), 1000);
    return () => {
      this.listeners.delete(f);
      if (!this.listeners.size && this.timer) {
        clearInterval(this.timer);
        this.timer = null;
      }
    };
  };
  getView = () => this.view;

  /** Jumps to a place in the game. Used by the menu in Preview. */
  show(scene: Scene) {
    if (scene === 'fresh') {
      this.rivals = [];
      return this.set({ save: null, battle: null, nearby: [], alert: null, invite: null, mesh: 'on' });
    }
    if (!this.view.save) this.settle();
    if (!this.rivals.length) this.populate();
    const s = this.fresh();
    switch (scene) {
      case 'forest':
        this.rivals.forEach(r => { r.here = true; });
        this.set({ battle: null, alert: null, invite: null, busy: null, mesh: 'on' });
        break;
      case 'empty':
        this.rivals.forEach(r => { r.here = false; });
        this.set({ battle: null, mesh: 'on' });
        break;
      case 'raid':
        this.keep({ ...s, snares: 3 });
        this.raid(this.rivals[0].save.me, this.rivals[0].save.roaming[1]);
        break;
      case 'late':
        this.failNext = true;
        break;
      case 'alert': this.robMe(); break;
      case 'defence':
        this.robMe();
        this.defend();
        break;
      case 'spar': this.spar(); break;
      case 'duel': this.duel(this.rivals[1], 1); break;
      case 'invite':
        this.set({ invite: { id: 'i', from: this.rivals[1].save.me, alias: this.rivals[1].save.alias } });
        break;
      case 'evolve': {
        const c = s.creatures.find(x => x.level < 20) ?? s.creatures[0];
        const goal = c.level < 10 ? 10 : 20;
        let next = s;
        while (creatureOf(next, c.id)!.level < goal) next = award(next, c.id, 40, Date.now());
        this.keep(next);
        break;
      }
      case 'busy':
        this.set({ busy: 'Creeping closer...' });
        this.later(2600).then(() => this.set({ busy: null }));
        break;
      case 'toasts':
        this.say('You met Wren. Something left an egg!', 'good');
        this.later(2600).then(() => this.say('Three can roam at once.', 'plain'));
        this.later(5200).then(() => this.say('Zed made off with Hootle!', 'bad'));
        break;
      case 'egg':
        this.keep({ ...s, eggs: s.eggs.map((e, i) => (i ? e : { ...e, hatchAt: 0 })) });
        break;
      case 'berries': this.keep({ ...s, berries: s.berries + 200 }); break;
      case 'rich': this.settle(); break;
      default: this.set({ mesh: scene as MeshStatus });
    }
    this.pulse();
  }

  // ---------------------------------------------------------------------------

  private set(p: Partial<GameView>) {
    this.view = { ...this.view, ...p, now: Date.now() };
    this.listeners.forEach(f => f());
  }

  private keep(save: Save) {
    this.set({ save: remember(save) });
  }

  private fresh(): Save {
    if (!this.view.save) throw new GameError('save', 'No save yet.');
    return tick(this.view.save, Date.now());
  }

  private say(text: string, tone: 'good' | 'bad' | 'plain') {
    this.set({ toast: { id: ++this.toastId, text, tone } });
  }

  private later = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

  private pulse() {
    if (this.view.save) this.view = { ...this.view, save: tick(this.view.save, Date.now()) };
    this.set({ nearby: this.nearby() });
  }

  private nearby(): NearbyTrainer[] {
    const s = this.view.save;
    const now = Date.now();
    if (!s) return [];
    return this.rivals.filter(r => r.here).map(r => ({
      address: r.save.me, alias: r.save.alias, level: trainerLevel(r.save), heat: r.save.heat,
      wanted: isWanted(r.save.heat), range: r.range, mercy: r.save.mercyUntil > now, coolUntil: r.coolUntil,
      creatures: r.save.roaming.map(id => creatureOf(r.save, id)!).map(c => ({
        id: c.id, species: c.species, level: c.level, rarity: c.rarity, starter: !!c.starter,
        bubble: r.save.bubbles[c.id] > now, raided: false,
        revenge: s.grudges.some(g => g.creatureId === c.id),
      })),
    }));
  }

  /** Three neighbours who between them show every mark a creature can wear. */
  private populate() {
    const now = Date.now();
    const zed = rival('Zed', 260, 64, [
      ['fox', 11, 'rare', { starter: true }], ['owl', 6, 'epic'], ['mole', 5, 'common'],
    ]);
    const wren = rival('Wren', 700, 8, [
      ['jackalope', 12, 'legendary'], ['axolotl', 9, 'common'], ['moth', 21, 'exotic'],
    ]);
    const old = rival('Old Bram', 1600, 0, [['mole', 22, 'epic'], ['fox', 7, 'common']]);
    wren.bubbles = { [wren.roaming[1]]: now + 280_000 };
    this.rivals = [
      { save: zed, range: 'near', here: true, coolUntil: 0 },
      { save: wren, range: 'mid', here: true, coolUntil: 0 },
      { save: old, range: 'far', here: true, coolUntil: now + 400_000 },
    ];
    const s = this.view.save;
    if (s) {
      const lost = wren.creatures[0];
      let next: Save = {
        ...s,
        grudges: [{ creatureId: lost.id, name: nameOf(lost), thief: wren.me, thiefAlias: 'Wren', at: now - 40 * 60_000 }],
      };
      for (const r of this.rivals) next = meet(next, r.save.me, r.save.alias, now - 60_000, rng());
      this.keep(next);
    }
    this.pulse();
  }

  /** A save with some history behind it. */
  private settle() {
    const now = Date.now();
    const me = 'fake:me';
    let s = newSave('Mizan', me, 'fox', now - 90 * 60_000, rng());
    const wild = (species: SpeciesId, level: number, rarity: Rarity, over: Partial<Creature> = {}) =>
      makeCreature(rng(), me, now - 80 * 60_000, { species, level, rarity, loyalty: 72, ...over });
    s = {
      ...s, trainerXp: 420, berries: 148, snares: 2, snareAt: now - 70_000, heat: 32, heatAt: now, steals: 2, defends: 3,
      roamAt: now,
      creatures: [
        { ...s.creatures[0], level: 9, xp: 60, training: { ea: 3, spd: 1 }, relic: 'moon-shard' },
        wild('owl', 8, 'epic', {
          loyalty: 34, bornTo: 'fake:zed', thefts: 2, bornAt: now - 26 * 3600_000,
          chain: [link('fake:zed', 'Zed', 'fake:wren', now - 3 * 3600_000, 1), link('fake:wren', 'Wren', me, now - 25 * 60_000, 2)],
        }),
        wild('mole', 7, 'rare'),
        wild('axolotl', 12, 'legendary', { training: { hp: 4, ed: 2 } }),
        wild('jackalope', 4, 'common'),
        wild('moth', 20, 'exotic'),
      ],
      relics: ['river-bell', 'wolf-tooth', 'amber-eye'],
      eggs: [{ id: 'e1', from: 'Wren', hatchAt: now + 48_000 }, { id: 'e2', from: '', hatchAt: now - 1 }],
    };
    s.roaming = s.creatures.slice(0, 3).map(c => c.id);
    s.bubbles = { [s.creatures[1].id]: now + 212_000 };
    s = note(s, now - 40 * 60_000, 'lost', 'Wren stole Twigbit');
    s = note(s, now - 31 * 60_000, 'defended', 'Pebblit fought off Zed');
    s = note(s, now - 25 * 60_000, 'stole', 'You stole Hootle from Wren');
    s = note(s, now - 12 * 60_000, 'evolved', 'Plipple grew into Gillgulp');
    s = note(s, now - 6 * 60_000, 'hatched', 'Zizzle hatched');
    this.keep(s);
    this.populate();
  }

  // Fights ----------------------------------------------------------------------

  private start(kind: LiveBattle['kind'], state: BattleState, mySide: 0 | 1, foeAlias: string) {
    this.set({
      alert: null,
      battle: { kind, state, mySide, foeAlias, seq: 0, events: [], waiting: false, spoils: null, handOver: null },
    });
  }

  private patch(p: Partial<LiveBattle>) {
    if (this.view.battle) this.set({ battle: { ...this.view.battle, ...p } });
  }

  private async raid(who: string, creatureId: string) {
    const r = this.rivals.find(x => x.save.me === who);
    if (!r || this.view.battle) return;
    try {
      const req = prepareRaid(this.fresh(), creatureId);
      this.set({ busy: 'Creeping closer...' });
      await this.later(900);
      const { save, reply } = openRaid(r.save, 'fake:me', req, Date.now(), rng());
      r.save = save;
      this.host = r;
      const s = beginHunt(this.fresh(), who, r.save.alias, req, reply, Date.now());
      this.keep(s);
      this.start('raid', huntState(s.hunt!), 0, r.save.alias);
    } catch (e) {
      this.say(e instanceof GameError ? e.message : String(e), 'bad');
    } finally {
      this.set({ busy: null });
    }
  }

  private robMe() {
    const s = this.fresh();
    const id = s.roaming.find(x => !creatureOf(s, x)?.starter);
    const zed = this.rivals[0].save;
    if (!id) return this.say('Nothing here worth stealing.', 'plain');
    const r = openRaid(
      { ...s, mercyUntil: 0, robbedBy: {}, triedBy: {}, bubbles: {}, hosted: null }, zed.me,
      { creatureId: id, alias: zed.alias, team: teamOf(zed), snares: 3 }, Date.now(), rng(),
    );
    this.keep(r.save);
    this.set({ alert: { creature: r.reply.creature, thiefAlias: zed.alias, revenge: false } });
  }

  private defend() {
    const h = this.view.save?.hosted;
    if (h) this.start('defence', startBattle(h.setup), 1, h.thiefAlias);
  }

  private spar() {
    const team = teamOf(this.fresh());
    const shadow = makeCreature(rng(), '', Date.now(), { level: Math.max(1, team[0].level - 1), rarity: 'common' });
    this.start('spar', startBattle({ seed: rng().hex(24), mode: 'duel', teams: [team, [shadow]], snares: 0 }), 0, 'A shadow');
  }

  private duel(r: Rival, mySide: 0 | 1) {
    const mine = teamOf(this.fresh());
    const theirs = teamOf(r.save);
    const teams: [Creature[], Creature[]] = mySide === 0 ? [mine, theirs] : [theirs, mine];
    this.start('duel', startBattle({ seed: rng().hex(24), mode: 'duel', teams, snares: 0 }), mySide, r.save.alias);
  }

  private rivalMove(b: LiveBattle): Action {
    const side = b.mySide === 0 ? 1 : 0;
    const s = b.state;
    if (activeOf(s, side).hp <= 0) return legalActions(s, side)[0];
    // A thief throws once the odds look fair.
    if (side === 0 && isLegal(s, 0, { t: 'snare' }) && catchChance(s) > 420) return { t: 'snare' };
    return instinct(s, side);
  }

  private act(a: Action) {
    const b = this.view.battle;
    if (!b || b.waiting || b.state.ending || !isLegal(b.state, b.mySide, a)) return;
    if (b.kind !== 'duel' && b.kind !== 'defence') return this.step(b, a);
    this.patch({ waiting: true });
    this.later(1100).then(() => {
      const now = this.view.battle;
      if (now?.waiting) this.step(now, a);
    });
  }

  private step(b: LiveBattle, a: Action) {
    const reply = this.rivalMove(b);
    const [a0, a1] = b.mySide === 0 ? [a, reply] : [reply, a];
    const { state, events } = playRound(b.state, a0, a1);
    const next: Partial<LiveBattle> = { state, events, seq: b.seq + 1, waiting: false };
    if (b.kind === 'raid') {
      let s = recordRound(this.fresh(), { a }, state);
      if (state.ending) {
        const r = collectSpoils(s, state, Date.now(), rng());
        s = r.save;
        next.spoils = r.spoils;
      }
      this.keep(s);
      if (state.ending === 'caught') {
        next.handOver = 'pending';
        this.deliver();
      }
    } else if (b.kind === 'defence') {
      if (state.ending) this.settleDefence(state);
    } else if (state.ending) {
      const r = finishSpar(this.fresh(), state, b.mySide, Date.now());
      this.keep(r.save);
      next.spoils = r.spoils;
    }
    this.patch(next);
  }

  private settleDefence(end: BattleState) {
    const s = this.fresh();
    const h = s.hosted;
    if (!h) return;
    const c = creatureOf(s, h.creatureId);
    if (end.ending !== 'caught' || !c) return this.keep(noteDefence(s, end, Date.now()));
    const l: Link = { ...draftLink(s, c, h.thief, Date.now()), key: '', sig: '' };
    const after = handOver(s, l, Date.now());
    const given = after.outgoing[after.outgoing.length - 1].creature;
    this.keep({ ...after, outgoing: [] });
    const zed = this.rivals[0];
    zed.save = { ...zed.save, creatures: [...zed.save.creatures, given], roaming: [given.id, ...zed.save.roaming].slice(0, 3) };
  }

  private async deliver() {
    const h = this.host;
    if (!h) return;
    await this.later(6500);
    const s = this.fresh();
    const hosted = h.save.hosted;
    if (!hosted || this.failNext) {
      this.failNext = false;
      this.keep(dropHunt(s));
      return this.patch({ handOver: { failed: REFUSALS.expired } });
    }
    const c = creatureOf(h.save, hosted.creatureId)!;
    h.save = handOver(h.save, { ...draftLink(h.save, c, 'fake:me', Date.now()), key: '', sig: '' }, Date.now());
    h.coolUntil = Date.now() + 600_000;
    this.keep(acceptCreature(s, h.save.outgoing[h.save.outgoing.length - 1].creature, Date.now()));
    this.patch({ handOver: 'done' });
  }
}
