import { makeCreature, statsOf, type Creature } from "../../src/core/creature";
import { Rng } from "../../src/core/rng";
import type { NearbyTrainer, WildCreature } from "../../src/state/types";
import type { Act } from "./fight";

/**
 * Who is in the film. Robin is the player; the others are the app's demo trainers.
 * The three fights are real: played by src/core/battle.ts from these creatures
 * and seeds, and copied here number by number.
 */

const pet = (species: Creature["species"], level: number, rarity: Creature["rarity"], over: Partial<Creature> = {}) =>
  makeCreature(new Rng(species + level), "x", 0, { species, level, rarity, loyalty: 70, ...over });

export const YOU = "Robin";
export const CINDLING = pet("fox", 9, "common", { training: { ea: 3, spd: 1 }, starter: true });
export const TWIGBIT = pet("jackalope", 9, "rare");
export const HOOTLE = pet("owl", 8, "epic");
export const HOOTLE_GONE = pet("owl", 8, "epic", { loyalty: 10 });
export const ZEDFOX = pet("fox", 11, "rare", { starter: true });
export const ZIZZLE = pet("moth", 1, "epic");
export const JOLTMOTH = pet("moth", 10, "epic", { training: { ea: 5, spd: 2 } });
export const PEBBLIT = pet("mole", 5, "common");
export const PLIPPLE = pet("axolotl", 9, "common", { starter: true });
export const hpOf = (c: Creature) => statsOf(c).hp;

const wild = (c: Creature, over: Partial<WildCreature> = {}): WildCreature => ({
  id: c.species + c.level, species: c.species, level: c.level, rarity: c.rarity, starter: !!c.starter, bubble: false, raided: false, revenge: false, ...over,
});
const trainer = (alias: string, level: number, range: NearbyTrainer["range"], heat: number, creatures: WildCreature[]): NearbyTrainer => ({
  address: alias, alias, level, heat, wanted: heat >= 50, range, mercy: false, coolUntil: 0, creatures,
});

export const WREN = trainer("Wren", 7, "near", 8, [wild(PLIPPLE), wild(TWIGBIT), wild(PEBBLIT, { bubble: true })]);
/** You, as Wren's phone sees you. */
export const ROBIN = trainer(YOU, 4, "near", 30, [wild(CINDLING), wild(HOOTLE)]);
export const OLD_BRAM = trainer("Old Bram", 12, "far", 0, [wild(pet("mole", 22, "epic")), wild(pet("fox", 7, "common"))]);
export const ZED = trainer("Zed", 5, "mid", 34, [wild(ZEDFOX), wild(pet("moth", 6, "common"))]);
/** Zed after the theft: hotter, and with Hootle under a red mask. */
export const ZED_WANTED = trainer("Zed", 5, "near", 64, [wild(ZEDFOX), wild(HOOTLE_GONE, { revenge: true }), wild(pet("moth", 6, "common"))]);

/** Seed v563: Cindling against Twigbit. It is left with 1 health. */
export const stealActs = (t: { r1: number; r2: number; snare: number }, slow = 1): Act[] => [
  { at: t.r1, who: "foe", t: "lunge" },
  { at: t.r1 + 0.33, who: "me", t: "hurt", n: 21, hp: 37, crit: true },
  { at: t.r1 + 1.15, who: "me", t: "cast", el: "fire" },
  { at: t.r1 + 1.71, who: "foe", t: "hurt", n: 24, hp: 42, el: "fire", edge: "Super!" },
  { at: t.r2, who: "foe", t: "cast", el: "nature" },
  { at: t.r2 + 0.56, who: "me", t: "hurt", n: 11, hp: 26, el: "nature", edge: "Weak..." },
  { at: t.r2 + 1.35, who: "me", t: "cast", el: "fire", slow },
  { at: t.r2 + 1.35 + 0.56 * slow, who: "foe", t: "hurt", n: 37, hp: 5, el: "fire", edge: "Super!" },
  { at: t.r2 + 2.0 + 0.56 * slow, who: "foe", t: "burning" },
  { at: t.r2 + 2.75 + 0.56 * slow, who: "foe", t: "burn", n: 4, hp: 1 },
  { at: t.snare, who: "me", t: "snare", shakes: 3, gap: 800, slow: 1.7 },
];

/** Seed v0: Zed's Smolderfox comes for Hootle. `me` is Hootle, whose trainer defends. */
export const robbedActs = (t: { r1: number; r2: number; snare: number }): Act[] => [
  { at: t.r1, who: "foe", t: "cast", el: "fire" },
  { at: t.r1 + 0.56, who: "me", t: "hurt", n: 21, hp: 45, el: "fire" },
  { at: t.r1 + 1.1, who: "me", t: "cast", el: "wind" },
  { at: t.r1 + 1.66, who: "foe", t: "hurt", n: 18, hp: 53, el: "wind", crit: true },
  { at: t.r2, who: "foe", t: "cast", el: "fire" },
  { at: t.r2 + 0.56, who: "me", t: "hurt", n: 30, hp: 15, el: "fire" },
  { at: t.r2 + 0.95, who: "me", t: "burning" },
  { at: t.r2 + 1.4, who: "me", t: "cast", el: "wind" },
  { at: t.r2 + 1.96, who: "foe", t: "hurt", n: 25, hp: 28, el: "wind", crit: true },
  { at: t.r2 + 2.5, who: "me", t: "burn", n: 4, hp: 11 },
  { at: t.snare, who: "foe", t: "snare", shakes: 3 },
];

/** Seed v18: Joltmoth wins Hootle back. */
export const revengeActs = (t: { r1: number; r2: number; snare: number }, slow = 1): Act[] => [
  { at: t.r1, who: "me", t: "stage", text: "", up: true },
  { at: t.r1 + 0.3, who: "foe", t: "stage", text: "Defense down" },
  { at: t.r1 + 0.95, who: "foe", t: "cast", el: "wind" },
  { at: t.r1 + 1.51, who: "me", t: "hurt", n: 6, hp: 66, el: "wind", edge: "Weak..." },
  { at: t.r2, who: "me", t: "cast", el: "lightning", slow },
  { at: t.r2 + 0.56 * slow, who: "foe", t: "hurt", n: 57, hp: 9, el: "lightning", crit: true, edge: "Super!" },
  { at: t.r2 + 1.5 + 0.56 * slow, who: "foe", t: "lunge" },
  { at: t.r2 + 1.83 + 0.56 * slow, who: "me", t: "hurt", n: 7, hp: 59 },
  { at: t.snare, who: "me", t: "snare", shakes: 3, gap: 480, slow: 1.4 },
];

/** The other phone sees the same fight from the other side. */
export const mirrored = (acts: Act[]): Act[] => acts.map((a) => ({ ...a, who: a.who === "me" ? "foe" : "me" }));
