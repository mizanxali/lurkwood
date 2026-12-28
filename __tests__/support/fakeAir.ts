import { NoAnswer, type Answer, type Caps, type Mesh, type MeshHandlers } from '../../src/net/mesh';
import type { Vault } from '../../src/state/store';

/** The air between fake phones. Messages can be dropped, held or slowed. */
export class Air {
  phones = new Map<string, FakeMesh>();
  /** Return true to lose this packet. */
  drop: (from: string, to: string, what: string) => boolean = () => false;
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
  caps: Caps | null = null;
  sealed = true;

  constructor(private air: Air, readonly address: string) {}

  async start(h: MeshHandlers) {
    this.handlers = h;
    this.air.phones.set(this.address, this);
    return this.address;
  }
  async stop() {
    this.handlers = null;
  }
  async wipe() {
    this.handlers = null;
  }
  async publish(caps: Caps) {
    this.caps = caps;
  }
  async look() {
    for (const p of this.air.phones.values()) {
      if (p !== this && p.handlers && p.caps) this.handlers?.seen(p.address, p.caps, 0);
    }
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
  async send(to: string, body: any) {
    if (this.air.drop(this.address, to, body.k)) return;
    this.air.deliver(this.address, to, body);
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
