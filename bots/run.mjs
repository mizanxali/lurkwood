#!/usr/bin/env node
// A trainer that lives on this Mac. See bots/README.md.
import './ts.mjs';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';
import { parseArgs } from 'node:util';

const HERE = import.meta.dirname;
const { values: args } = parseArgs({
  options: {
    name: { type: 'string', default: 'bramwick' },
    steal: { type: 'boolean', default: false },
    defend: { type: 'boolean', default: false },
    fresh: { type: 'boolean', default: false },
    script: { type: 'string' },
    'no-radio': { type: 'boolean', default: false },
    port: { type: 'string', default: '47800' },
    state: { type: 'string', default: join(HERE, 'state') },
    help: { type: 'boolean', short: 'h', default: false },
  },
});
if (args.help) {
  console.log(`node bots/run.mjs [--name bramwick|nettle|pip|anything] [--steal] [--defend] [--fresh]
    --steal      goes stealing from phones on its own
    --defend     takes the controls when it is raided, over the air
    --fresh      forgets the save and the mesh identity first
    --script F   runs the orders in F, one a line, then leaves (see bots/README.md)
    --no-radio   talks only to other trainers on this Mac
    --port N     the first of two ports trainers find each other on (47800)
    --state DIR  where saves and identities live (bots/state)
Give orders to a running trainer with: node bots/ctl.mjs NAME ORDER`);
  process.exit(0);
}

const name = args.name.toLowerCase();
if (!/^[a-z0-9_-]{1,16}$/.test(name)) {
  console.error('--name takes up to 16 letters, digits, - or _');
  process.exit(2);
}

// One line per event: the game's own log, with our name on it.
const print = console.log;
console.log = (first, ...rest) => {
  const m = /^\[lurk\] (\S+) (.*)$/s.exec(first);
  if (m) print(`${m[1].slice(0, 12)} ${name.padEnd(9)} ${m[2]}`, ...rest);
  else print(first, ...rest);
};

const { log } = await import('../src/dev/log.ts');
const { freshSeed, Rng } = await import('../src/core/rng.ts');
const { GameStore } = await import('../src/state/store.ts');
const { Brain } = await import('./brain.ts');
const { firstSave, temperOf } = await import('./cast.ts');
const { FileVault } = await import('./fileVault.mjs');
const { LocalMesh } = await import('./localMesh.mjs');
const { Orders } = await import('./orders.mjs');

const dir = join(args.state, name);
const ctl = join(dir, 'ctl.sock');

/** Two of the same trainer would share one identity and one save. */
const alreadyRuns = () =>
  new Promise(resolve => {
    const s = net.connect(ctl);
    s.once('connect', () => resolve(s.destroy() && true));
    s.once('error', () => resolve(false));
  });
if (await alreadyRuns()) {
  console.error(`${name} is already out there. Stop it first, or pick another --name.`);
  process.exit(1);
}
if (args.fresh) rmSync(dir, { recursive: true, force: true });
mkdirSync(dir, { recursive: true, mode: 0o700 });
rmSync(ctl, { force: true });

/** The other trainers on this Mac, which one that steals leaves alone. */
const family = () =>
  new Set(
    readdirSync(args.state).flatMap(d => {
      const path = join(args.state, d, 'save.json');
      try {
        return existsSync(path) ? [JSON.parse(readFileSync(path, 'utf8')).me] : [];
      } catch {
        return [];
      }
    }),
  );

const temper = temperOf(args.name);
const mesh = new LocalMesh({ dir, port: Number(args.port), radio: !args['no-radio'] });
const vault = new FileVault(join(dir, 'save.json'));
const store = new GameStore(mesh, vault);
const brain = new Brain(store, temper, {
  steal: args.steal, defend: args.defend, spare: address => family().has(address),
});

let leaving = null;
const leave = code => {
  leaving ??= (async () => {
    log('leaving');
    // Whatever hangs, nobody is left advertising: the service goes when we do.
    setTimeout(() => process.exit(1), 20_000).unref();
    brain.stop();
    server.close();
    // A phone left alone in a duel would wait for us for ever.
    if (store.getView().battle?.kind === 'duel') {
      store.actions.closeBattle();
      await new Promise(done => setTimeout(done, 300));
    }
    await store.stop();
    rmSync(ctl, { force: true });
    log('gone');
    process.exit(code);
  })();
  return leaving;
};
const orders = new Orders({ store, brain, mesh, leave });
const server = net.createServer(socket => orders.serve(socket));
await new Promise((resolve, reject) => {
  server.once('error', reject);
  server.listen(ctl, resolve);
});
for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP']) process.on(signal, () => leave(0));

try {
  if ((await vault.read()) === null) {
    const me = await mesh.open();
    await vault.write(JSON.stringify(firstSave(temper, me, Date.now(), new Rng(freshSeed() + Date.now()))));
  }
  await store.load();
} catch (e) {
  log('could not start', String(e));
  await leave(1);
}
if (store.getView().mesh !== 'on') await leave(1);
const s = store.getView().save;
log(`${s.alias} walks the forest with`, s.creatures.map(c => `${c.species} ${c.level}`).join(', '));
brain.start();
if (args.script) {
  const ok = await orders.script(readFileSync(args.script, 'utf8'));
  await leave(ok ? 0 : 1);
}
