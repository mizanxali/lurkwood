import type { Element } from './elements';

export type Effect =
  | { t: 'burn'; permille: number }
  | { t: 'stun'; permille: number }
  | { t: 'heal'; percent: number }
  | { t: 'raise'; stat: StageStat; by: number }
  | { t: 'lower'; stat: StageStat; by: number }
  | { t: 'recoil'; percent: number };

/** Stats a skill can push up or down during one battle. */
export type StageStat = 'attack' | 'defense' | 'speed' | 'accuracy';

export interface Skill {
  id: string;
  /** Name per form, so a skill grows with its owner. */
  names: [string, string, string];
  blurb: string;
  kind: 'physical' | 'elemental' | 'support';
  power: number;
  /** Out of 100. */
  accuracy: number;
  hits?: [number, number];
  critPermille?: number;
  /** Rounds before it can be used again. */
  cooldown: number;
  unlock: number;
  effects: Effect[];
}

const strike = (id: string, names: Skill['names'], blurb: string): Skill => ({
  id, names, blurb, kind: 'physical', power: 13, accuracy: 100, cooldown: 0, unlock: 1, effects: [],
});
const spark = (id: string, names: Skill['names'], blurb: string): Skill => ({
  id, names, blurb, kind: 'elemental', power: 15, accuracy: 92, cooldown: 0, unlock: 1, effects: [],
});

/** Four slots per family: strike, spark, trick, finisher. */
export const SKILLS: Record<Element, [Skill, Skill, Skill, Skill]> = {
  fire: [
    strike('tail-swat', ['Tail Swat', 'Tail Lash', 'Tail Scourge'], 'A quick smack with a smoking tail.'),
    spark('ember-spit', ['Ember Spit', 'Flame Lick', 'Pyre Breath'], 'Spits hot coals.'),
    {
      id: 'smokescreen', names: ['Puff of Smoke', 'Smokescreen', 'Ash Veil'],
      blurb: 'Foe misses more often.', kind: 'support', power: 0, accuracy: 100,
      cooldown: 2, unlock: 5, effects: [{ t: 'lower', stat: 'accuracy', by: 1 }],
    },
    {
      id: 'blaze-rush', names: ['Blaze Rush', 'Wildfire Rush', 'Inferno Rush'],
      blurb: 'Big fire hit. Often burns.', kind: 'elemental', power: 23, accuracy: 85,
      cooldown: 2, unlock: 8, effects: [{ t: 'burn', permille: 500 }],
    },
  ],
  water: [
    strike('fin-slap', ['Fin Slap', 'Fin Crack', 'Fin Breaker'], 'Wet and rude.'),
    spark('bubble-pop', ['Bubble Pop', 'Bubble Burst', 'Tide Burst'], 'Bubbles that hurt.'),
    {
      id: 'mist', names: ['Cool Mist', 'Soothing Mist', 'Moonlit Mist'],
      blurb: 'Heals a quarter of its health.', kind: 'support', power: 0, accuracy: 100,
      cooldown: 4, unlock: 5, effects: [{ t: 'heal', percent: 24 }],
    },
    {
      id: 'undertow', names: ['Undertow', 'Riptide', 'Maelstrom'],
      blurb: 'Drags the foe down and slows it.', kind: 'elemental', power: 19, accuracy: 90,
      cooldown: 2, unlock: 8, effects: [{ t: 'lower', stat: 'speed', by: 1 }],
    },
  ],
  nature: [
    strike('antler-jab', ['Twig Jab', 'Antler Jab', 'Antler Gore'], 'Pointy end first.'),
    spark('thorn-flick', ['Thorn Flick', 'Thorn Volley', 'Thorn Storm'], 'Flings thorns.'),
    {
      id: 'root-hold', names: ['Root Trip', 'Root Hold', 'Root Prison'],
      blurb: 'May make the foe lose a turn.', kind: 'elemental', power: 6, accuracy: 90,
      cooldown: 3, unlock: 5, effects: [{ t: 'stun', permille: 650 }],
    },
    {
      id: 'briar-flurry', names: ['Briar Flurry', 'Bramble Flurry', 'Wildwood Flurry'],
      blurb: 'Hits two to four times.', kind: 'elemental', power: 8, accuracy: 90, hits: [2, 4],
      cooldown: 2, unlock: 8, effects: [],
    },
  ],
  earth: [
    strike('claw-rake', ['Claw Rake', 'Claw Rend', 'Claw Quake'], 'Digging claws, other uses.'),
    spark('rock-toss', ['Pebble Toss', 'Rock Toss', 'Boulder Toss'], 'Throws the ground at you.'),
    {
      id: 'stone-skin', names: ['Dust Coat', 'Stone Skin', 'Granite Skin'],
      blurb: 'Raises defense.', kind: 'support', power: 0, accuracy: 100,
      cooldown: 2, unlock: 5, effects: [{ t: 'raise', stat: 'defense', by: 1 }],
    },
    {
      id: 'cave-in', names: ['Cave-In', 'Landslide', 'World Cracker'],
      blurb: 'Huge, slow, may miss.', kind: 'elemental', power: 31, accuracy: 76,
      cooldown: 2, unlock: 8, effects: [],
    },
  ],
  wind: [
    strike('peck', ['Peck', 'Talon Rake', 'Talon Dive'], 'Beak, meet face.'),
    spark('gust', ['Gust', 'Squall', 'Tempest'], 'A shove of cold air.'),
    {
      id: 'tailwind', names: ['Updraft', 'Tailwind', 'Jetstream'],
      blurb: 'Raises speed and attack.', kind: 'support', power: 0, accuracy: 100,
      cooldown: 3, unlock: 5,
      effects: [{ t: 'raise', stat: 'speed', by: 1 }, { t: 'raise', stat: 'attack', by: 1 }],
    },
    {
      id: 'razor-gale', names: ['Razor Gale', 'Cutting Gale', 'Severing Gale'],
      blurb: 'Lands critical hits often.', kind: 'elemental', power: 19, accuracy: 92, critPermille: 400,
      cooldown: 2, unlock: 8, effects: [],
    },
  ],
  lightning: [
    strike('wing-bash', ['Wing Bash', 'Wing Crash', 'Wing Hammer'], 'Fuzzy but firm.'),
    spark('static-zap', ['Static Zap', 'Arc Zap', 'Storm Arc'], 'A sharp little shock.'),
    {
      id: 'dazzle-dust', names: ['Dazzle Dust', 'Glare Dust', 'Aurora Dust'],
      blurb: 'Lowers defense, may stun.', kind: 'support', power: 0, accuracy: 95,
      cooldown: 3, unlock: 5,
      effects: [{ t: 'lower', stat: 'defense', by: 1 }, { t: 'stun', permille: 300 }],
    },
    {
      id: 'thunder-dive', names: ['Thunder Dive', 'Bolt Dive', 'Skyfall Dive'],
      blurb: 'Enormous hit that hurts it too.', kind: 'elemental', power: 28, accuracy: 88,
      cooldown: 2, unlock: 8, effects: [{ t: 'recoil', percent: 20 }],
    },
  ],
};
