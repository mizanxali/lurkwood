import { instinct, legalActions, playRound, startBattle, type BattleEvent, type Ending } from '../src/core/battle';
import { ELEMENTS } from '../src/core/elements';
import { SPECIES_IDS } from '../src/core/species';
import LOOPS from '../src/sound/loops.json';
import { MUSIC, SFX } from '../src/sound/names';
import { sfxFor } from '../src/sound/sfxFor';

// The app has no Node types, and needs them nowhere else.
declare const __dirname: string;
const { existsSync, readdirSync, readFileSync, statSync } = require('fs') as {
  existsSync(path: string): boolean;
  readdirSync(path: string): string[];
  readFileSync(path: string, encoding: 'utf8'): string;
  statSync(path: string): { size: number };
};
const { join } = require('path') as { join(...parts: string[]): string };

const DIR = join(__dirname, '../assets/sounds');
const VOICES = SPECIES_IDS.flatMap(s => [1, 2, 3].map(f => `voice_${s}_${f}`));
const NAMES = [...SFX, ...MUSIC, ...VOICES];

describe('files', () => {
  it.each(NAMES)('%s has a file that is loaded under its own name', name => {
    expect(existsSync(join(DIR, `${name}.m4a`))).toBe(true);
    const table = readFileSync(join(__dirname, '../src/sound/files.ts'), 'utf8');
    const key = name.startsWith('voice_') ? '' : `  ${name}: `;
    expect(table).toContain(`${key}() => require('../../assets/sounds/${name}.m4a')`);
  });

  it('has no file that nothing plays, and stays under 4 MB', () => {
    const files = readdirSync(DIR).filter(f => !f.startsWith('.'));
    expect(files.sort()).toEqual(NAMES.map(n => `${n}.m4a`).sort());
    expect(files.reduce((n, f) => n + statSync(join(DIR, f)).size, 0)).toBeLessThan(4e6);
  });

  it('uses names that Android accepts for a resource', () => {
    for (const n of NAMES) expect(n).toMatch(/^[a-z][a-z0-9_]*$/);
  });

  it('knows how long each theme is', () => {
    expect(Object.keys(LOOPS).sort()).toEqual([...MUSIC].sort());
  });
});

describe('sfxFor', () => {
  const blow = (crit: boolean): BattleEvent =>
    ({ t: 'damage', side: 1, amount: 5, hp: 10, crit, matchup: 100 });
  const end = (ending: Ending): BattleEvent => ({ t: 'end', ending });

  it('gives each element its own blow', () => {
    const heard = ELEMENTS.map(e => sfxFor(blow(false), e));
    expect(new Set(heard).size).toBe(ELEMENTS.length);
    for (const s of heard) expect(SFX).toContain(s);
    expect(sfxFor(blow(false), null)).toBe('hit');
    expect(sfxFor(blow(true), 'fire')).toBe('crit');
  });

  it('winds up only an elemental skill', () => {
    const skill = (kind: 'physical' | 'elemental' | 'support'): BattleEvent =>
      ({ t: 'skill', side: 0, slot: 0, name: 'x', kind });
    expect(sfxFor(skill('elemental'), 'wind')).toBe('cast');
    expect(sfxFor(skill('physical'), null)).toBeNull();
    expect(sfxFor(skill('support'), 'wind')).toBeNull();
  });

  it('tells a stat going up from one going down', () => {
    expect(sfxFor({ t: 'stage', side: 0, stat: 'speed', by: 1 }, null)).toBe('stat_up');
    expect(sfxFor({ t: 'stage', side: 0, stat: 'speed', by: -1 }, null)).toBe('stat_down');
  });

  it('ends on the note that suits the player, whichever side they are', () => {
    expect(sfxFor(end('caught'), null)).toBe('victory');
    expect(sfxFor(end('won'), null)).toBe('victory');
    expect(sfxFor(end('lost'), null)).toBe('loss');
    expect(sfxFor(end('fled'), null)).toBeNull();
    expect(sfxFor(end('draw'), null)).toBeNull();
    expect(sfxFor(end('caught'), null, 1)).toBe('loss');
    expect(sfxFor(end('won'), null, 1)).toBe('loss');
    expect(sfxFor(end('lost'), null, 1)).toBe('victory');
    expect(sfxFor(end('fled'), null, 1)).toBe('victory');
  });

  it('answers every event of real fights with a known name or silence', () => {
    const seen = new Set<string>();
    const pet = (species: (typeof SPECIES_IDS)[number]) => ({
      id: species, species, level: 20, xp: 0, rarity: 'common' as const, loyalty: 100,
      training: { hp: 0, spd: 0, ea: 0, pa: 0, ed: 0, pd: 0 }, relics: [], relic: null,
    }) as never;
    for (const [i, a] of SPECIES_IDS.entries()) {
      let s = startBattle({
        seed: `sound${i}`, mode: 'raid', snares: 3,
        teams: [[pet(a), pet(SPECIES_IDS[(i + 1) % 6])], [pet(SPECIES_IDS[(i + 2) % 6])]],
      });
      while (!s.ending) {
        const mine = legalActions(s, 0).filter(x => x.t !== 'flee');
        const round = playRound(s, mine[s.round % mine.length], instinct(s, 1));
        for (const e of round.events) {
          seen.add(e.t);
          const name = sfxFor(e, ELEMENTS[i]);
          if (name !== null) expect(SFX).toContain(name);
        }
        s = round.state;
      }
    }
    expect([...seen]).toEqual(expect.arrayContaining(['skill', 'damage', 'snare', 'end']));
  });
});
