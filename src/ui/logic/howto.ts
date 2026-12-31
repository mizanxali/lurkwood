import { matchup } from '../../core/elements';
import { SPECIES_IDS } from '../../core/species';
import { MAX_ROAMING, SHIELDLESS_HEAT, tuning, WANTED_HEAT } from '../../core/tuning';

/** The words of the "how to play" cards. Numbers come from the rules themselves. */

export type CardId = 'forest' | 'steal' | 'elements' | 'keep' | 'revenge' | 'start';

export interface Card {
  id: CardId;
  title: string;
  lines: string[];
  /** Picture and words, one row each. */
  steps?: { icon: string; text: string }[];
}

/** "3 minutes", "1 hour". */
export const span = (ms: number): string => {
  const min = Math.round(ms / 60_000);
  const [n, unit] = min >= 60 ? [Math.round(min / 60), 'hour'] : [Math.max(1, min), 'minute'];
  return `${n} ${unit}${n === 1 ? '' : 's'}`;
};

export const cards = (first: string): Card[] => [
  {
    id: 'forest', title: 'Who is out there',
    lines: [
      'Snatchlings follow people around. When someone else playing Lurkwood comes near, theirs step into your forest.',
      'Phones find each other by Bluetooth, no internet needed. If yours asks, say yes.',
    ],
  },
  {
    id: 'steal', title: 'How to steal',
    lines: ['Tap one you like. Wear it down, then throw a snare: the weaker it is, the better your odds.'],
    steps: [
      { icon: 'crown', text: 'One with a crown can never be stolen.' },
      { icon: 'heart', text: 'Do not knock it out, or it runs home.' },
      { icon: 'snare', text: `You carry ${tuning.snareMax} snares. A used one grows back in ${span(tuning.snareRefillMs)}.` },
    ],
  },
  {
    id: 'elements', title: 'Pick your fights',
    lines: [`Each element beats the next one along, and does ${matchup('fire', 'nature') - 100}% more damage to it.`],
    steps: [
      { icon: 'swap', text: 'Up to three of yours fight together. Swap if the one in front is a bad match.' },
    ],
  },
  {
    id: 'keep', title: 'Keep yours safe',
    lines: [`Up to ${MAX_ROAMING} of yours roam. They earn berries and grow, but only they can be stolen.`],
    steps: [
      { icon: 'den', text: 'The rest are safe in your den.' },
      { icon: 'bubble', text: `A bubble keeps thieves off one for ${span(tuning.bubbleMs)}.` },
      { icon: 'shield', text: 'If someone tries, press Defend and fight back.' },
    ],
  },
  {
    id: 'revenge', title: 'Take it back',
    lines: ['Lost one? Its thief cannot hide it at first. Look for the red mask, and steal it back.'],
    steps: [
      { icon: 'heat', text: `Stealing makes you hot. At ${WANTED_HEAT} everyone sees you are wanted, at ${SHIELDLESS_HEAT} your bubbles fail.` },
    ],
  },
  {
    id: 'start', title: 'Off you go',
    lines: [`Fill your den. ${SPECIES_IDS.length} kinds, 3 forms each: your journal keeps count.`],
    steps: [
      { icon: 'spar', text: `Spar with a shadow, so ${first} gets stronger.` },
      { icon: 'egg', text: `Look in your den: an egg hatches in ${span(tuning.hatchMs)}. Everyone new you meet leaves another.` },
      { icon: 'paw', text: 'Then find someone else with Lurkwood, and see what follows them.' },
    ],
  },
];
