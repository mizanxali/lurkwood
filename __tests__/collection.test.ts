import { FORMS_TOTAL, remember } from '../src/core/collection';
import { makeCreature, type Creature } from '../src/core/creature';
import { Rng } from '../src/core/rng';
import { award, newSave, type Save } from '../src/core/save';

const rng = new Rng('collection');
const pet = (over: Partial<Creature>) => makeCreature(rng, 'me', 0, over);
const withThese = (...creatures: Creature[]): Save => ({ ...newSave('Ash', 'me', 'fox', 0, rng), creatures });

test('a form counts once it was yours, and still does after it is gone', () => {
  const s = remember(withThese(pet({ species: 'owl', level: 4, rarity: 'epic' }), pet({ species: 'moth', level: 12, rarity: 'common' })));
  expect(s.found).toEqual({ 'owl-1': 'epic', 'moth-2': 'common' });
  expect(remember({ ...s, creatures: [] }).found).toEqual(s.found);
});

test('the rarest one stands, whichever came first', () => {
  const s = remember(withThese(pet({ species: 'owl', level: 4, rarity: 'rare' }), pet({ species: 'owl', level: 2, rarity: 'legendary' }), pet({ species: 'owl', level: 7, rarity: 'common' })));
  expect(s.found).toEqual({ 'owl-1': 'legendary' });
});

test('growing up adds the new form and keeps the old', () => {
  const c = pet({ species: 'fox', level: 9, rarity: 'rare' });
  expect(remember(award(remember(withThese(c)), c.id, 70, 0)).found).toEqual({ 'fox-1': 'rare', 'fox-2': 'rare' });
});

test('nothing new gives the same save back, and there are eighteen to find', () => {
  const s = remember(withThese(pet({ species: 'mole', level: 1, rarity: 'common' })));
  expect(remember(s)).toBe(s);
  expect(FORMS_TOTAL).toBe(18);
});
