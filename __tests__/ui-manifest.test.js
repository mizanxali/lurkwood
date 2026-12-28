import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = join(__dirname, '..');
const script = join(root, 'scripts/gen-assets.mjs');

test('the manifest lists what is there and nothing else', () => {
  const dir = mkdtempSync(join(tmpdir(), 'lurk-'));
  const put = p => {
    mkdirSync(join(dir, p, '..'), { recursive: true });
    writeFileSync(join(dir, p), 'x');
  };
  ['assets/sprites/fox-1.webp', 'assets/sprites/dragon-1.webp', 'assets/items/berry.png', 'assets/items/berry.webp',
    'assets/ui/bar.webp.tmp.png', 'assets/scenes/forest-far.webp'].forEach(put);
  execFileSync('node', [script, '--root', dir, '--no-shrink'], { stdio: 'pipe' });
  const text = readFileSync(join(dir, 'src/ui/art/manifest.ts'), 'utf8');
  expect(text.match(/require\('[^']+'\)/g)).toEqual([
    "require('../../../assets/sprites/fox-1.webp')",
    "require('../../../assets/scenes/forest-far.webp')",
    "require('../../../assets/items/berry.webp')",
  ]);
});

test('every file in the committed manifest exists', () => {
  const text = readFileSync(join(root, 'src/ui/art/manifest.ts'), 'utf8');
  for (const [, p] of text.matchAll(/require\('([^']+)'\)/g)) {
    expect([p, existsSync(join(root, 'src/ui/art', p))]).toEqual([p, true]);
  }
});
