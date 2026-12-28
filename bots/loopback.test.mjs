// Whole trainers as their own processes, over real engines, sessions and
// signatures. No radio: they meet over loopback, two of them through a third.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import net from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';

const HERE = import.meta.dirname;
const skip = existsSync(join(HERE, '.venv/bin/python')) ? false : 'bots/.venv is not set up';
const PORT = '47910';
const state = mkdtempSync(join(tmpdir(), 'lurk-'));
const running = new Map();

const start = (name, ...flags) => {
  const child = spawn(
    process.execPath,
    [join(HERE, 'run.mjs'), '--name', name, '--no-radio', '--port', PORT, '--state', state, ...flags],
    { stdio: ['ignore', 'pipe', 'pipe'] },
  );
  const t = { name, child, log: '', gone: new Promise(done => child.once('exit', done)) };
  for (const s of [child.stdout, child.stderr]) s.on('data', d => (t.log += d));
  running.set(name, t);
  return t;
};

const order = (name, line) =>
  new Promise((resolve, reject) => {
    const s = net.connect(join(state, name, 'ctl.sock'));
    let text = '';
    s.once('error', reject);
    s.once('connect', () => s.write(`${line}\n`));
    s.on('data', d => {
      text += d;
      if (text.endsWith('\n')) resolve(s.destroy() && JSON.parse(text));
    });
    s.once('close', () => reject(new Error(`${name} left during "${line}"`)));
  });

const until = async (what, f, seconds = 40) => {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(200)) {
    const r = await Promise.resolve().then(f).catch(() => null);
    if (r) return r;
  }
  throw new Error(`waited ${seconds} s for ${what}\n${[...running.values()].map(t => t.log).join('\n')}`);
};
const meet = (a, alias) => until(`${a} to meet ${alias}`, async () => (await order(a, `meet ${alias} 1`)).ok);
const disk = name => JSON.parse(readFileSync(join(state, name, 'save.json'), 'utf8'));
const holds = (name, id) => disk(name).creatures.some(c => c.id === id);

/** Fresh victims until one raid ends in a catch: snares may miss. */
const steal = async (prepare, ended) => {
  for (let i = 0; i < 6; i++) {
    // Snares grow back slowly; a new thief has three.
    if ((await order('nettle', 'save')).snares < 3) {
      running.get('nettle').child.kill('SIGINT');
      await running.get('nettle').gone;
      start('nettle', '--fresh');
      await meet('nettle', 'Old Bramwick');
    }
    running.get('pip')?.child.kill('SIGINT');
    await running.get('pip')?.gone;
    start('pip', '--fresh', '--defend');
    // The last Pip is a stranger with the same name: wait for the new address.
    const me = await until('pip to start', async () => (await order('pip', 'save')).me);
    await until('nettle to see it', async () => (await order('nettle', `meet ${me} 1`)).ok);
    const id = disk('pip').creatures.find(c => !c.starter).id;
    await prepare();
    const raid = order('nettle', `raid ${me} ${id}`);
    raid.catch(() => {});
    // Over when the thief says so, or when the owner is killed on the way.
    const r = await Promise.race([raid, running.get('pip').gone.then(() => ({ what: 'killed' }))]);
    if (await ended(r, id)) return id;
    assert.notEqual(r.what, 'refused', JSON.stringify(r));
  }
  throw new Error('never caught anything');
};

before(async () => {
  if (skip) return;
  start('bramwick');
  await until('a lead', () => running.get('bramwick').log.includes('walks the forest'));
  start('nettle');
  await meet('nettle', 'Old Bramwick');
});

after(async () => {
  for (const t of running.values()) t.child.kill('SIGINT');
  await Promise.all([...running.values()].map(t => t.gone));
  rmSync(state, { recursive: true, force: true });
});

test('a raid across a relay ends with one owner', { skip }, async () => {
  const id = await steal(() => {}, r => r.what === 'stolen');
  await until('the owner to hear it landed', () => disk('pip').outgoing.length === 0);
  assert.ok(holds('nettle', id));
  assert.ok(!holds('pip', id));
  const link = disk('nettle').creatures.find(c => c.id === id).chain.at(-1);
  assert.equal(link.from, disk('pip').me);
  assert.equal(link.to, disk('nettle').me);
});

test('an owner killed between the save and the send still delivers', { skip }, async () => {
  const id = await steal(
    () => order('pip', 'die-at give'),
    async (_r, prey) => {
      if (running.get('pip').child.signalCode !== 'SIGKILL') return false;
      return !holds('pip', prey);
    },
  );
  assert.ok(!holds('nettle', id), 'nobody has it while it is on its way');
  assert.equal(disk('pip').outgoing[0].creature.id, id);
  start('pip');
  await until('the creature to arrive', () => holds('nettle', id), 90);
  await until('the owner to hear it', () => disk('pip').outgoing.length === 0);
  assert.ok(!holds('pip', id));
});

test('when the lead is killed another takes over, and a duel goes on', { skip }, async () => {
  running.get('bramwick').child.kill('SIGKILL');
  const took = t => /with(out)? (the|a) radio/.test(t.log.split('the lead trainer left')[1] ?? '');
  await until('a new lead', () => took(running.get('nettle')) || took(running.get('pip')));
  await sleep(3000);
  assert.ok((await until('a duel', async () => {
    await meet('nettle', disk('pip').me);
    const r = await order('nettle', `duel ${disk('pip').me}`);
    return r.ok && r;
  })).ok);
  const duelled = name => disk(name).journal.some(j => j.kind === 'duel');
  await until('the duel to end', () => duelled('nettle') && duelled('pip'), 120);
});
