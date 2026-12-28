#!/usr/bin/env node
// Scans assets/ and writes src/ui/art/manifest.ts, because Metro only follows
// static requires. Run it again whenever art is added: node scripts/gen-assets.mjs
//
// It also makes a small idle-only copy of every sprite sheet, for the forest.
// A full sheet takes 19 MB once decoded, a small one 5, and the forest can
// show fifteen.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const opt = name => {
  const i = args.indexOf(name);
  return i < 0 ? undefined : args[i + 1];
};
const root = opt('--root') ?? join(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'src/ui/art/manifest.ts');
const smallDir = join(root, 'src/ui/art/small');

const IMAGE = /\.(webp|png|jpg)$/;
const CREATURE = /^(fox|axolotl|jackalope|mole|owl|moth)-[123]$/;

/** Name to absolute path. A webp wins over a png of the same name. */
const scan = (dir, accept = () => true) => {
  const found = {};
  if (!existsSync(dir)) return found;
  for (const f of readdirSync(dir).filter(x => IMAGE.test(x) && !x.includes('.tmp.')).sort()) {
    const name = f.replace(IMAGE, '');
    // Metro reads name@2x as a density of `name`, so those are not separate art.
    if (name.includes('@')) continue;
    if (!accept(name)) {
      console.warn(`skipped ${relative(root, join(dir, f))}: not a name the game knows`);
      continue;
    }
    if (!found[name] || f.endsWith('.webp')) found[name] = join(dir, f);
  }
  return found;
};

const isCreature = n => CREATURE.test(n);
const sprites = scan(join(root, 'assets/sprites'), isCreature);
const portraits = scan(join(root, 'assets/portraits'), isCreature);
const scenes = scan(join(root, 'assets/scenes'));
const items = scan(join(root, 'assets/items'));
const ui = scan(join(root, 'assets/ui'));

/** How far a creature reaches in front of its centre, as a part of the frame: [idle, attacking]. */
const reachFile = join(smallDir, 'reach.json');
const reach = existsSync(reachFile) ? JSON.parse(readFileSync(reachFile, 'utf8')) : {};
const measure = src => ['6-23', '18-23,0-11'].map(drop => {
  const box = execFileSync('magick', [
    src, '-alpha', 'extract', '-crop', '448x448', '+repage', '-delete', drop,
    '-evaluate-sequence', 'max', '-threshold', '10%', '-format', '%@', 'info:',
  ]).toString();
  const [, w, x] = box.match(/^(\d+)x\d+\+(\d+)/).map(Number);
  return Math.round(((x + w - 224) / 448) * 1000) / 1000;
});

const shrink = () => {
  mkdirSync(smallDir, { recursive: true });
  for (const f of readdirSync(smallDir).filter(x => IMAGE.test(x))) {
    if (!sprites[f.replace(IMAGE, '')]) rmSync(join(smallDir, f));
  }
  for (const [name, src] of Object.entries(sprites)) {
    const dst = join(smallDir, `${name}.webp`);
    if (existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs && reach[name] && !args.includes('--force')) continue;
    try {
      // The first two rows hold the idle loop.
      execFileSync('magick', [
        src, '-crop', '2688x896+0+0', '+repage', '-filter', 'Lanczos', '-resize', '1920x640!',
        '-quality', '88', dst,
      ]);
      reach[name] = measure(src);
    } catch (e) {
      console.warn(`could not shrink ${name}: ${String(e.message).split('\n')[0]}`);
    }
  }
  const rows = Object.keys(sprites).sort().filter(k => reach[k]).map(k => `  "${k}": ${JSON.stringify(reach[k])}`);
  writeFileSync(reachFile, `{\n${rows.join(',\n')}\n}\n`);
};
/** The painted gold button in the other colours the game needs: brightness, saturation, hue. */
const TINTS = { green: '76,46,138', red: '80,66,83', paper: '116,42,100' };
const tint = () => {
  const src = ui['button-gold'];
  if (!src) return;
  const dir = join(root, 'src/ui/art/tint');
  mkdirSync(dir, { recursive: true });
  for (const [name, how] of Object.entries(TINTS)) {
    const dst = join(dir, `button-${name}.webp`);
    if (existsSync(dst) && statSync(dst).mtimeMs >= statSync(src).mtimeMs && !args.includes('--force')) continue;
    execFileSync('magick', [src, '-modulate', how, '-quality', '92', dst]);
  }
};
if (!args.includes('--no-shrink')) {
  shrink();
  tint();
}
const small = scan(smallDir, isCreature);

const table = (name, files) => {
  const rows = Object.keys(files).sort().map(k => {
    const p = relative(dirname(out), files[k]).split('\\').join('/');
    return `  '${k}': require('${p.startsWith('.') ? p : `./${p}`}'),`;
  });
  return `export const ${name}: Record<string, number | undefined> = {${rows.length ? `\n${rows.join('\n')}\n` : ''}};\n`;
};

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, [
  '// Written by scripts/gen-assets.mjs. Do not edit.\n',
  table('sprites', sprites),
  table('smallSprites', small),
  table('portraits', portraits),
  table('scenes', scenes),
  table('items', items),
  table('ui', ui),
].join('\n'));

const count = o => Object.keys(o).length;
console.log(
  `manifest: ${count(sprites)}/18 sprites, ${count(portraits)}/18 portraits, ` +
  `${count(scenes)} scenes, ${count(items)} items, ${count(ui)} ui`,
);
