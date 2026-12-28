/**
 * Seeded random numbers made only of 32-bit integer steps, so two phones with
 * different JavaScript engines draw the same sequence. The replay check on the
 * victim's phone depends on it: never use Math.random in a battle.
 */
export class Rng {
  private a: number;

  constructor(seed: string) {
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) {
      h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
    }
    this.a = h | 0;
  }

  /** Integer in [0, n). */
  int(n: number): number {
    this.a = (this.a + 0x6d2b79f5) | 0;
    let t = Math.imul(this.a ^ (this.a >>> 15), 1 | this.a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  }

  /** Integer in [lo, hi]. */
  range(lo: number, hi: number): number {
    return lo + this.int(hi - lo + 1);
  }

  /** True `permille` times in a thousand. */
  chance(permille: number): boolean {
    return this.int(1000) < permille;
  }

  pick<T>(items: readonly T[]): T {
    return items[this.int(items.length)];
  }

  hex(chars: number): string {
    let s = '';
    for (let i = 0; i < chars; i++) s += this.int(16).toString(16);
    return s;
  }
}

/** A seed no one can guess in advance. Not for keys. */
export const freshSeed = (): string => {
  let s = '';
  for (let i = 0; i < 24; i++) s += Math.floor(Math.random() * 16).toString(16);
  return s;
};
