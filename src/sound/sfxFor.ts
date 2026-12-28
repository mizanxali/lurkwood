import type { BattleEvent, Ending, Side } from '../core/battle';
import type { Element } from '../core/elements';
import type { SfxName } from './names';

/** `Ending` is told from side 0. For the owner of side 1 a catch is a loss. */
const endSfx = (ending: Ending, mySide: Side): SfxName | null => {
  switch (ending) {
    case 'caught':
    case 'won':
      return mySide === 0 ? 'victory' : 'loss';
    case 'lost':
      return mySide === 0 ? 'loss' : 'victory';
    case 'fled':
      return mySide === 0 ? null : 'victory';
    case 'draw':
      return null;
  }
};

/**
 * The sound a battle event starts with, or null for one that is seen and not
 * heard. `element` is the element of the blow, null when it is physical.
 *
 * A snare is one event but several moments: this gives the throw. The shakes
 * and the catch or break are played as the animation reaches them.
 */
export const sfxFor = (
  event: BattleEvent,
  element: Element | null,
  mySide: Side = 0,
): SfxName | null => {
  switch (event.t) {
    // A lunge and a support skill are heard in what they lead to.
    case 'skill': return event.kind === 'elemental' ? 'cast' : null;
    case 'damage': return event.crit ? 'crit' : element ? `hit_${element}` : 'hit';
    case 'miss': return 'miss';
    case 'heal': return 'heal';
    case 'stage': return event.by > 0 ? 'stat_up' : 'stat_down';
    case 'burned':
    case 'burn-tick': return 'burn';
    case 'stunned':
    case 'stun-skip': return 'stun';
    case 'faint': return 'faint';
    case 'swap': return 'swap';
    case 'snare': return 'snare_throw';
    case 'end': return endSfx(event.ending, mySide);
  }
};
