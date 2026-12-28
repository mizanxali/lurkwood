import type { StatKey } from './species';

export interface Relic {
  id: string;
  name: string;
  blurb: string;
  bonus: Partial<Record<StatKey, number>>;
}

export const RELICS: Record<string, Relic> = {
  'acorn-helm': { id: 'acorn-helm', name: 'Acorn Helm', blurb: 'One size fits none.', bonus: { pd: 6, hp: 4 } },
  'moon-shard': { id: 'moon-shard', name: 'Moon Shard', blurb: 'Hums when stolen.', bonus: { ea: 7, ed: 3 } },
  'river-bell': { id: 'river-bell', name: 'River Bell', blurb: 'Rings under water only.', bonus: { hp: 14 } },
  'wolf-tooth': { id: 'wolf-tooth', name: 'Wolf Tooth', blurb: 'The wolf wants it back.', bonus: { pa: 8 } },
  'feather-charm': { id: 'feather-charm', name: 'Feather Charm', blurb: 'Weighs less than nothing.', bonus: { spd: 8 } },
  'bark-shield': { id: 'bark-shield', name: 'Bark Shield', blurb: 'Still growing.', bonus: { pd: 4, ed: 6 } },
  'amber-eye': { id: 'amber-eye', name: 'Amber Eye', blurb: 'It blinked once.', bonus: { ea: 4, spd: 4 } },
  'thief-knot': { id: 'thief-knot', name: "Thief's Knot", blurb: 'Only a thief can untie it.', bonus: { pa: 4, spd: 5 } },
};

export const RELIC_IDS = Object.keys(RELICS);
