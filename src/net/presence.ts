import type { Caps } from './mesh';

/**
 * Who is around. Each phone tells its direct neighbours about itself, and about
 * the trainers it hears from others, in small messages that are never stored
 * and never resent: the next one replaces a lost one.
 *
 * It does not use the SDK's service discovery on a timer. A discovery query is
 * a stored, acknowledged message to every peer met in the last half hour, so
 * asking every few seconds buries a Bluetooth link under retries to trainers
 * who left, and a creature being handed over waits minutes behind them.
 */

const BEAT = 10_000;
const RETRY = 2_000;
const MAX_HOPS = 3;
const MAX_OTHERS = 6;
/** Someone heard directly within this is listed as heard. */
const HEARD = 22_000;
/** A neighbour that has not listed us for this long cannot hear us. */
const DEAF = 25_000;
const RELINK_GAP = 45_000;
/** An entry this old is not passed on, so a trainer who left fades out. */
const STALE = 35_000;

interface Link {
  toldAt: number;
  /** What was last told, to send again at once when it changes. */
  told: string;
  triedAt: number;
  /** When they last said they hear us, or when the link came up. */
  heardUsAt: number;
  /** Times we spoke since. */
  spoke: number;
}

interface Heard {
  caps: Caps;
  hops: number;
  at: number;
}

/** `[address, caps, hops from the sender, age in seconds]` */
type Other = [string, Caps, number, number];

/** Enough of an address to tell neighbours apart. */
const tag = (address: string) => address.slice(-8);

const isCaps = (c: unknown): c is Caps =>
  !!c && typeof c === 'object' && Object.values(c).every(v => typeof v === 'string' && v.length < 600);

export class Presence {
  private links = new Map<string, Link>();
  private heard = new Map<string, Heard>();
  private caps: Caps | null = null;
  private mark = '';
  private relinkedAt = -Infinity;

  constructor(
    private send: (to: string, body: unknown) => Promise<void>,
    private seen: (address: string, caps: Caps, hops: number) => void,
    private clock: () => number,
    /**
     * We hear a neighbour who cannot hear us. A link can die in one direction
     * when the app at the other end restarts, and nothing below notices: every
     * send still reports success.
     */
    private oneWay: () => void = () => {},
  ) {}

  linked(address: string) {
    if (!this.links.has(address)) {
      this.links.set(address, { toldAt: 0, told: '', triedAt: 0, heardUsAt: this.clock(), spoke: 0 });
    }
    this.pulse();
  }

  lost(address: string) {
    this.links.delete(address);
    this.heard.delete(address);
  }

  /** `mark` changes when neighbours should hear of it at once. */
  tell(caps: Caps, mark: string) {
    this.caps = caps;
    this.mark = mark;
    this.pulse();
  }

  /** Stops speaking until the next `tell`. The links stay. */
  hush() {
    this.caps = null;
    for (const link of this.links.values()) link.told = '';
  }

  /** Call about once a second. */
  pulse() {
    const now = this.clock();
    for (const [who, h] of this.heard) if (now - h.at > STALE) this.heard.delete(who);
    if (!this.caps) return;
    const y = [...this.heard].filter(([, h]) => h.hops === 0 && now - h.at < HEARD).map(([who]) => tag(who));
    for (const [to, link] of this.links) {
      const due = link.told !== this.mark || now - link.toldAt >= BEAT;
      if (!due || now - link.triedAt < RETRY) continue;
      link.triedAt = now;
      const { mark } = this;
      this.send(to, { k: 'here', c: this.caps, y, o: this.others(to, now) }).then(
        () => {
          link.told = mark;
          link.toldAt = now;
          link.spoke++;
        },
        // No secure session with them yet, or the link just went.
        () => {},
      );
    }
  }

  private others(to: string, now: number): Other[] {
    return [...this.heard]
      .filter(([who, h]) => who !== to && h.hops < MAX_HOPS)
      .sort((a, b) => a[1].hops - b[1].hops || b[1].at - a[1].at)
      .slice(0, MAX_OTHERS)
      .map(([who, h]) => [who, h.caps, h.hops, Math.round((now - h.at) / 1000)]);
  }

  hear(from: string, me: string, body: any) {
    const now = this.clock();
    if (!isCaps(body?.c)) return;
    this.heard.set(from, { caps: body.c, hops: 0, at: now });
    this.seen(from, body.c, 0);
    this.checkHeard(from, me, body.y, now);
    if (!Array.isArray(body.o)) return;
    for (const [who, caps, hops, age] of (body.o as Other[]).slice(0, MAX_OTHERS)) {
      if (typeof who !== 'string' || who === me || this.links.has(who) || !isCaps(caps)) continue;
      const at = now - Math.max(0, Number(age) || 0) * 1000;
      const h = Math.max(1, (Number(hops) || 0) + 1);
      const old = this.heard.get(who);
      if (now - at > STALE || (old && (old.hops < h || old.at >= at))) continue;
      this.heard.set(who, { caps, hops: h, at });
      this.seen(who, caps, h);
    }
  }

  private checkHeard(from: string, me: string, y: unknown, now: number) {
    const link = this.links.get(from);
    if (!link || !Array.isArray(y)) return;
    if (y.includes(tag(me))) {
      link.heardUsAt = now;
      link.spoke = 0;
    } else if (link.spoke >= 2 && now - link.heardUsAt > DEAF && now - this.relinkedAt > RELINK_GAP) {
      this.relinkedAt = now;
      this.oneWay();
    }
  }

  /**
   * Call on anything that arrives. A phone in a pocket pauses its timers, and
   * only an incoming message wakes it for a moment: that is when it can say it
   * is still here, and stay in the forest of whoever is looking.
   */
  woken() {
    this.pulse();
  }
}
