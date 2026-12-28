import type { Creature } from '../../core/creature';

export interface Chapter {
  icon: string;
  text: string;
  at: number;
}

/** A creature's life in lines, oldest first, told to whoever holds it now. */
export const storyOf = (c: Creature, me: string): Chapter[] => {
  const own = c.bornTo === me;
  const first: Chapter = {
    icon: c.starter ? 'crown' : 'egg',
    text: c.starter ? 'Picked you. You think you picked it.'
      : own ? 'Yours from the very beginning'
        : c.chain[0]?.n === 1 ? `Began life with ${c.chain[0].alias}` : 'Began life with someone far away',
    at: c.bornAt,
  };
  const out = [first];
  const known = c.chain[0]?.n ?? 1;
  if (known > 1) {
    out.push({ icon: 'paw', text: `Changed hands ${known - 1} ${known === 2 ? 'time' : 'times'} nobody remembers`, at: c.chain[0].at });
  }
  for (const [i, l] of c.chain.entries()) {
    const taker = c.chain[i + 1]?.alias;
    const text = l.to === me ? (own ? `You took it back from ${l.alias}` : `You stole it from ${l.alias}`)
      : l.from === me ? `${taker ?? 'Someone'} stole it from you`
        : `${taker ? `${taker} stole it` : 'Stolen'} from ${l.alias}`;
    out.push({ icon: l.to === me ? 'snare-shut' : 'snare', text, at: l.at });
  }
  return out;
};
