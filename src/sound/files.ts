import type { SpeciesId } from '../core/species';
import type { MusicName, SfxName } from './names';

/**
 * Where each sound is. Metro needs every path written out. They are functions
 * so that importing this file loads nothing: Jest cannot read an `.m4a`, and a
 * test that renders a screen should not have to care.
 */
type Asset = () => number;

export const SFX_FILES: Record<SfxName, Asset> = {
  press: () => require('../../assets/sounds/press.m4a'),
  card: () => require('../../assets/sounds/card.m4a'),
  denied: () => require('../../assets/sounds/denied.m4a'),
  coins: () => require('../../assets/sounds/coins.m4a'),
  cast: () => require('../../assets/sounds/cast.m4a'),
  hit: () => require('../../assets/sounds/hit.m4a'),
  hit_fire: () => require('../../assets/sounds/hit_fire.m4a'),
  hit_water: () => require('../../assets/sounds/hit_water.m4a'),
  hit_nature: () => require('../../assets/sounds/hit_nature.m4a'),
  hit_earth: () => require('../../assets/sounds/hit_earth.m4a'),
  hit_wind: () => require('../../assets/sounds/hit_wind.m4a'),
  hit_lightning: () => require('../../assets/sounds/hit_lightning.m4a'),
  crit: () => require('../../assets/sounds/crit.m4a'),
  miss: () => require('../../assets/sounds/miss.m4a'),
  heal: () => require('../../assets/sounds/heal.m4a'),
  stat_up: () => require('../../assets/sounds/stat_up.m4a'),
  stat_down: () => require('../../assets/sounds/stat_down.m4a'),
  burn: () => require('../../assets/sounds/burn.m4a'),
  stun: () => require('../../assets/sounds/stun.m4a'),
  faint: () => require('../../assets/sounds/faint.m4a'),
  swap: () => require('../../assets/sounds/swap.m4a'),
  snare_throw: () => require('../../assets/sounds/snare_throw.m4a'),
  snare_shake: () => require('../../assets/sounds/snare_shake.m4a'),
  snare_catch: () => require('../../assets/sounds/snare_catch.m4a'),
  snare_break: () => require('../../assets/sounds/snare_break.m4a'),
  raid_alert: () => require('../../assets/sounds/raid_alert.m4a'),
  arrive: () => require('../../assets/sounds/arrive.m4a'),
  met: () => require('../../assets/sounds/met.m4a'),
  bubble: () => require('../../assets/sounds/bubble.m4a'),
  victory: () => require('../../assets/sounds/victory.m4a'),
  loss: () => require('../../assets/sounds/loss.m4a'),
  level_up: () => require('../../assets/sounds/level_up.m4a'),
  evolve: () => require('../../assets/sounds/evolve.m4a'),
  egg_wobble: () => require('../../assets/sounds/egg_wobble.m4a'),
  egg_hatch: () => require('../../assets/sounds/egg_hatch.m4a'),
};

export const MUSIC_FILES: Record<MusicName, Asset> = {
  forest: () => require('../../assets/sounds/forest.m4a'),
  battle: () => require('../../assets/sounds/battle.m4a'),
};

export const VOICE_FILES: Record<SpeciesId, [Asset, Asset, Asset]> = {
  fox: [
    () => require('../../assets/sounds/voice_fox_1.m4a'),
    () => require('../../assets/sounds/voice_fox_2.m4a'),
    () => require('../../assets/sounds/voice_fox_3.m4a'),
  ],
  axolotl: [
    () => require('../../assets/sounds/voice_axolotl_1.m4a'),
    () => require('../../assets/sounds/voice_axolotl_2.m4a'),
    () => require('../../assets/sounds/voice_axolotl_3.m4a'),
  ],
  jackalope: [
    () => require('../../assets/sounds/voice_jackalope_1.m4a'),
    () => require('../../assets/sounds/voice_jackalope_2.m4a'),
    () => require('../../assets/sounds/voice_jackalope_3.m4a'),
  ],
  mole: [
    () => require('../../assets/sounds/voice_mole_1.m4a'),
    () => require('../../assets/sounds/voice_mole_2.m4a'),
    () => require('../../assets/sounds/voice_mole_3.m4a'),
  ],
  owl: [
    () => require('../../assets/sounds/voice_owl_1.m4a'),
    () => require('../../assets/sounds/voice_owl_2.m4a'),
    () => require('../../assets/sounds/voice_owl_3.m4a'),
  ],
  moth: [
    () => require('../../assets/sounds/voice_moth_1.m4a'),
    () => require('../../assets/sounds/voice_moth_2.m4a'),
    () => require('../../assets/sounds/voice_moth_3.m4a'),
  ],
};
