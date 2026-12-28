import { NoAnswer, type Answer, type Mesh, type MeshHandlers, type Urgency } from '../../src/net/mesh';
import type { Vault } from '../../src/state/store';

/** The air between fake phones. Messages can be dropped, held or slowed. */
export class Air {
  phones = new Map<string, FakeMesh>();
  /** Return true to lose this packet. */
  drop: (from: string, to: string, what: string) => boolean = () => false;
  /** Who hears whom directly. Everyone, unless a test says otherwise. */
  near: (a: string, b: string) => boolean = () => true;
  /** Messages for phones that are off wait here, as the SDK's outbox does. */
  mail: { from: string; to: string; body: unknown }[] = [];

  flush() {
    const mail = this.mail;
    this.mail = [];
    for (const m of mail) this.deliver(m.from, m.to, m.body);
  }

  deliver(from: string, to: string, body: unknown) {
    const p = this.phones.get(to);
    if (!p?.handlers) this.mail.push({ from, to, body });
    else setTimeout(() => p.handlers?.message(from, JSON.parse(JSON.stringify(body))), 0);
  }
}

export class FakeMesh implements Mesh {
  handlers: MeshHandlers | null = null;
  sealed = true;

  constructor(private air: Air, readonly address: string) {}

  async start(h: MeshHandlers) {
    this.handlers = h;
    this.air.phones.set(this.address, this);
    // Links come up a moment after the radio does.
    setTimeout(() => {
      for (const p of this.air.phones.values()) {
        if (p === this || !p.handlers || !this.handlers || !this.air.near(p.address, this.address)) continue;
        p.handlers.linked(this.address);
        this.handlers.linked(p.address);
      }
    }, 0);
    return this.address;
  }
  async stop() {
    this.handlers = null;
  }
  async request(to: string, method: string, body: unknown, timeoutMs: number): Promise<Answer> {
    const p = this.air.phones.get(to);
    if (!p?.handlers || this.air.drop(this.address, to, method)) throw new NoAnswer(method);
    const a = await Promise.race([
      p.handlers.request(this.address, method, JSON.parse(JSON.stringify(body)), this.sealed),
      new Promise<never>((_, no) => setTimeout(() => no(new NoAnswer(method)), timeoutMs)),
    ]);
    if (this.air.drop(to, this.address, `${method}:answer`)) throw new NoAnswer(method);
    return JSON.parse(JSON.stringify(a));
  }
  async send(to: string, body: any, how: Urgency = 'stored') {
    if (how === 'now' && (!this.air.phones.get(to)?.handlers || !this.air.near(this.address, to))) throw new Error('no link');
    if (this.air.drop(this.address, to, body.k)) return;
    this.air.deliver(this.address, to, body);
  }
  relinks = 0;
  async relink() {
    this.relinks++;
  }
  async sign(text: string) {
    return { key: `key:${this.address}`, sig: `${this.address}|${text}` };
  }
  async verify(address: string, text: string, key: string, sig: string) {
    return key === `key:${address}` && sig === `${address}|${text}`;
  }
}

export class MemoryVault implements Vault {
  data: string | null = null;
  /** Return true to lose power before this write lands. */
  dies: (s: string) => boolean = () => false;
  async read() {
    return this.data;
  }
  async write(s: string) {
    if (this.dies(s)) return new Promise<void>(() => {});
    this.data = s;
  }
  async clear() {
    this.data = null;
  }
}
