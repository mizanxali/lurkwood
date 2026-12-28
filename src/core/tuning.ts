/** Every number that sets the pace of the game. Demo runs in minutes. */
const S = 1000;
const MIN = 60 * S;
const H = 60 * MIN;

export interface Tuning {
  snareMax: number;
  snareRefillMs: number;
  sameVictimCooldownMs: number;
  retryCooldownMs: number;
  mercyMs: number;
  bubbleMs: number;
  bubbleCost: number;
  hatchMs: number;
  heatPerSteal: number;
  heatDecayMs: number;
  roamTickMs: number;
  roamBerries: number;
  roamXp: number;
  raidLockMs: number;
}

export const DEMO: Tuning = {
  snareMax: 3,
  snareRefillMs: 3 * MIN,
  sameVictimCooldownMs: 10 * MIN,
  retryCooldownMs: 1 * MIN,
  mercyMs: 3 * MIN,
  bubbleMs: 5 * MIN,
  bubbleCost: 30,
  hatchMs: 2 * MIN,
  heatPerSteal: 30,
  heatDecayMs: 30 * S,
  roamTickMs: 1 * MIN,
  roamBerries: 2,
  roamXp: 4,
  raidLockMs: 6 * MIN,
};

export const EVERYDAY: Tuning = {
  ...DEMO,
  snareRefillMs: 4 * H,
  sameVictimCooldownMs: 24 * H,
  retryCooldownMs: 30 * MIN,
  mercyMs: 8 * H,
  bubbleMs: 6 * H,
  hatchMs: 8 * H,
  heatDecayMs: 15 * MIN,
  roamTickMs: 20 * MIN,
};

export const tuning: Tuning = DEMO;

export const MAX_LEVEL = 30;
export const EVOLVE_AT = [10, 20] as const;
export const MAX_ROAMING = 3;
export const TEAM_SIZE = 3;
/**
 * Below this a stolen creature is restless and cannot be hidden in the den, so
 * the player it was taken from has a chance to take it back.
 */
export const RESTLESS_BELOW = 30;
/** Heat at which a thief is shown as wanted, and at which shields stop working. */
export const WANTED_HEAT = 50;
export const SHIELDLESS_HEAT = 80;
export const MAX_HEAT = 100;
export const MAX_SNARES_PER_RAID = 3;
/** A battle that runs this long is a draw, so a replay always ends. */
export const MAX_ROUNDS = 60;

export const denCapacity = (trainerLevel: number) =>
  Math.min(24, 6 + Math.floor(trainerLevel / 2) * 2);
