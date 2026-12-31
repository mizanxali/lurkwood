import { Audio } from "@remotion/media";
import type { CSSProperties, ReactNode } from "react";
import { AbsoluteFill, Sequence, staticFile, useVideoConfig } from "remotion";
import { formOf } from "../../src/core/creature";
import type { MusicName, SfxName } from "../../src/sound/names";
import { snareTimes, type Act, type Who } from "./fight";
import { Board, Chunky, fill, hop, idle, Sprite, Txt, V, type Pet } from "./kit";
import { C } from "./theme";
import { clamp, easeIn, inOut, k, keys, outExpo, quake, spring, useS } from "./time";
import { Glade } from "./world";
import { interpolate } from "remotion";

/** Everything between the app's screens and the frame: phone, camera, signs, sound. */

// ---------------------------------------------------------------- sound

/** Everything is mixed this much quieter, so loud moments do not clip. master.sh brings it back up. */
export const HEADROOM = 0.66;

/** One of the game's own sounds, `at` seconds into the beat. */
export const Snd = ({ at, name, vol = 0.6 }: { at: number; name: SfxName | MusicName | "arrive"; vol?: number }) => {
  const { fps } = useVideoConfig();
  return (
    <Sequence name={name} from={Math.round(at * fps)} durationInFrames={4 * fps} layout="none">
      <Audio src={staticFile(`sounds/${name}.m4a`)} volume={vol * HEADROOM} />
    </Sequence>
  );
};

export const Voice = ({ at, c, vol = 0.7 }: { at: number; c: Pet; vol?: number }) => {
  const { fps } = useVideoConfig();
  return (
    <Sequence name={`${c.species} says`} from={Math.round(at * fps)} durationInFrames={2 * fps} layout="none">
      <Audio src={staticFile(`sounds/voice_${c.species}_${formOf(c.level) + 1}.m4a`)} volume={vol * HEADROOM} />
    </Sequence>
  );
};

/** The app's own sound for everything that happens in a fight (src/sound/sfxFor.ts). */
export const FightSounds = ({ acts, from = -Infinity, to = Infinity, vol = 0.6 }: { acts: Act[]; from?: number; to?: number; vol?: number }) => {
  const out: [number, SfxName, number][] = acts.flatMap((a): [number, SfxName, number][] => {
    switch (a.t) {
      case "cast": return [[a.at, "cast", 0.8]];
      case "hurt": return [[a.at, a.el ? `hit_${a.el}` : "hit", 1], ...(a.crit ? [[a.at, "crit", 1] as [number, SfxName, number]] : [])];
      case "burn":
      case "burning": return [[a.at, "burn", 0.7]];
      case "stage": return a.text ? [[a.at, a.up ? "stat_up" : "stat_down", 0.8]] : [];
      case "snare": {
        const { shakes, end } = snareTimes(a);
        return [[a.at, "snare_throw", 1], ...shakes.map((t): [number, SfxName, number] => [t, "snare_shake", 1]), [end, "snare_catch", 1.2]];
      }
      default: return [];
    }
  });
  return <>{out.filter(([at]) => at >= from && at < to).map(([at, name, v]) => <Snd key={`${name}${at}`} at={at} name={name} vol={v * vol} />)}</>;
};

// ---------------------------------------------------------------- phone

export type Place = [x: number, y: number, scale: number];
export const CENTRE: Place = [0, 0, 1];
export const LEFT: Place = [-430, 0, 0.95];
export const RIGHT: Place = [430, 0, 0.95];
export const mix = (a: Place, b: Place, t: number): Place => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

const Status = ({ dark }: { dark?: boolean }) => (
  <div style={{ position: "absolute", left: 0, right: 0, top: 0, height: 50, zIndex: 95, color: "#fff", fontFamily: "-apple-system, 'SF Pro Text', system-ui", fontWeight: 650, fontSize: 17, textShadow: "0 1px 3px #0009", opacity: dark ? 0.7 : 1 }}>
    <span style={{ position: "absolute", left: 40, top: 16 }}>9:41</span>
    <svg width="68" height="20" viewBox="0 0 68 20" style={{ position: "absolute", right: 26, top: 17, filter: "drop-shadow(0 1px 1px #0008)" }}>
      {/* Airplane mode on, Bluetooth on: that is the whole network. */}
      <path d="M10 1.5c.8 0 1.3.9 1.3 2V7l6.7 4.3v1.8l-6.7-2V15l2 1.6V18L10 17l-3.300 1v-1.400l2-1.600v-3.900l-6.700 2v-1.800L8.700 7V3.500c0-1.100.500-2 1.300-2Z" fill="#fff" />
      <path d="M24 6l7 7.500-3.600 3.500V3l3.600 3.500L24 14" fill="none" stroke="#7cc4ff" strokeWidth="1.900" strokeLinejoin="round" strokeLinecap="round" />
      <rect x="38.500" y="4.500" width="24" height="11.500" rx="3.500" fill="none" stroke="#fff" opacity="0.6" />
      <rect x="40.500" y="6.500" width="18" height="7.500" rx="2" fill="#fff" />
      <path d="M64.500 8.500v3.500c1-.300 1.500-1 1.500-1.750s-.500-1.450-1.500-1.750Z" fill="#fff" opacity="0.6" />
    </svg>
  </div>
);

/** A phone standing in the grass. */
export const Phone = ({ at: [x, y, scale], turn = 0, dark, glow = 0, children }: { at: Place; turn?: number; dark?: boolean; /** Light spilling out, 0 to 1. */ glow?: number; children: ReactNode }) => (
  <div style={{ position: "absolute", left: 960 + x, top: 540 + y, width: 0, height: 0, transform: `scale(${scale}) rotate(${turn}deg)` }}>
    <div style={{ position: "absolute", left: -250, top: 398, width: 500, height: 70, borderRadius: "50%", background: "radial-gradient(closest-side, #04120ccc, #04120c00)" }} />
    <div
      style={{
        position: "absolute", left: -207, top: -434, width: 414, height: 868, borderRadius: 62, boxSizing: "border-box", background: "linear-gradient(135deg, #4b4038, #17110d 30%, #0d0907 70%, #3a3029)",
        boxShadow: `0 24px 60px #000a, inset 0 0 0 2px #6d5b4c, 0 0 ${120 * glow}px ${30 * glow}px rgba(255,211,107,${0.6 * glow})`,
      }}
    >
      <div style={{ position: "absolute", left: 12, top: 12, width: 390, height: 844, borderRadius: 50, overflow: "hidden", backgroundColor: "#0f1f1a", isolation: "isolate" }}>
        {children}
        <Status dark={dark} />
        <div style={{ position: "absolute", left: 134, top: 11, width: 122, height: 35, borderRadius: 18, backgroundColor: "#000", zIndex: 99 }} />
        <div style={{ position: "absolute", left: 127, bottom: 8, width: 136, height: 5, borderRadius: 3, backgroundColor: "#fffc", zIndex: 99 }} />
      </div>
    </div>
  </div>
);

/** A soft fingertip, in screen points. Glides between points and lands on its taps. */
export const Touch = ({ s, path, taps, drag }: { s: number; path: [number, number, number][]; taps: number[]; drag?: [number, number] }) => {
  const [a, z] = [path[0][0], path[path.length - 1][0]];
  if (s < a - 0.2 || s > z + 0.35) return null;
  const at = path.map((p) => p[0]);
  const x = path.length > 1 ? keys(s, at, path.map((p) => p[1])) : path[0][1];
  const y = path.length > 1 ? keys(s, at, path.map((p) => p[2])) : path[0][2];
  const press = Math.max(drag && s > drag[0] && s < drag[1] ? 1 : 0, ...taps.map((t) => interpolate(s, [t - 0.12, t, t + 0.18], [0, 1, 0], clamp)));
  const show = interpolate(s, [a - 0.2, a, z + 0.1, z + 0.35], [0, 1, 1, 0], clamp);
  return (
    <div style={{ position: "absolute", left: x, top: y, zIndex: 98, opacity: show }}>
      {taps.map((t) => {
        const r = interpolate(s, [t, t + 0.4], [0, 1], clamp);
        return r > 0 && r < 1 ? <div key={t} style={{ position: "absolute", left: -46, top: -46, width: 92, height: 92, borderRadius: 46, border: "4px solid #fff6dc", boxSizing: "border-box", transform: `scale(${0.4 + r})`, opacity: 1 - r }} /> : null;
      })}
      <div style={{ position: "absolute", left: -23, top: -23, width: 46, height: 46, borderRadius: 23, transform: `scale(${1 - press * 0.25})`, background: "radial-gradient(circle, #fffdf4f2 0 45%, #fff6dc99 70%, #fff6dc40)", boxShadow: "0 3px 12px #0008, 0 0 0 2px #2a171066" }} />
    </div>
  );
};

// ---------------------------------------------------------------- camera

/** At `sec`, zoom `z` on frame point (x, y), measured from the centre. */
export type Shot = [sec: number, z: number, x: number, y: number];
export const wideShot = (sec: number): Shot => [sec, 1, 0, 0];
/** A shot of screen point (sx, sy) on a phone. */
export const on = (sec: number, z: number, [px, py, ps]: Place, sx: number, sy: number): Shot => [sec, z, px + (sx - 195) * ps, py + (sy - 422) * ps];

/** The forest behind moves half as much as the phone in front, so the set has depth. */
export const Set = ({ shots, pan, night, back, shake = [], children }: {
  shots: Shot[]; pan: number; night?: number; back?: ReactNode; shake?: [at: number, amp: number][]; children: ReactNode;
}) => {
  const s = useS();
  const v = (i: number) => (shots.length > 1 ? keys(s, shots.map((q) => q[0]), shots.map((q) => q[i])) : shots[0][i]);
  const [z, x, y] = [v(1), v(2), v(3)];
  const [jx, jy] = shake.reduce(([a, b], [at, amp]) => { const q = quake(s, at, amp); return [a + q[0], b + q[1]]; }, [0, 0]);
  const drift = [6 * Math.sin(s * 0.42), 4 * Math.cos(s * 0.34)];
  const move = (depth: number): CSSProperties => {
    // Off-centre shots need a little more forest, or its edge would show.
    const reach = depth < 1 ? Math.max(Math.abs(x) / 960, Math.abs(y) / 540) * depth : 0;
    const zz = Math.max(1 + (z - 1) * depth, 1.02 / Math.max(0.5, 1 - reach) * (depth < 1 ? 1 : 0));
    return { transform: `translate(${-zz * x * depth + jx + drift[0] * depth}px, ${-zz * y * depth + jy + drift[1] * depth}px) scale(${zz})` };
  };
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ ...move(0.45), scale: "1.02" }}><Glade s={s + 40} pan={pan} night={night}>{back}</Glade></AbsoluteFill>
      <AbsoluteFill style={move(1)}>{children}</AbsoluteFill>
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- signs

/** How long a feature's sign hangs before its phone goes back to work. */
export const LEAD = 4.3;

/** A wooden sign let down on two ropes: a title, and a parchment under it. */
export const HangingSign = ({ x, title, body, from = 0.3, to = LEAD - 0.75, y = 150, width = 780 }: { x: number; title: string; body?: string; from?: number; to?: number; y?: number; width?: number }) => {
  const s = useS();
  if (s < from || s > to + 0.6) return null;
  const t = s - from;
  const drop = Math.exp(-6.5 * t) * Math.cos(12 * t);
  const up = k(s, to, to + 0.55, easeIn);
  const swing = 5.5 * Math.exp(-1.5 * t) * Math.cos(5.2 * t) + 0.5 * Math.sin(s * 1.3);
  const rope = (left: number) => (
    <div style={{ position: "absolute", left, top: -900, width: 13, height: 915, borderRadius: 6, border: `3px solid ${C.ink}`, boxSizing: "border-box", backgroundImage: "repeating-linear-gradient(155deg, #d9b071 0 9px, #a5763d 9px 18px)" }} />
  );
  return (
    <div style={{ position: "absolute", left: x - width / 2, width, top: y - drop * 760 - up * 900, transformOrigin: "50% -700px", transform: `rotate(${swing}deg)` }}>
      {rope(110)}
      {rope(width - 123)}
      <Board radius={34} edge={6} nails inner={{ alignItems: "center", padding: "22px 40px 30px" }}>
        <Chunky size={title.length > 21 ? 60 : title.length > 19 ? 66 : 78}>{title}</Chunky>
      </Board>
      {body && (
        <>
          {[150, width - 163].map((l) => <div key={l} style={{ position: "absolute", left: l, top: 130, width: 13, height: 60, border: `3px solid ${C.ink}`, boxSizing: "border-box", backgroundColor: "#a5763d", zIndex: -1 }} />)}
          <Board look="parchment" radius={24} edge={5} style={{ margin: "26px 34px 0", transform: `rotate(${swing * -0.25}deg)` }} inner={{ padding: "24px 34px 28px" }}>
            <Txt kind="bold" size={35} center color="#43270f" style={{ textWrap: "balance" }}>{body}</Txt>
          </Board>
        </>
      )}
    </div>
  );
};

/** Two who watch over the phone's shoulders while something happens on it. */
export const Audience = ({ left, right, from, to, hops = [] }: { left?: Pet; right?: Pet; from: number; to?: number; hops?: number[] }) => (
  <>
    {left && <Critter c={left} x={600} y={900} size={330} from={from} to={to} side={-1} hops={hops} seed={1} />}
    {right && <Critter c={right} x={1320} y={900} size={330} flip from={from + 0.15} to={to} side={1} hops={hops.map((h) => h + 0.09)} seed={2} />}
  </>
);

/** Somebody hanging about by the phone: comes bouncing in, does its hops, bounces off. */
export const Critter = ({ c, x, y = 985, size = 330, flip, from = 0.2, to = 999, side, hops = [], seed = 0 }: {
  c: Pet; x: number; y?: number; size?: number; flip?: boolean; from?: number; to?: number; /** Which way it comes from and leaves. */ side: 1 | -1; hops?: number[]; seed?: number;
}) => {
  const s = useS();
  if (s < from || s > to + 0.7) return null;
  const into = k(s, from, from + 0.75, outExpo);
  const away = k(s, to, to + 0.65, easeIn);
  const steps = (p: number) => (p > 0 && p < 1 ? -Math.abs(Math.sin(p * Math.PI * 3)) * size * 0.16 * (1 - p * 0.5) : 0);
  const h = hop(s, size, ...hops);
  const turned = away > 0 ? side < 0 : flip;
  return <Sprite c={c} x={x + side * (1 - into) * 900 + side * away * 1100} y={y} size={size} flip={turned} pose={{ ...h, y: (h.y ?? 0) + steps(into) + steps(away), frame: idle(s, seed) }} />;
};

// ---------------------------------------------------------------- lettering that lands

/** One phrase, slammed in chunky letters and swept away. */
export const Slam = ({ at, to = 999, size = 130, color, children, style }: { at: number; to?: number; size?: number; color?: string; children: ReactNode; style?: CSSProperties }) => {
  const s = useS();
  if (s < at || s > to + 0.3) return null;
  const p = spring(s, at, 20, 13);
  const gone = k(s, to, to + 0.28, easeIn);
  return <Chunky size={size} color={color} style={{ transform: `translateY(${(1 - p) * 60 - gone * 70}px) scale(${0.72 + 0.28 * p})`, opacity: Math.min(1, (s - at) * 9) * (1 - gone), ...style }}>{children}</Chunky>;
};

/** Rushes into the screen of a phone until the picture fills the frame. */
export const Dive = ({ at, len = 0.5, children }: { at: number; len?: number; children: ReactNode }) => {
  const s = useS();
  const p = k(s, at, at + len, easeIn);
  return <AbsoluteFill style={{ transform: `scale(${1 + p * 3.2})`, filter: p > 0 ? `brightness(${1 + p})` : undefined }}>{children}</AbsoluteFill>;
};

export const White = ({ at, len = 0.45, color = "#fff6dc" }: { at: number; len?: number; color?: string }) => {
  const s = useS();
  const a = interpolate(s, [at - 0.12, at, at + len], [0, 1, 0], clamp);
  return a > 0 ? <AbsoluteFill style={{ backgroundColor: color, opacity: a }} /> : null;
};

/** The phone's place while its sign hangs: out to the side, then back to work. */
export const besides = (s: number, side: Place, start: Place, work: Place): Place => mix(mix(start, side, k(s, 0, 0.8, outExpo)), work, k(s, LEAD - 0.8, LEAD, inOut));

export const Overlay = ({ children, style }: { children: ReactNode; style?: CSSProperties }) => <V style={{ ...fill, alignItems: "center", ...style }}>{children}</V>;
export type { Who };
