import type { Action, BattleEvent, BattleState } from '../core/battle';
import type { Creature } from '../core/creature';
import type { Spoils } from '../core/raid';
import type { Save } from '../core/save';
import type { Rarity, SpeciesId, StatKey } from '../core/species';

/** What the screens see. The store implements it; the screens never go round it. */

export type Range = 'near' | 'mid' | 'far';

export interface WildCreature {
  id: string;
  species: SpeciesId;
  level: number;
  rarity: Rarity;
  starter: boolean;
  bubble: boolean;
  raided: boolean;
  /** It was stolen from this player: show the revenge marker. */
  revenge: boolean;
}

export interface NearbyTrainer {
  address: string;
  alias: string;
  level: number;
  heat: number;
  wanted: boolean;
  range: Range;
  mercy: boolean;
  /** Clock time until which this trainer may not be robbed again, or 0. */
  coolUntil: number;
  creatures: WildCreature[];
}

/** One fight on screen, whoever it is against. `mySide` is the player's side. */
export interface LiveBattle {
  kind: 'raid' | 'defence' | 'spar' | 'duel';
  state: BattleState;
  mySide: 0 | 1;
  foeAlias: string;
  /** Events of the latest round, to animate. `seq` goes up once per round. */
  seq: number;
  events: BattleEvent[];
  /** Waiting for the other player to choose. */
  waiting: boolean;
  spoils: Spoils | null;
  /** After a catch: still waiting for the other phone, or safely here. */
  handOver: null | 'pending' | 'done' | { failed: string };
}

export interface RaidAlert {
  creature: Creature;
  thiefAlias: string;
  revenge: boolean;
}

export interface DuelInvite {
  id: string;
  from: string;
  alias: string;
}

export interface Toast {
  id: number;
  text: string;
  tone: 'good' | 'bad' | 'plain';
}

export type MeshStatus = 'off' | 'starting' | 'on' | 'no-permission' | 'error';

export interface GameView {
  /** `null` while loading. `save` is null before onboarding. */
  ready: boolean;
  save: Save | null;
  now: number;
  mesh: MeshStatus;
  nearby: NearbyTrainer[];
  battle: LiveBattle | null;
  alert: RaidAlert | null;
  invite: DuelInvite | null;
  toast: Toast | null;
  /** An action is in flight, with a line to show. */
  busy: string | null;
}

/** Actions never throw at the screens: a refusal becomes a toast. */
export interface GameActions {
  begin(alias: string, starter: SpeciesId): Promise<void>;
  raid(trainer: string, creatureId: string): Promise<void>;
  spar(): void;
  act(a: Action): void;
  /** Leaves a finished battle. */
  closeBattle(): void;
  defend(): void;
  dismissAlert(): void;
  setRoaming(id: string, on: boolean): void;
  makeLead(id: string): void;
  release(id: string): void;
  train(id: string, stat: StatKey): void;
  equip(id: string, relic: string | null): void;
  bubble(id: string): void;
  hatch(eggId: string): Creature | null;
  challenge(trainer: string): Promise<void>;
  answerInvite(yes: boolean): void;
  clearToast(): void;
  retryMesh(): Promise<void>;
  /** Wipes the save. The phone keeps its mesh address. */
  reset(): Promise<void>;
}
