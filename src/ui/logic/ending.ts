import type { Ending } from '../../core/battle';
import type { LiveBattle } from '../../state/types';

export interface Verdict {
  title: string;
  line: string;
  tone: 'good' | 'bad' | 'plain';
}

/** How the end reads for the player who is looking, whichever side they fought on. */
export const verdictOf = (b: LiveBattle, foe: string, mine: string): Verdict => {
  const end = b.state.ending as Ending;
  const good = (title: string, line: string): Verdict => ({ title, line, tone: 'good' });
  const bad = (title: string, line: string): Verdict => ({ title, line, tone: 'bad' });
  const plain = (title: string, line: string): Verdict => ({ title, line, tone: 'plain' });

  if (b.kind === 'raid') {
    switch (end) {
      case 'caught': return good('Got it!', `${foe} is in the snare. ${b.foeAlias} will notice any moment now.`);
      case 'won': return plain('Too rough!', `${foe} fainted, and a fainted one slips the snare. Gentler next time.`);
      case 'lost': return bad('Ouch', `${foe} sent your whole team home. It is still out there.`);
      case 'fled': return plain('Gone in a rustle', 'You were never here. Nobody saw a thing.');
      case 'draw': return plain('Out of breath', 'Everyone got tired and wandered off.');
    }
  }
  if (b.kind === 'defence') {
    switch (end) {
      case 'caught': return bad('Stolen!', `${b.foeAlias} got away with ${mine}. It is marked now, so go and get it back.`);
      case 'won': return plain('Close one', `${mine} fainted, but nobody can snare a fainted Snatchling. It stays.`);
      case 'lost': return good('Chased off!', `${mine} flattened them. ${b.foeAlias} will need a minute.`);
      case 'fled': return good('They ran!', `${b.foeAlias} took one look at ${mine} and left.`);
      case 'draw': return good('Still yours', `${b.foeAlias} ran out of time.`);
    }
  }
  const won = b.mySide === 0 ? end === 'won' : end === 'lost' || end === 'fled';
  if (end === 'draw') return plain('A draw', 'Honours even. Snacks for everyone.');
  if (won) {
    return b.kind === 'spar'
      ? good('Shadow scattered', 'It will be back. Shadows always are.')
      : good('You won!', `${b.foeAlias} owes you a berry.`);
  }
  if (end === 'fled') return plain('Enough for today', 'A tactical stroll in the other direction.');
  return b.kind === 'spar'
    ? bad('Beaten by a shadow', 'Best not mention this to anyone.')
    : bad('You lost', `${b.foeAlias} is being very polite about it.`);
};
