import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import { join } from 'node:path';
import { setTimeout as sleep } from 'node:timers/promises';
import { log } from '../src/dev/log.ts';
import { NoAnswer, SERVICE } from '../src/net/mesh.ts';

const HERE = import.meta.dirname;
const PYTHON = join(HERE, '.venv/bin/python');
const APP_LABEL = 'lurkwood';
const LOCAL = '127.0.0.1';
const LOOK_GAP = 2_000;
const GREET_GAP = 60_000;

const short = address => String(address).slice(0, 12);
const b64 = text => Buffer.from(text, 'ascii').toString('base64');
const parse = text => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

const listen = port =>
  new Promise((resolve, reject) => {
    const server = net.createServer();
    server.once('error', reject);
    server.listen(port, LOCAL, () => resolve(server));
  });
const shut = server => new Promise(done => server.close(done));
const freePort = async () => {
  const server = await listen(0);
  const { port } = server.address();
  await shut(server);
  return port;
};

/**
 * The game's `Mesh` over `offline-protocol-service`, one service per trainer.
 *
 * A Mac has one Bluetooth radio, and a phone keeps one link to it, bound to the
 * first trainer it heard. So only one trainer, the lead, uses the radio. The
 * others join it over a stream on this Mac, and the mesh carries them the rest
 * of the way: a phone reaches them one hop further on. When the lead leaves,
 * another trainer takes the radio.
 *
 * The lead is whoever holds `port`. The system frees it however the lead dies.
 */
export class LocalMesh {
  /** The next message or request of this kind kills the process instead. For tests. */
  dieAt = '';

  constructor({ dir, port = 47800, radio = true }) {
    this.dir = dir;
    this.port = port;
    this.radio = radio;
    this.handlers = null;
    this.child = null;
    this.socket = null;
    this.pending = new Map();
    this.waiting = new Map();
    this.nextId = 1;
    this.caps = null;
    this.greeted = new Map();
    this.known = new Set();
    this.heard = new Set();
    this.lastLook = 0;
    this.lookLater = null;
    this.opening = null;
    this.stopping = false;
    /** Held by the lead: the port, and the others' lines to it. */
    this.lead = null;
    this.ropes = new Set();
    /** Held by the others: it goes slack when the lead is gone. */
    this.rope = null;
    this.reviving = false;
  }

  // The service ---------------------------------------------------------------

  /** Starts the service if it is not running, and resolves to our address. */
  open() {
    this.stopping = false;
    this.opening ??= this.#open().catch(async e => {
      await this.#down();
      throw e;
    });
    return this.opening;
  }

  async #open() {
    if (!existsSync(PYTHON)) throw new Error('bots/.venv is missing: see bots/README.md');
    mkdirSync(this.dir, { recursive: true, mode: 0o700 });
    await this.#takeRole();
    const args = await this.#configure();
    const token = join(this.dir, 'token');
    rmSync(token, { force: true });
    const tcp = await freePort();
    const out = openSync(join(this.dir, 'service.log'), 'w');
    // Its own group, so Ctrl-C reaches only us and we close things in order.
    const child = spawn(
      PYTHON,
      [
        join(HERE, 'service.py'), '--config', join(this.dir, 'config.json'),
        '--mls-root', join(this.dir, 'mls'), '--state-root', join(this.dir, 'mesh'),
        '--tcp', String(tcp), '--token-file', token, ...args,
      ],
      {
        stdio: ['pipe', out, out], detached: true,
        env: { ...process.env, OFFLINE_PROTOCOL_STORE_KEY: this.#storeKey() },
      },
    );
    closeSync(out);
    child.stdin.on('error', () => {});
    child.once('error', e => log('service', String(e)));
    child.once('exit', () => this.#dropped(child));
    this.child = child;
    this.socket = await this.#connect(tcp, token, child);
    const hello = await this.call('hello', {
      app_id: APP_LABEL, client: 'lurkwood-trainer', token: readFileSync(token, 'ascii').trim(),
    });
    this.key = await this.call('get_identity_public_key');
    if (!hello.local_address) throw new Error('the service has no address');
    log('on the mesh as', hello.local_address, this.lead ? (this.radio ? 'with the radio' : 'without a radio') : 'behind the lead trainer');
    if (this.caps) await this.publish(this.caps);
    return hello.local_address;
  }

  async #takeRole() {
    this.lead = await listen(this.port).catch(e => {
      if (e.code === 'EADDRINUSE') return null;
      throw e;
    });
    if (this.lead) {
      this.ropes.clear();
      this.lead.on('connection', s => {
        this.ropes.add(s);
        s.on('error', () => {});
        s.once('close', () => this.ropes.delete(s));
      });
      // The last lead's service may need a moment to let go.
      for (let i = 0; ; i++) {
        try {
          return await shut(await listen(this.port + 1));
        } catch (e) {
          if (i === 60) throw e;
          await sleep(250);
        }
      }
    }
    const rope = net.connect(this.port, LOCAL);
    this.rope = rope;
    rope.on('error', () => {});
    rope.once('close', () => {
      if (this.rope !== rope || this.stopping) return;
      log('the lead trainer left');
      this.#again();
    });
  }

  #configure() {
    const config = {
      app_label: APP_LABEL, profile: 'trainer',
      ble_enabled: !!this.lead && this.radio, wifi_direct_enabled: true,
      internet_enabled: false, reticulum_enabled: false, nostr_enabled: false, prefer_online: false,
      initial_ttl: 8, encryption_enabled: true, auto_key_exchange: true, require_encryption: true,
      store_pending: true, max_pending_per_peer: 64, max_pending_global: 4096,
      pending_ttl_ms: 86_400_000, overflow_policy: 'DropOldest',
    };
    writeFileSync(join(this.dir, 'config.json'), JSON.stringify(config));
    return this.lead
      ? ['--listen', `${LOCAL}:${this.port + 1}`]
      : ['--listen', `${LOCAL}:0`, '--peer', `${LOCAL}:${this.port + 1}`];
  }

  #storeKey() {
    const path = join(this.dir, 'key');
    if (!existsSync(path)) writeFileSync(path, randomBytes(32).toString('hex'), { mode: 0o600 });
    return readFileSync(path, 'ascii').trim();
  }

  async #connect(tcp, token, child) {
    for (let i = 0; i < 160 && this.child === child && !this.stopping; i++) {
      await sleep(250);
      if (!existsSync(token)) continue;
      const socket = new WebSocket(`ws://${LOCAL}:${tcp}/`);
      const up = await new Promise(resolve => {
        socket.addEventListener('open', () => resolve(true), { once: true });
        socket.addEventListener('error', () => resolve(false), { once: true });
      });
      if (!up) continue;
      socket.addEventListener('message', m => this.#frame(JSON.parse(m.data)));
      socket.addEventListener('close', () => this.#dropped(child));
      return socket;
    }
    throw new Error(`the service did not start: see ${join(this.dir, 'service.log')}`);
  }

  #dropped(child) {
    if (this.child !== child || this.stopping) return;
    log('the service went away');
    this.#again();
  }

  /** Starts over, keeping the address and what we last said about ourselves. */
  async #again() {
    if (this.reviving) return;
    this.reviving = true;
    while (!this.stopping) {
      await this.#down();
      await sleep(500 + Math.random() * 1000);
      if (this.stopping) break;
      try {
        await this.open();
        this.look().catch(() => {});
        break;
      } catch (e) {
        log('service', String(e));
        await sleep(3000);
      }
    }
    this.reviving = false;
  }

  async #down() {
    const { child, socket, rope, lead } = this;
    this.child = this.socket = this.rope = this.opening = null;
    for (const p of this.pending.values()) p.reject(new Error('the service stopped'));
    this.pending.clear();
    this.known.clear();
    socket?.close();
    rope?.destroy();
    if (child && child.exitCode === null && child.signalCode === null) {
      const gone = new Promise(done => child.once('exit', done));
      child.stdin.end();
      await Promise.race([gone, sleep(12_000, null, { ref: false })]);
      if (child.exitCode === null && child.signalCode === null) {
        child.kill('SIGKILL');
        await gone;
      }
    }
    // Last, so no one takes the radio before we have let go of it.
    this.lead = null;
    if (lead) {
      const closed = shut(lead);
      for (const s of this.ropes) s.destroy();
      await closed;
    }
  }

  call(method, params = {}) {
    const socket = this.socket;
    if (!socket || socket.readyState !== WebSocket.OPEN) return Promise.reject(new Error('the service is down'));
    const id = this.nextId++;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      socket.send(JSON.stringify({ jsonrpc: '2.0', id, method, params }));
    });
  }

  #frame(m) {
    if (!('id' in m)) return this.#event(m.params);
    const p = this.pending.get(m.id);
    this.pending.delete(m.id);
    if (m.error) p?.reject(new Error(`${m.error.data?.variant ?? m.error.code}: ${m.error.message}`));
    else p?.resolve(m.result);
  }

  // What the mesh tells us --------------------------------------------------------

  #event(e) {
    const h = this.handlers;
    switch (e.type) {
      case 'neighbor_discovered':
        if (!this.known.has(e.peer_id)) log('neighbour', short(e.peer_id), e.transport);
        this.known.add(e.peer_id);
        this.look().catch(() => {});
        break;
      case 'neighbor_lost':
        log('neighbour lost', short(e.peer_id));
        this.known.delete(e.peer_id);
        h?.lost(e.peer_id);
        break;
      case 'peer_rssi':
        h?.signal(e.peer_id, e.rssi);
        break;
      case 'service_discovered':
        if (e.service_id !== SERVICE) break;
        this.#greet(e.provider_peer_id);
        h?.seen(e.provider_peer_id, e.capabilities, e.hop_count);
        break;
      case 'service_request_received':
        if (e.service_id === SERVICE) this.#asked(e);
        break;
      case 'service_response_received': {
        const done = this.waiting.get(e.request_id);
        this.waiting.delete(e.request_id);
        if (e.status === 'not_found') done?.({ ok: false, body: { code: 'gone' } });
        else if (e.status === 'ok' && !e.encrypted) done?.({ ok: false, body: { code: 'unsealed' } });
        else done?.({ ok: e.status === 'ok', body: parse(e.body) });
        break;
      }
      case 'message_received': {
        // The service may tell us twice across a reconnect.
        if (this.heard.has(e.message_id)) break;
        this.heard.add(e.message_id);
        if (this.heard.size > 500) this.heard.delete(this.heard.values().next().value);
        const body = parse(e.content);
        if (!body || e.encrypted === false) break;
        log('got', body.k, 'from', short(e.sender), `hops ${e.hop_count}`);
        h?.message(e.sender, body);
        break;
      }
      case 'secure_session_established':
        log('session', short(e.peer_id));
        break;
      case 'message_failed':
        log('send failed', e.reason);
        break;
    }
  }

  async #asked(e) {
    log('asked', e.method, 'sealed', e.encrypted, 'by', short(e.sender));
    if (!e.encrypted) this.#greet(e.sender);
    try {
      const a = this.handlers
        ? await this.handlers.request(e.sender, e.method, parse(e.body), e.encrypted)
        : { ok: false, body: { code: 'gone' } };
      await this.call('services.respond_to_service_request', {
        request_id: e.request_id, requester: e.sender, service_id: SERVICE,
        status: a.ok ? 'ok' : 'error', body: JSON.stringify(a.body),
      });
    } catch (err) {
      log('answer failed', String(err));
    }
  }

  /**
   * Starts a secure session with someone we have none with. Past the first hop
   * a service request does not start one, so a raid would stay `unsealed` for
   * ever; an ordinary message does. The game ignores a `k` it does not know.
   */
  async #greet(address) {
    const now = Date.now();
    if (now - (this.greeted.get(address) ?? -Infinity) < GREET_GAP) return;
    this.greeted.set(address, now);
    try {
      if ((await this.call('get_establishment_state', { peer_id: address })) === 'SessionConfirmed') return;
      log('greeting', short(address));
      await this.#send(address, { k: 'hi' });
    } catch (e) {
      this.greeted.delete(address);
      log('greeting failed', String(e));
    }
  }

  // The game's door -----------------------------------------------------------------

  async start(handlers) {
    this.handlers = handlers;
    return this.open();
  }

  async stop() {
    this.stopping = true;
    this.handlers = null;
    clearTimeout(this.lookLater);
    this.lookLater = null;
    await this.#down();
  }

  async wipe() {
    await this.stop();
    for (const f of ['key', 'mls', 'mesh']) rmSync(join(this.dir, f), { recursive: true, force: true });
  }

  async publish(caps) {
    this.caps = caps;
    await this.call('services.register_service', { service_id: SERVICE, version: '1', capabilities: caps });
  }

  async look() {
    // Answers to a look can announce neighbours, which asks for another look.
    const early = this.lastLook + LOOK_GAP - Date.now();
    if (early > 0) {
      this.lookLater ??= setTimeout(() => {
        this.lookLater = null;
        this.look().catch(() => {});
      }, early);
      return;
    }
    this.lastLook = Date.now();
    await this.call('services.discover_services', { service_id: SERVICE });
  }

  async request(to, method, body, timeoutMs) {
    this.#mayDie(method);
    const id = await this.call('services.send_service_request', {
      provider: to, service_id: SERVICE, method, body: JSON.stringify(body),
    });
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.waiting.delete(id);
        reject(new NoAnswer(method));
      }, timeoutMs);
      this.waiting.set(id, a => {
        clearTimeout(timer);
        if (a.body?.code === 'unsealed') this.#greet(to);
        resolve(a);
      });
    });
  }

  async send(to, body, fleeting = false) {
    this.#mayDie(body.k);
    // Without a direct link a fleeting message goes as a stored one.
    if (fleeting && (await this.#send(to, body, true).catch(() => null))) return;
    await this.#send(to, body);
  }

  #send(to, body, ephemeral = false) {
    return this.call('send_message_rich', {
      recipient: to, content: JSON.stringify(body), options: { priority: 'High', ephemeral },
    });
  }

  #mayDie(kind) {
    if (this.dieAt !== kind) return;
    log('killed before', kind);
    process.kill(process.pid, 'SIGKILL');
  }

  async sign(text) {
    return { key: this.key, sig: await this.call('sign_data', { data: b64(text) }) };
  }

  async verify(address, text, key, sig) {
    try {
      if ((await this.call('derive_user_id_from_public_key', { public_key: key })) !== address) return false;
      return await this.call('verify_signature', { public_key: key, data: b64(text), signature: sig });
    } catch {
      return false;
    }
  }
}
