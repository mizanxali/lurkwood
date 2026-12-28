#!/usr/bin/env node
// node bots/ctl.mjs NAME ORDER...   e.g. node bots/ctl.mjs nettle raid Pip
import net from 'node:net';
import { join } from 'node:path';

const [name, ...order] = process.argv.slice(2);
if (!name || !order.length) {
  console.error('node bots/ctl.mjs NAME ORDER...   (try: node bots/ctl.mjs nettle help)');
  process.exit(2);
}
const state = process.env.LURKWOOD_BOTS ?? join(import.meta.dirname, 'state');
const socket = net.connect(join(state, name.toLowerCase(), 'ctl.sock'));
let text = '';
socket.on('error', () => {
  console.error(`${name} is not running.`);
  process.exit(1);
});
socket.on('connect', () => socket.write(`${order.join(' ')}\n`));
socket.on('data', d => {
  text += d;
  if (!text.endsWith('\n')) return;
  const r = JSON.parse(text);
  console.log(JSON.stringify(r, null, 2));
  process.exit(r.ok ? 0 : 1);
});
socket.on('end', () => {
  console.error('It left without answering.');
  process.exit(1);
});
