/** Every effect in `assets/sounds`, in the order they are loaded. */
export const SFX = [
  'press', 'card', 'denied', 'coins',
  'cast', 'hit', 'hit_fire', 'hit_water', 'hit_nature', 'hit_earth', 'hit_wind', 'hit_lightning',
  'crit', 'miss', 'heal', 'stat_up', 'stat_down', 'burn', 'stun', 'faint', 'swap',
  'snare_throw', 'snare_shake', 'snare_catch', 'snare_break',
  'raid_alert', 'arrive', 'met', 'bubble',
  'victory', 'loss', 'level_up', 'evolve', 'egg_wobble', 'egg_hatch',
] as const;

export type SfxName = (typeof SFX)[number];

export const MUSIC = ['forest', 'battle'] as const;
export type MusicName = (typeof MUSIC)[number];
