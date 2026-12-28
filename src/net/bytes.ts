const ABC = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';

export const toBase64 = (b: ArrayLike<number>): string => {
  let s = '';
  for (let i = 0; i < b.length; i += 3) {
    const n = (b[i] << 16) | ((b[i + 1] ?? 0) << 8) | (b[i + 2] ?? 0);
    s += ABC[n >> 18] + ABC[(n >> 12) & 63];
    s += i + 1 < b.length ? ABC[(n >> 6) & 63] : '=';
    s += i + 2 < b.length ? ABC[n & 63] : '=';
  }
  return s;
};

export const fromBase64 = (s: string): number[] => {
  const out: number[] = [];
  const t = s.replace(/=+$/, '');
  let n = 0;
  let bits = 0;
  for (const ch of t) {
    const v = ABC.indexOf(ch);
    if (v < 0) throw new Error('bad base64');
    n = ((n << 6) | v) & 0xffffff;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      out.push((n >> bits) & 255);
    }
  }
  return out;
};

/** Link texts are plain ASCII. */
export const ascii = (s: string): number[] => Array.from(s, ch => ch.charCodeAt(0) & 127);
