import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { fill } from "./kit";

/** The painted forest, the bits that float in it, and the bits that fly off things. */

const scene = (name: string) => staticFile(`scenes/${name}.webp`);

/** One layer, repeated sideways as often as the pan needs. */
const Layer = ({ name, w, h, top, x }: { name: string; w: number; h: number; top: number; x: number }) => {
  const tile = h * 0.8;
  const first = Math.floor(x / tile);
  const n = Math.ceil(w / tile) + 1;
  return (
    <>
      {Array.from({ length: n }, (_, i) => (
        <Img key={i} src={scene(name)} style={{ position: "absolute", left: (first + i) * tile - x, top, width: tile + 1, height: h, maxWidth: "none" }} />
      ))}
    </>
  );
};

/**
 * The forest at any size. `h` is the height of the painting, `top` where it
 * starts, so a wide frame can show just its middle. Creatures go between layers.
 */
export const Forest = ({ s, w, view, h = view, top = 0, pan, far, mid, near, leaves = 9, flies = 18, frame = 1 }: {
  s: number; w: number; view: number; h?: number; top?: number; pan: number;
  far?: ReactNode; mid?: ReactNode; near?: ReactNode; leaves?: number; flies?: number;
  /** Size of the dark leaves at the edges, 0 for none. */
  frame?: number;
}) => {
  const f = h * 0.8 * frame;
  const sway = Math.sin(s * 0.5) * w * 0.006;
  return (
    <div style={{ ...fill, overflow: "hidden", backgroundColor: "#17342a" }}>
      <Layer name="forest-sky" w={w} h={h} top={top} x={pan * 0.12} />
      <Layer name="forest-far" w={w} h={h} top={top} x={pan * 0.4} />
      {far}
      <Layer name="forest-mid" w={w} h={h} top={top} x={pan} />
      {mid}
      {near}
      <Fireflies s={s} w={w} h={view} n={flies} />
      <Leaves s={s} w={w} h={view} n={leaves} />
      {frame > 0 && (
        <>
          <div style={{ position: "absolute", left: -8 + sway, top: 0, width: f / 2, height: view, overflow: "hidden" }}>
            <Img src={scene("forest-near")} style={{ position: "absolute", left: 0, top: (view - h * frame) / 2, width: f, height: h * frame, maxWidth: "none" }} />
          </div>
          <div style={{ position: "absolute", right: -8 - sway, top: 0, width: f / 2, height: view, overflow: "hidden" }}>
            <Img src={scene("forest-near")} style={{ position: "absolute", right: 0, top: (view - h * frame) / 2, width: f, height: h * frame, maxWidth: "none" }} />
          </div>
        </>
      )}
    </div>
  );
};

/** The same forest filling a 1920 x 1080 frame. `night` 0 to 1. */
export const Glade = ({ s, pan, night = 0, children }: { s: number; pan: number; night?: number; children?: ReactNode }) => (
  <AbsoluteFill>
    <Forest s={s} w={1920} view={1080} h={1640} top={-250} pan={pan} near={children} leaves={16} flies={34} frame={0.78} />
    {night > 0 && <div style={{ ...fill, backgroundColor: "#0b1838", mixBlendMode: "multiply", opacity: night }} />}
    <div style={{ ...fill, background: "radial-gradient(ellipse at 50% 46%, #0000 52%, #04100c 118%)", opacity: 0.75 }} />
  </AbsoluteFill>
);

export const Fireflies = ({ s, w, h, n = 18, top = 0.2 }: { s: number; w: number; h: number; n?: number; top?: number }) => {
  const u = Math.max(1, h / 844);
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const p = i * 1.618;
        const x = ((p * 0.37) % 1) * w + Math.sin(s * (0.3 + (i % 5) * 0.06) + p) * 34 * u;
        const y = h * top + ((p * 0.71) % 1) * h * (0.92 - top) + Math.cos(s * (0.4 + (i % 3) * 0.1) + p * 2) * 24 * u;
        const r = (5 + (i % 4) * 1.6) * u * (0.8 + 0.2 * Math.sin(s * 2 + p));
        const a = Math.max(0, Math.sin(s * (0.7 + (i % 4) * 0.2) + i * 2.4));
        return <div key={i} style={{ position: "absolute", left: x - r, top: y - r, width: r * 2, height: r * 2, opacity: a * 0.95, background: "radial-gradient(closest-side, #ffe680, #ffe68073 45%, #ffe68000)" }} />;
      })}
    </>
  );
};

const LEAF = ["#c9e265", "#e8a33a", "#8fc552", "#d8742c"];

export const Leaves = ({ s, w, h, n = 9 }: { s: number; w: number; h: number; n?: number }) => {
  const u = Math.max(1, h / 844) * (w > 1000 ? 1.5 : 1);
  return (
    <svg width={w} height={h} style={{ position: "absolute", left: 0, top: 0 }}>
      {Array.from({ length: n }, (_, i) => {
        const p = i * 2.17;
        const y = ((s * (26 + (i % 4) * 9) * u + p * 190) % (h + 80)) - 40;
        const x = ((((p * 0.53) % 1) * w + s * 9 * u + Math.sin(s * 0.9 + p) * 42 * u) % (w + 60)) - 20;
        const a = Math.sin(s * 1.1 + p) * 1.3 + p;
        return <Bit key={i} cell={2} x={x} y={y} k={(0.2 + (i % 3) * 0.06) * u} turn={a} color={LEAF[i % 4]} />;
      })}
    </svg>
  );
};

/** The app's particle shapes: 0 dot, 1 spark, 2 leaf, 3 drop, 4 stone, 5 star, 6 feather. */
const SHAPES = [
  "",
  "M4 -30 L-14 4 L-2 4 L-6 30 L16 -6 L3 -6 Z",
  "M-24 16 C-24 -14 0 -26 26 -20 C24 8 4 24 -24 16 Z",
  "M0 -26 C10 -8 18 2 18 10 A18 18 0 0 1 -18 10 C-18 2 -10 -8 0 -26 Z",
  "M-22 8 L-14 -16 L8 -22 L24 -4 L16 18 L-10 22 Z",
  "M0 -28 L7 -7 L28 0 L7 7 L0 28 L-7 7 L-28 0 L-7 -7 Z",
  "M-26 6 C-10 -16 14 -18 28 -8 C10 -8 4 0 -4 8 C-12 14 -20 12 -26 6 Z",
];

export const Bit = ({ cell, x, y, k, turn, color, alpha = 1 }: { cell: number; x: number; y: number; k: number; turn: number; color: string; alpha?: number }) => {
  const at = `translate(${x} ${y}) rotate(${(turn * 180) / Math.PI}) scale(${k})`;
  // A soft dot, as in the app: rings that build up towards a hot middle.
  if (cell === 0) {
    return (
      <g transform={at} opacity={alpha} fill={color}>
        {[36, 31, 26, 21, 16].map((r) => <circle key={r} r={r} opacity={0.3} />)}
        <circle r={11} fill="#fff3c4" opacity={0.55} />
        <circle r={6} fill="#ffffff" opacity={0.6} />
      </g>
    );
  }
  return <path d={SHAPES[cell]} transform={at} fill={color} opacity={alpha} />;
};

export interface BurstSpec {
  /** Seconds. */
  at: number;
  x: number;
  y: number;
  cell: number;
  power: number;
  /** Negative floats up. */
  fall?: number;
  colors: [string, string];
  n?: number;
  life?: number;
}

const noise = (n: number) => Math.abs(Math.sin(n * 12.9898 + 4.1) * 43758.5453) % 1;

/** Puffs of bits. Each flight is worked out from its age. */
export const Bursts = ({ s, list, unit = 1, style }: { s: number; list: BurstSpec[]; /** Size of a bit. */ unit?: number; style?: CSSProperties }) => (
  <svg style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "visible", ...style }}>
    {list.flatMap((b, j) => {
      const age = (s - b.at) / (b.life ?? 0.9);
      if (age < 0 || age > 1) return [];
      const ease = 1 - (1 - age) ** 2;
      return Array.from({ length: b.n ?? 26 }, (_, i) => {
        const p = i * 2.399963;
        const speed = b.power * (0.25 + noise(i + j * 31) * 1.15);
        return (
          <Bit
            key={`${j}-${i}`} cell={b.cell} x={b.x + Math.cos(p) * speed * ease} y={b.y + Math.sin(p) * speed * ease * 0.8 + (b.fall ?? 0) * age * age}
            k={(0.22 + ((i * 0.37) % 1) * 0.36) * (1 - age * age) * unit} turn={p + age * (i % 2 ? 5 : -5)} color={b.colors[i % 3 === 0 ? 1 : 0]} alpha={1 - age * age}
          />
        );
      });
    })}
  </svg>
);

/** Sunbeams turning behind something wonderful. */
export const Rays = ({ s, size, p = 1 }: { s: number; size: number; p?: number }) => (
  <svg width={size} height={size} viewBox="-100 -100 200 200" style={{ position: "absolute", left: -size / 2, top: -size / 2, transform: `rotate(${s * 14}deg) scale(${p})`, opacity: Math.min(1, p) }}>
    <defs>
      <radialGradient id="beam" gradientUnits="userSpaceOnUse" cx="0" cy="0" r="98">
        <stop offset="0" stopColor="#ffdc78" stopOpacity="0.9" />
        <stop offset="0.5" stopColor="#ffc454" stopOpacity="0.38" />
        <stop offset="1" stopColor="#ffb43c" stopOpacity="0" />
      </radialGradient>
    </defs>
    {Array.from({ length: 12 }, (_, i) => {
      const a = (i / 12) * Math.PI * 2;
      const pt = (t: number) => `${Math.cos(t) * 110} ${Math.sin(t) * 110}`;
      return <path key={i} d={`M0 0 L${pt(a)} L${pt(a + 0.26)} Z`} fill="url(#beam)" />;
    })}
  </svg>
);
