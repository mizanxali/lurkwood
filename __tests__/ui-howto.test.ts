jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: jest.fn(), setItem: jest.fn() } }));
import { tuning } from '../src/core/tuning';
import { isDue } from '../src/ui/lesson';
import { cards, span } from '../src/ui/logic/howto';

test('the cards open once for each new trainer, and whenever asked', () => {
  expect(isDue({ taught: undefined, asked: false }, 5)).toBe(false);
  expect(isDue({ taught: null, asked: false }, undefined)).toBe(false);
  expect(isDue({ taught: null, asked: false }, 5)).toBe(true);
  expect(isDue({ taught: 5, asked: false }, 5)).toBe(false);
  expect(isDue({ taught: 5, asked: false }, 9)).toBe(true);
  expect(isDue({ taught: 5, asked: true }, 5)).toBe(true);
});

test('the cards quote the real rules and stay short', () => {
  const all = cards('Cindling');
  const text = JSON.stringify(all);
  expect(text).toContain(`${tuning.snareMax} snares`);
  expect(text).toContain(span(tuning.hatchMs));
  expect(text).toContain('Cindling');
  for (const c of all) {
    const words = [...c.lines, ...(c.steps ?? []).map(s => s.text)].join(' ').split(' ').length;
    expect(words).toBeLessThan(50);
    expect(c.title.length).toBeLessThan(18);
  }
  expect([span(180_000), span(60_000), span(3_600_000), span(14_400_000)]).toEqual(['3 minutes', '1 minute', '1 hour', '4 hours']);
});
