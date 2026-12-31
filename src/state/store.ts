import {
  instinct, isLegal, playRound, startBattle, replay,
  type Action, type BattleSetup, type BattleState, type LoggedRound,
} from '../core/battle';
import { remember } from '../core/collection';
import { makeCreature, nameOf, type Creature } from '../core/creature';
import {
  acceptCreature, beginHunt, collectSpoils, confirmDelivered, draftLink, dropHunt, finishSpar,
  handOver, huntState, isSaneCreature, judge, linkText, noteDefence, openRaid, prepareRaid,
  REFUSALS, recordRound, teamOf, weighHandOver,
  type ClaimRequest, type OpenReply, type OpenRequest,
} from '../core/raid';
import { freshSeed, Rng } from '../core/rng';
import {
  creatureOf, equip, GameError, hatch, isWanted, makeLead, meet, newSave, note, raiseBubble,
  release, setRoaming, tick, train, trainerLevel, type Hunt, type Save,
} from '../core/save';
import { RARITIES, SPECIES_IDS, type SpeciesId, type StatKey } from '../core/species';
import { tuning } from '../core/tuning';
import { log } from '../dev/log';
import { MeshDenied, type Answer, type Caps, type Mesh, type MeshHandlers } from '../net/mesh';
import { Presence } from '../net/presence';
import type {
  GameActions, GameView, LiveBattle, MeshStatus, NearbyTrainer, Range, WildCreature,
} from './types';

/** Where the save lives. `write` must not resolve before the bytes are safe. */
export interface Vault {
  read(): Promise<string | null>;
  write(s: string): Promise<void>;
  clear(): Promise<void>;
}

const FORGET_AFTER = 35_000;
/** How long a trainer whose link dropped may still turn up through others. */
const LINGER = 14_000;
/** A relayed answer over Bluetooth takes about 5 s at worst. */
const ANSWER_WAIT = 7_000;
const CLAIM_EVERY = 5_000;
const LIVE_WAIT = 12_000;
const RESEND_AFTER = 20_000;
const DUEL_PATIENCE = 90_000;

interface Seen {
  alias: string;
  level: number;
  heat: number;
  mercyUntil: number;
  creatures: { id: string; species: SpeciesId; level: number; rarity: number; flags: number }[];
  hops: number;
  at: number;
  dbm: number | null;
}

interface Duel {
  id: string;
  foe: string;
  foeAlias: string;
  mySide: 0 | 1;
  myTeam: Creature[];
  half: string;
  setup: BattleSetup | null;
  mine: Map<number, Action>;
  theirs: Map<number, Action>;
  /** When the other side was last heard from. */
  heardAt: number;
}

const wait = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const text = (x: unknown, max: number) => String(x ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const errorOf = (a: Answer) => {
  const code = String((a.body as any)?.code ?? 'gone');
  return new GameError(code, REFUSALS[code] ?? 'The forest did not answer.');
};

export class GameStore implements MeshHandlers {
  view: GameView = {
    ready: false, save: null, now: Date.now(), mesh: 'off', nearby: [], battle: null,
    alert: null, invite: null, toast: null, busy: null,
  };
  readonly actions: GameActions;

  private listeners = new Set<() => void>();
  private seenBy = new Map<string, Seen>();
  private timer: ReturnType<typeof setInterval> | null = null;
  private presence: Presence;
  private sentAt = new Map<string, number>();
  /**
   * Creatures whose giving-up is on disk. The save in memory runs ahead of the
   * disk, and one sent from memory alone would exist twice after a power cut.
   */
  private givenUp = new Set<string>();
  /** This phone's mesh address, once known. It outlives a reset. */
  private address = '';
  private writes: Promise<void> = Promise.resolve();
  private gate: Promise<unknown> = Promise.resolve();
  private toastId = 0;
  private stopped = false;

  /** Thief's side: the owner is at the controls. */
  private live = false;
  private choice: ((a: Action | null) => void) | null = null;
  private early = new Map<number, Action>();
  /** Owner's side: rounds the thief has reported. */
  private defending: { raidId: string; thief: string; log: LoggedRound[] } | null = null;
  private duel: Duel | null = null;

  constructor(
    private mesh: Mesh,
    private vault: Vault,
    private clock: () => number = Date.now,
    private rng: () => Rng = () => new Rng(freshSeed() + Date.now()),
    /** Tells a player whose game is not on screen. */
    private ring: (title: string, body: string) => void = () => {},
  ) {
    this.presence = new Presence(
      (to, body) => this.mesh.send(to, body, 'now'),
      (address, caps, hops) => this.seen(address, caps, hops),
      () => this.clock(),
      () => {
        this.mesh.relink().catch(e => log('relink failed', String(e)));
      },
    );
    const soft = <A extends unknown[], R>(f: (...a: A) => R, fallback: R) => (...a: A): R => {
      try {
        return f(...a);
      } catch (e) {
        this.complain(e);
        return fallback;
      }
    };
    const change = <A extends unknown[]>(f: (s: Save, ...a: A) => Save) =>
      soft((...a: A) => {
        this.commit(f(this.fresh(), ...a));
      }, undefined);

    this.actions = {
      begin: (alias, starter) => this.begin(alias, starter),
      raid: (trainer, id) => this.raid(trainer, id),
      spar: soft(() => this.spar(), undefined),
      act: a => {
        this.act(a).catch(e => this.complain(e));
      },
      closeBattle: () => this.closeBattle(),
      defend: () => this.defend(),
      dismissAlert: () => this.set({ alert: null }),
      setRoaming: change(setRoaming),
      makeLead: change(makeLead),
      release: change(release),
      train: change((s: Save, id: string, stat: StatKey) => train(s, id, stat)),
      equip: change(equip),
      bubble: change((s: Save, id: string) => raiseBubble(s, id, this.clock())),
      hatch: soft((eggId: string) => {
        const r = hatch(this.fresh(), eggId, this.clock(), this.rng());
        this.commit(r.save);
        return r.creature as Creature | null;
      }, null),
      challenge: trainer => this.challenge(trainer),
      answerInvite: yes => this.answerInvite(yes),
      clearToast: () => this.set({ toast: null }),
      retryMesh: () => this.joinMesh(),
      reset: () => this.reset(),
    };
  }

  // Plumbing -----------------------------------------------------------------

  subscribe = (f: () => void) => {
    this.listeners.add(f);
    return () => {
      this.listeners.delete(f);
    };
  };
  getView = () => this.view;

  private set(p: Partial<GameView>) {
    this.view = { ...this.view, ...p, now: this.clock() };
    this.listeners.forEach(f => f());
  }

  toast(message: string, tone: 'good' | 'bad' | 'plain' = 'plain') {
    log('toast', message);
    this.set({ toast: { id: ++this.toastId, text: message, tone } });
  }

  private complain(e: unknown) {
    if (e instanceof GameError) this.toast(e.message, 'bad');
    else {
      log('error', String((e as Error)?.stack ?? e));
      this.toast('Something rustled and went wrong. Try again.', 'bad');
    }
  }

  /** The save with every timer brought up to now. */
  private fresh(): Save {
    if (!this.view.save) throw new Error('no save');
    return tick(this.view.save, this.clock());
  }

  /** Shows the new save at once; the promise resolves when it is on disk. */
  private commit(next: Save): Promise<void> {
    const save = remember(next);
    this.set({ save });
    const bytes = JSON.stringify(save);
    const done = this.writes.then(() => this.vault.write(bytes));
    this.writes = done.catch(e => log('save failed', String(e)));
    this.publish();
    return done;
  }

  /** One mesh event at a time, so two of them never work from the same save. */
  private locked<T>(f: () => Promise<T>): Promise<T> {
    const run = this.gate.then(f, f);
    this.gate = run.catch(() => {});
    return run;
  }

  // Life ---------------------------------------------------------------------

  async load(): Promise<void> {
    this.stopped = false;
    const raw = await this.vault.read();
    let save: Save | null = null;
    if (raw) {
      save = JSON.parse(raw) as Save;
      save = remember(tick({ ...save, robbed: save.robbed ?? {} }, this.clock()));
      save.outgoing.forEach(o => this.givenUp.add(o.creature.id));
    }
    this.set({ ready: true, save });
    this.timer = setInterval(() => this.pulse(), 1000);
    if (save) {
      this.resumeHunt(save);
      await this.joinMesh();
    }
  }

  async stop(): Promise<void> {
    this.stopped = true;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    await this.writes;
    await this.mesh.stop();
  }

  private async joinMesh() {
    if (this.view.mesh === 'on' || this.view.mesh === 'starting') return;
    this.set({ mesh: 'starting' });
    let mesh: MeshStatus = 'on';
    try {
      const me = await this.mesh.start(this);
      this.address = me;
      const s = this.view.save;
      if (s && s.me !== me) await this.commit({ ...s, me });
    } catch (e) {
      log('mesh failed', String(e));
      mesh = e instanceof MeshDenied ? 'no-permission' : 'error';
    }
    this.set({ mesh });
    if (mesh === 'on') {
      this.publish();
    }
  }

  private async begin(alias: string, starter: SpeciesId) {
    const now = this.clock();
    const save = newSave(text(alias, 16) || 'Stranger', this.address, starter, now, this.rng());
    await this.commit(save);
    await this.joinMesh();
    // Creatures born before the address was known.
    const s = this.view.save;
    if (s?.me) {
      await this.commit({ ...s, creatures: s.creatures.map(c => ({ ...c, bornTo: c.bornTo || s.me })) });
    }
  }

  /**
   * Forgets the game, not the phone: the mesh keeps running under the same
   * address. A new address over a link that is still up leaves neighbours bound
   * to the old one, and would let a thief reset to escape a cooldown.
   */
  private async reset() {
    this.presence.hush();
    await this.writes;
    await this.vault.clear();
    this.seenBy.clear();
    this.sentAt.clear();
    this.givenUp.clear();
    this.early.clear();
    this.live = false;
    this.defending = null;
    this.duel = null;
    this.pendingInvite = null;
    this.set({ save: null, nearby: [], battle: null, alert: null, invite: null, busy: null, toast: null });
  }

  /** Once a second: timers, looking round, forgetting who left. */
  private pulse() {
    const now = this.clock();
    const s = this.view.save;
    if (s) {
      const t = tick(s, now);
      const moved =
        t.berries !== s.berries || t.snares !== s.snares || t.heat !== s.heat || t.hosted !== s.hosted;
      if (moved) {
        if (s.hosted && !t.hosted) this.commit(noteDefence({ ...t, hosted: s.hosted }, null, now));
        else this.commit(t);
      } else if (Object.keys(t.bubbles).length !== Object.keys(s.bubbles).length) this.commit(t);
    }
    if (this.view.alert && !this.view.save?.hosted) this.set({ alert: null });
    if (this.view.mesh === 'on') this.presence.pulse();
    for (const [who, x] of this.seenBy) if (now - x.at > FORGET_AFTER) this.seenBy.delete(who);
    const b = this.view.battle;
    // Only when it is their turn to speak: a player may think as long as they like.
    if (this.duel?.setup && b?.kind === 'duel' && b.waiting && now - this.duel.heardAt > DUEL_PATIENCE) {
      this.toast(`${this.duel.foeAlias} wandered off.`);
      this.closeBattle();
    }
    this.set({ nearby: this.nearby(now) });
  }

  // Presence -------------------------------------------------------------------

  private caps(s: Save, now: number): Caps {
    const roaming = s.roaming.map(id => creatureOf(s, id)).filter((c): c is Creature => !!c);
    return {
      a: s.alias,
      l: String(trainerLevel(s)),
      h: String(s.heat),
      m: String(Math.max(0, Math.ceil((s.mercyUntil - now) / 1000))),
      r: JSON.stringify(
        roaming.map(c => [
          c.id, c.species, c.level, RARITIES.indexOf(c.rarity),
          (c.starter ? 1 : 0) | (s.bubbles[c.id] > now ? 2 : 0) | (s.hosted?.creatureId === c.id ? 4 : 0),
        ]),
      ),
    };
  }

  private publish() {
    const s = this.view.save;
    if (!s || this.view.mesh !== 'on') return;
    const caps = this.caps(s, this.clock());
    // The shield counts down every second; only its start and end matter.
    this.presence.tell(caps, JSON.stringify({ ...caps, m: caps.m !== '0' }));
  }

  linked(address: string) {
    this.presence.linked(address);
  }

  private seen(address: string, caps: Caps, hops: number) {
    const s = this.view.save;
    if (!s || address === s.me) return;
    const now = this.clock();
    let raw: unknown;
    try {
      raw = JSON.parse(caps.r);
    } catch {
      return;
    }
    if (!Array.isArray(raw)) return;
    const creatures = raw.slice(0, 3).flatMap((r: any) =>
      Array.isArray(r) && SPECIES_IDS.includes(r[1]) && RARITIES[r[3]] && r[2] >= 1 && r[2] <= 30
        ? [{ id: String(r[0]), species: r[1] as SpeciesId, level: r[2] | 0, rarity: r[3] | 0, flags: r[4] | 0 }]
        : [],
    );
    const old = this.seenBy.get(address);
    const alias = text(caps.a, 16) || 'Stranger';
    this.seenBy.set(address, {
      alias, level: Number(caps.l) | 0 || 1, heat: Math.max(0, Math.min(100, Number(caps.h) | 0)),
      mercyUntil: now + (Number(caps.m) | 0) * 1000, creatures, hops, at: now, dbm: old?.dbm ?? null,
    });
    if (!old) log('trainer', alias, address.slice(0, 12), `hops ${hops}`, `${creatures.length} roaming`);
    const first = !s.met[address];
    if (first || now - s.met[address].lastAt > 60_000) {
      this.commit(meet(this.fresh(), address, alias, now, this.rng()));
      if (first) this.toast(`You met ${alias}. Something left an egg!`, 'good');
    }
    this.resend(address);
    this.set({ nearby: this.nearby(now) });
  }

  lost(address: string) {
    this.presence.lost(address);
    const x = this.seenBy.get(address);
    // It may still be reachable through someone else; let the next look decide.
    if (x) this.seenBy.set(address, { ...x, dbm: null, at: Math.min(x.at, this.clock() - FORGET_AFTER + LINGER) });
  }

  signal(address: string, dbm: number) {
    const x = this.seenBy.get(address);
    if (x) x.dbm = x.dbm === null ? dbm : Math.round((x.dbm * 7 + dbm * 3) / 10);
  }

  private nearby(now: number): NearbyTrainer[] {
    const s = this.view.save;
    if (!s) return [];
    const order: Range[] = ['near', 'mid', 'far'];
    return [...this.seenBy.entries()]
      .map(([address, x]): NearbyTrainer => ({
        address, alias: x.alias, level: x.level, heat: x.heat, wanted: isWanted(x.heat),
        range: x.hops > 0 ? 'far' : x.dbm === null ? 'mid' : x.dbm > -62 ? 'near' : x.dbm > -78 ? 'mid' : 'far',
        mercy: x.mercyUntil > now,
        coolUntil: s.robbed[address] ? s.robbed[address] + tuning.sameVictimCooldownMs : 0,
        creatures: x.creatures.map((c): WildCreature => ({
          id: c.id, species: c.species, level: c.level, rarity: RARITIES[c.rarity],
          starter: !!(c.flags & 1), bubble: !!(c.flags & 2), raided: !!(c.flags & 4),
          revenge: s.grudges.some(g => g.creatureId === c.id),
        })),
      }))
      .sort((a, b) => order.indexOf(a.range) - order.indexOf(b.range) || (a.address < b.address ? -1 : 1));
  }

  // Stealing: the thief's side --------------------------------------------------

  private async raid(trainer: string, creatureId: string) {
    if (this.view.busy || this.view.battle) return;
    try {
      const req = prepareRaid(this.fresh(), creatureId);
      const alias = this.seenBy.get(trainer)?.alias ?? 'someone';
      this.set({ busy: 'Creeping closer...' });
      const reply = await this.ask<OpenReply>(trainer, 'open', req);
      if (!isSaneCreature(reply.creature) || reply.creature.id !== creatureId) throw errorOf({ ok: false, body: { code: 'cheat' } });
      this.live = false;
      this.early.clear();
      const s = beginHunt(this.fresh(), trainer, alias, req, reply, this.clock());
      await this.commit(s);
      log('hunt', reply.raidId, nameOf(reply.creature));
      this.showBattle('raid', huntState(s.hunt!), 0, alias);
    } catch (e) {
      this.complain(e);
    } finally {
      this.set({ busy: null });
    }
  }

  /**
   * A request that rides out what a real radio does: no answer, or no secure
   * session yet. Both raid requests are safe to repeat.
   */
  private async ask<T>(to: string, method: string, body: unknown, silences = 3): Promise<T> {
    let last: unknown = new GameError('silent', 'They slipped out of reach.');
    // A stranger answers at once that there is no session yet, so those tries are cheap.
    for (let silent = 0, i = 0; silent < silences && i < 6 && !this.stopped; i++) {
      try {
        const a = await this.mesh.request(to, method, body, ANSWER_WAIT);
        if (a.ok) return a.body as T;
        const e = errorOf(a);
        if (e.code !== 'unsealed') throw e;
        last = new GameError('unsealed', 'They would not talk to a stranger. Try once more.');
        // Across a relay only a message starts a session; a request never does.
        await this.mesh.send(to, { k: 'hi' }).catch(() => {});
        await wait(1500);
      } catch (e) {
        if (e instanceof GameError) throw e;
        silent++;
        log(method, 'try', i + 1, String(e));
        last = new GameError('silent', 'They slipped out of reach.');
      }
    }
    throw last;
  }

  private showBattle(kind: LiveBattle['kind'], state: BattleState, mySide: 0 | 1, foeAlias: string) {
    this.set({
      battle: { kind, state, mySide, foeAlias, seq: 0, events: [], waiting: false, spoils: null, handOver: null },
      alert: kind === 'defence' ? null : this.view.alert,
    });
  }

  private patchBattle(p: Partial<LiveBattle>) {
    if (this.view.battle) this.set({ battle: { ...this.view.battle, ...p } });
  }

  private async act(a: Action) {
    const b = this.view.battle;
    if (!b || b.waiting || b.state.ending) return;
    if (!isLegal(b.state, b.mySide, a)) return;
    if (b.kind === 'spar') return this.actSpar(b, a);
    if (b.kind === 'duel') return this.actDuel(b, a);
    if (b.kind === 'defence') return this.actDefence(b, a);
    return this.actRaid(b, a);
  }

  private async actRaid(b: LiveBattle, a: Action) {
    const hunt = this.view.save?.hunt;
    if (!hunt) return;
    let d: Action | undefined;
    if (this.live && a.t !== 'flee') {
      this.patchBattle({ waiting: true });
      d = (await this.theirMove(b.state.round + 1)) ?? undefined;
      if (d && !isLegal(b.state, 1, d)) d = undefined;
    }
    const { state, events } = playRound(b.state, a, d ?? instinct(b.state, 1));
    const round: LoggedRound = d ? { a, d } : { a };
    let s = recordRound(this.fresh(), round, state);
    const done = s.hunt!;
    let spoils = null;
    if (state.ending) ({ save: s, spoils } = collectSpoils(s, state, this.clock(), this.rng()));
    const saved = this.commit(s);
    this.patchBattle({
      state, events, seq: b.seq + 1, waiting: false, spoils,
      handOver: state.ending === 'caught' ? 'pending' : null,
    });
    await saved;
    if (this.live) this.tellRounds(hunt.host, done);
    if (state.ending) {
      log('hunt ended', state.ending, `rounds ${state.round}`);
      this.claim(done, state.ending === 'caught').catch(e => log('claim', String(e)));
    }
  }

  private theirMove(n: number): Promise<Action | null> {
    const early = this.early.get(n);
    if (early) return Promise.resolve(early);
    return new Promise(resolve => {
      const timer = setTimeout(() => finish(null), LIVE_WAIT);
      const finish = (a: Action | null) => {
        clearTimeout(timer);
        this.choice = null;
        resolve(a);
      };
      this.choice = finish;
    });
  }

  private tellRounds(host: string, h: Hunt) {
    this.mesh.send(host, { k: 'turn', raid: h.raidId, log: h.log }, 'soon').catch(e => log('turn', String(e)));
  }

  /** Tells the owner's phone how it went. For a catch, keeps on until it lands. */
  private async claim(h: Hunt, caught: boolean) {
    const body: ClaimRequest = { raidId: h.raidId, log: h.log };
    const until = h.startedAt + tuning.raidLockMs + 60_000;
    let failure = '';
    while (!this.stopped) {
      if (caught && this.view.save?.hunt?.raidId !== h.raidId) return;
      try {
        const r = await this.ask<{ verdict: string }>(h.host, 'claim', body, 1);
        log('claim', r.verdict);
        if (!caught) return;
        // The creature comes as a stored message, however long that takes.
        if (r.verdict === 'handed-over') return;
        failure = REFUSALS.cheat;
        break;
      } catch (e) {
        if (e instanceof GameError && e.code !== 'silent' && e.code !== 'unsealed') {
          failure = e.message;
          break;
        }
        if (!caught) return;
      }
      if (this.clock() > until) {
        failure = REFUSALS.expired;
        break;
      }
      await wait(CLAIM_EVERY);
    }
    if (this.stopped || !caught) return;
    // It may have arrived while we were asking.
    if (this.view.save?.hunt?.raidId !== h.raidId) return;
    log('claim failed', failure);
    this.commit(dropHunt(this.fresh()));
    this.patchBattle({ handOver: { failed: failure } });
    if (!this.view.battle) this.toast(failure, 'bad');
  }

  /** After a restart: carry on a fight, or keep asking for what was caught. */
  private resumeHunt(s: Save) {
    const h = s.hunt;
    if (!h) return;
    try {
      const state = huntState(h);
      if (state.ending === 'caught') {
        this.showBattle('raid', state, 0, h.hostAlias);
        this.patchBattle({ handOver: 'pending' });
        this.claim(h, true).catch(e => log('claim', String(e)));
        return;
      }
      if (!state.ending && this.clock() < h.startedAt + tuning.raidLockMs) {
        this.showBattle('raid', state, 0, h.hostAlias);
        return;
      }
    } catch (e) {
      log('hunt lost', String(e));
    }
    this.commit(dropHunt(s));
  }

  private closeBattle() {
    const b = this.view.battle;
    if (!b) return;
    if (!b.state.ending) {
      if (b.kind === 'raid') {
        this.actRaid({ ...b, waiting: false }, { t: 'flee' }).then(() => this.set({ battle: null }));
        return;
      }
      if (b.kind === 'duel' && this.duel) this.mesh.send(this.duel.foe, { k: 'dq', id: this.duel.id }).catch(() => {});
    }
    if (b.kind === 'duel') this.duel = null;
    if (b.kind === 'defence') this.defending = null;
    this.set({ battle: null });
  }

  // Being robbed: the owner's side ------------------------------------------------

  request(from: string, method: string, body: any, sealed: boolean): Promise<Answer> {
    return this.locked(async () => {
      if (!sealed) return { ok: false, body: { code: 'unsealed' } };
      if (!this.view.save) return { ok: false, body: { code: 'gone' } };
      try {
        if (method === 'open') return { ok: true, body: await this.onOpen(from, body) };
        if (method === 'claim') return { ok: true, body: await this.onClaim(from, body) };
      } catch (e) {
        if (e instanceof GameError) {
          log('refused', method, e.code);
          return { ok: false, body: { code: e.code, message: e.message } };
        }
        log('error', String((e as Error)?.stack ?? e));
      }
      return { ok: false, body: { code: 'gone' } };
    });
  }

  private async onOpen(from: string, req: OpenRequest): Promise<OpenReply> {
    const { save, reply } = openRaid(this.fresh(), from, req, this.clock(), this.rng());
    const isNew = this.view.save?.hosted?.raidId !== reply.raidId;
    await this.commit(save);
    if (isNew) {
      log('raid on', nameOf(reply.creature), 'by', save.hosted!.thiefAlias);
      this.defending = { raidId: reply.raidId, thief: from, log: [] };
      this.set({
        alert: { creature: reply.creature, thiefAlias: save.hosted!.thiefAlias, revenge: reply.revenge },
      });
      this.ring(`${save.hosted!.thiefAlias} is after your ${nameOf(reply.creature)}!`, 'Open Lurkwood to fight back.');
    }
    return reply;
  }

  private async onClaim(from: string, claim: ClaimRequest): Promise<{ verdict: string }> {
    const sent = this.view.save!.outgoing.find(o => o.raidId === claim?.raidId && o.to === from);
    if (sent) {
      this.resend(from);
      return { verdict: 'handed-over' };
    }
    const s = this.fresh();
    const { verdict, end } = judge(s, from, claim, this.clock());
    const hosted = s.hosted!;
    if (verdict === 'noted') {
      await this.commit(noteDefence(s, end, this.clock()));
      this.endDefence(end, claim.log);
      this.toast(`${hosted.thiefAlias} left empty-handed!`, 'good');
      this.ring(`${hosted.thiefAlias} left empty-handed`, 'Your Snatchling fought them off.');
      return { verdict };
    }
    const creature = creatureOf(s, hosted.creatureId);
    if (!creature) throw new GameError('gone', REFUSALS.gone);
    const draft = draftLink(s, creature, from, this.clock());
    const link = { ...draft, ...(await this.mesh.sign(linkText(creature.id, draft))) };
    const after = handOver({ ...this.fresh(), hosted }, link, this.clock());
    // On disk before a byte is sent: from here on the creature is not ours.
    await this.commit(after);
    this.givenUp.add(creature.id);
    log('handed over', creature.id);
    this.endDefence(end, claim.log);
    this.give(from, after.outgoing[after.outgoing.length - 1].creature);
    this.toast(`${hosted.thiefAlias} made off with ${nameOf(creature)}!`, 'bad');
    this.ring(`${hosted.thiefAlias} stole your ${nameOf(creature)}`, 'It is marked now. Go and get it back.');
    return { verdict };
  }

  private give(to: string, c: Creature) {
    this.sentAt.set(c.id, this.clock());
    this.mesh.send(to, { k: 'give', c }).catch(e => {
      this.sentAt.delete(c.id);
      log('give failed', String(e));
    });
  }

  /** Meeting someone we still owe a creature. */
  private resend(address: string) {
    for (const o of this.view.save?.outgoing ?? []) {
      if (!this.givenUp.has(o.creature.id)) continue;
      if (o.to === address && this.clock() - (this.sentAt.get(o.creature.id) ?? 0) > RESEND_AFTER) {
        this.give(address, o.creature);
      }
    }
  }

  private defend() {
    const h = this.view.save?.hosted;
    const d = this.defending;
    if (!h || !d || this.view.battle) return this.set({ alert: null });
    this.showBattle('defence', replay(h.setup, d.log), 1, h.thiefAlias);
    this.patchBattle({ waiting: true });
    this.mesh.send(h.thief, { k: 'live', raid: h.raidId }, 'soon').catch(e => log('live', String(e)));
  }

  private async actDefence(b: LiveBattle, a: Action) {
    const d = this.defending;
    if (!d) return;
    this.patchBattle({ waiting: true });
    await this.mesh.send(d.thief, { k: 'move', raid: d.raidId, n: b.state.round + 1, a }, 'soon');
  }

  private onTurn(from: string, m: any) {
    const h = this.view.save?.hosted;
    const d = this.defending;
    if (!h || !d || d.raidId !== m.raid || from !== d.thief || !Array.isArray(m.log)) return;
    if (m.log.length < d.log.length) return;
    let state: BattleState;
    let events: LiveBattle['events'] = [];
    try {
      if (m.log.length) {
        const before = replay(h.setup, m.log.slice(0, -1));
        const last: LoggedRound = m.log[m.log.length - 1];
        ({ state, events } = playRound(before, last.a, last.d ?? instinct(before, 1)));
      } else state = startBattle(h.setup);
    } catch {
      return;
    }
    const isNew = m.log.length > d.log.length;
    d.log = m.log;
    const b = this.view.battle;
    if (b?.kind !== 'defence') return;
    this.patchBattle({
      state, waiting: false, ...(isNew ? { events, seq: b.seq + 1 } : {}),
    });
  }

  private endDefence(end: BattleState, rounds: LoggedRound[]) {
    const b = this.view.battle;
    const d = this.defending;
    this.defending = null;
    this.set({ alert: null });
    if (b?.kind !== 'defence' || !d) return;
    this.patchBattle({ state: end, waiting: false, seq: rounds.length > d.log.length ? b.seq + 1 : b.seq });
  }

  // Messages -----------------------------------------------------------------------

  message(from: string, m: any) {
    if (!this.view.save || !m || typeof m !== 'object') return;
    switch (m.k) {
      case 'here':
        this.presence.hear(from, this.view.save.me, m);
        this.presence.woken();
        break;
      case 'give':
        this.locked(() => this.onGive(from, m.c)).catch(e => log('give', String(e)));
        break;
      case 'got':
        this.locked(async () => {
          await this.commit(confirmDelivered(this.fresh(), String(m.id), from));
          this.givenUp.delete(String(m.id));
          log('confirmed', m.id);
        }).catch(e => log('got', String(e)));
        break;
      case 'live': {
        const h = this.view.save.hunt;
        if (h && h.raidId === m.raid && h.host === from) {
          if (!this.live) this.toast(`${h.hostAlias} is fighting back!`, 'bad');
          this.live = true;
          this.tellRounds(from, h);
        }
        break;
      }
      case 'turn':
        this.onTurn(from, m);
        break;
      case 'move': {
        const h = this.view.save.hunt;
        const b = this.view.battle;
        if (!h || h.raidId !== m.raid || h.host !== from || b?.kind !== 'raid' || !m.a) break;
        if (this.choice && m.n === b.state.round + 1) this.choice(m.a);
        else if (Number.isInteger(m.n)) this.early.set(m.n, m.a);
        break;
      }
      default:
        this.onDuel(from, m);
    }
  }

  private async onGive(from: string, c: Creature) {
    const verdict = weighHandOver(this.fresh(), from, c);
    if (verdict === 'refuse') return log('refused a creature from', from.slice(0, 12));
    const link = c.chain[c.chain.length - 1];
    if (verdict === 'take') {
      if (!(await this.mesh.verify(from, linkText(c.id, link), link.key, link.sig))) {
        return log('bad signature from', from.slice(0, 12));
      }
      // On disk before we say so: the sender forgets it once it hears `got`.
      await this.commit(acceptCreature(this.fresh(), c, this.clock()));
      log('took in', c.id, nameOf(c));
      const b = this.view.battle;
      if (b?.kind === 'raid' && b.state.teams[1][0].c.id === c.id) this.patchBattle({ handOver: 'done' });
      else this.toast(`${nameOf(c)} is yours now`, 'good');
    } else {
      // Ours in memory, but the write may have failed. `got` makes them forget it.
      await this.commit(this.fresh());
    }
    await this.mesh.send(from, { k: 'got', id: c.id, n: link.n });
  }

  // Sparring and duels ---------------------------------------------------------------

  private spar() {
    if (this.view.battle) return;
    const s = this.fresh();
    const team = teamOf(s);
    const rng = this.rng();
    const level = Math.max(1, team[0].level + rng.range(-2, 1));
    const shadow = makeCreature(rng, '', this.clock(), { level, rarity: 'common' });
    this.showBattle('spar', startBattle({ seed: rng.hex(24), mode: 'duel', teams: [team, [shadow]], snares: 0 }), 0, 'A shadow');
  }

  private async actSpar(b: LiveBattle, a: Action) {
    const { state, events } = playRound(b.state, a, instinct(b.state, 1));
    this.patchBattle({ state, events, seq: b.seq + 1 });
    if (state.ending) this.finishFriendly(state, 0);
  }

  private finishFriendly(end: BattleState, side: 0 | 1) {
    const r = finishSpar(this.fresh(), end, side, this.clock());
    this.commit(r.save);
    this.patchBattle({ spoils: r.spoils });
  }

  private lightTeam = () => teamOf(this.fresh()).map(c => ({ ...c, chain: [] }));

  private async challenge(trainer: string) {
    if (this.duel || this.view.battle) return this.toast('One fight at a time.', 'bad');
    try {
      const rng = this.rng();
      const duel: Duel = {
        id: rng.hex(12), foe: trainer, foeAlias: this.seenBy.get(trainer)?.alias ?? 'someone',
        mySide: 0, myTeam: this.lightTeam(), half: rng.hex(16), setup: null, mine: new Map(), theirs: new Map(),
        heardAt: this.clock(),
      };
      this.duel = duel;
      await this.mesh.send(trainer, {
        k: 'duel?', id: duel.id, alias: this.view.save!.alias, team: duel.myTeam, half: duel.half,
      });
      this.toast(`You challenged ${duel.foeAlias}. Give them a moment.`);
      setTimeout(() => {
        if (this.duel === duel && !duel.setup) {
          this.duel = null;
          this.toast('No answer. Maybe they are scared.');
        }
      }, 40_000);
    } catch (e) {
      this.duel = null;
      this.complain(e);
    }
  }

  private pendingInvite: { from: string; id: string; alias: string; team: Creature[]; half: string } | null = null;

  private answerInvite(yes: boolean) {
    const i = this.pendingInvite;
    this.pendingInvite = null;
    this.set({ invite: null });
    if (!i) return;
    if (!yes || this.duel || this.view.battle) {
      this.mesh.send(i.from, { k: 'duel!', id: i.id, ok: false }).catch(() => {});
      return;
    }
    const half = this.rng().hex(16);
    const myTeam = this.lightTeam();
    this.duel = {
      id: i.id, foe: i.from, foeAlias: i.alias, mySide: 1, myTeam, half,
      setup: { seed: i.half + half, mode: 'duel', teams: [i.team, myTeam], snares: 0 },
      mine: new Map(), theirs: new Map(), heardAt: this.clock(),
    };
    this.mesh.send(i.from, { k: 'duel!', id: i.id, ok: true, team: myTeam, half }).catch(e => this.complain(e));
    this.showBattle('duel', startBattle(this.duel.setup!), 1, i.alias);
  }

  private onDuel(from: string, m: any) {
    const team = (t: unknown): t is Creature[] =>
      Array.isArray(t) && t.length >= 1 && t.length <= 3 && t.every(isSaneCreature);
    if (m.k === 'duel?') {
      if (!team(m.team) || typeof m.half !== 'string') return;
      if (this.duel || this.view.battle || this.pendingInvite) {
        this.mesh.send(from, { k: 'duel!', id: m.id, ok: false }).catch(() => {});
        return;
      }
      this.pendingInvite = { from, id: String(m.id), alias: text(m.alias, 16), team: m.team, half: m.half.slice(0, 32) };
      this.set({ invite: { id: String(m.id), from, alias: this.pendingInvite.alias } });
      return;
    }
    const d = this.duel;
    if (!d || d.id !== m.id || d.foe !== from) return;
    d.heardAt = this.clock();
    if (m.k === 'duel!' && !d.setup) {
      if (this.view.battle || this.view.busy) {
        // They took so long that we are in another fight.
        this.duel = null;
        if (m.ok) this.mesh.send(from, { k: 'dq', id: d.id }).catch(() => {});
        return;
      }
      if (!m.ok || !team(m.team) || typeof m.half !== 'string') {
        this.duel = null;
        this.toast(`${d.foeAlias} would rather not.`);
        return;
      }
      d.setup = { seed: d.half + m.half.slice(0, 32), mode: 'duel', teams: [d.myTeam, m.team], snares: 0 };
      this.showBattle('duel', startBattle(d.setup), 0, d.foeAlias);
    } else if (m.k === 'dm' && Number.isInteger(m.n) && m.a) {
      d.theirs.set(m.n, m.a);
      this.stepDuel(d);
    } else if (m.k === 'dq') {
      this.duel = null;
      const b = this.view.battle;
      if (b?.kind === 'duel' && !b.state.ending) {
        this.toast(`${d.foeAlias} ran off.`);
        this.set({ battle: null });
      }
    }
  }

  private async actDuel(b: LiveBattle, a: Action) {
    const d = this.duel;
    if (!d) return;
    if (a.t === 'flee') return this.closeBattle();
    const n = b.state.round + 1;
    d.mine.set(n, a);
    d.heardAt = this.clock();
    this.patchBattle({ waiting: true });
    await this.mesh.send(d.foe, { k: 'dm', id: d.id, n, a });
    this.stepDuel(d);
  }

  /** Plays the next round once both choices for it are here. */
  private stepDuel(d: Duel) {
    const b = this.view.battle;
    if (b?.kind !== 'duel' || this.duel !== d || b.state.ending) return;
    const n = b.state.round + 1;
    const mine = d.mine.get(n);
    const theirs = d.theirs.get(n);
    if (!mine || !theirs) return;
    try {
      const [a0, a1] = d.mySide === 0 ? [mine, theirs] : [theirs, mine];
      const { state, events } = playRound(b.state, a0, a1);
      this.patchBattle({ state, events, seq: b.seq + 1, waiting: false });
      if (state.ending) {
        this.duel = null;
        this.finishFriendly(state, d.mySide);
        this.commit(note(this.fresh(), this.clock(), 'duel', `You duelled ${d.foeAlias}`));
      }
    } catch {
      this.duel = null;
      this.toast('The duel fell apart.', 'bad');
      this.set({ battle: null });
    }
  }
}
