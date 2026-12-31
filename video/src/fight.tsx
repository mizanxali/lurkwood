import { Img, interpolate, staticFile } from "remotion";
import { elementOf, nameOf } from "../../src/core/creature";
import type { Element } from "../../src/core/elements";
import { attack, Chunky, fill, HURT, idle, Pic, Sprite, type Pet, type Pose } from "./kit";
import { C, ELEMENT } from "./theme";
import { clamp } from "./time";
import { Bit, Bursts, Fireflies, Leaves, type BurstSpec } from "./world";

/**
 * A fight as a list of acts on a clock. Where everyone is, what they show and
 * what flies about all follow from the list and the time, so any frame can be
 * drawn on its own. The motions are the app's (src/ui/scene/rig.ts). The
 * numbers come from the real battle engine, played from a fixed seed.
 */

export type Who = "me" | "foe";
export type Act = { at: number; who: Who; /** Slow motion: 2 is half speed. */ slow?: number } & (
  | { t: "enter" }
  | { t: "lunge" }
  | { t: "cast"; el: Element }
  | { t: "hurt"; n: number; hp: number; el?: Element; crit?: boolean; edge?: "Super!" | "Weak..." }
  | { t: "burn"; n: number; hp: number }
  | { t: "burning" }
  | { t: "stage"; text: string; up?: boolean }
  /** Thrown by `who`. `gap` is the wait between shakes. */
  | { t: "snare"; shakes: number; gap?: number }
);

export interface Spot { x: number; y: number; size: number }
export interface Arena { w: number; h: number; /** The width the motions are measured in. */ u: number; me: Spot; foe: Spot }

export const PHONE: Arena = { w: 390, h: 844, u: 390, me: { x: 103, y: 540, size: 234 }, foe: { x: 294, y: 523, size: 218 } };
export const WIDE: Arena = { w: 1920, h: 1080, u: 1000, me: { x: 590, y: 950, size: 720 }, foe: { x: 1345, y: 915, size: 660 } };

const quad = (t: number) => 1 - (1 - t) ** 2;
/** Through the values one after another, from rest. Each step is [value, ms]. */
const seq = (ms: number, from: number, ...steps: [number, number][]) => {
  let v = from;
  for (const [to, d] of steps) {
    if (ms <= 0) return v;
    if (ms < d) return v + (to - v) * quad(ms / d);
    v = to;
    ms -= d;
  }
  return v;
};
const other = (w: Who): Who => (w === "me" ? "foe" : "me");

const FLY = 420;
/** The moments of a throw, in seconds on the fight's clock. */
export const snareTimes = (a: Extract<Act, { t: "snare" }>) => {
  const gap = (a.gap ?? 620) / 1000;
  const land = a.at + (FLY * (a.slow ?? 1)) / 1000;
  const shakes = Array.from({ length: a.shakes }, (_, i) => land + 0.36 + gap * (i + 0.3));
  return { land, shakes, end: land + 0.38 + gap * (a.shakes + 0.3) };
};

const CELL: Record<Element, number> = { fire: 0, water: 3, nature: 2, earth: 4, wind: 6, lightning: 1 };

const rig = (acts: Act[], who: Who, s: number, a: Arena, seed: number): Pose => {
  const { u } = a;
  const dir = who === "me" ? 1 : -1;
  const p = { x: 0, y: 0, turn: 0, sx: 1, sy: 1, alpha: 1, tint: 0, hue: "#ffffff", frame: idle(s, seed) };
  for (const act of acts) {
    const ms = ((s - act.at) * 1000) / (act.slow ?? 1);
    if (act.t === "enter" && act.who === who) {
      const t = ms / 1000;
      p.x += -dir * u * 0.8 * (t <= 0 ? 1 : Math.exp(-8 * t) * Math.cos(9 * t));
    }
    if (ms < 0) continue;
    if (act.t === "lunge" && act.who === who) {
      if (ms < 500) p.frame = attack(ms / 1000);
      p.x += seq(ms, 0, [-dir * u * 0.08, 120], [dir * u * 0.2, 180], [dir * u * 0.2, 90], [0, 300]);
      p.y += seq(ms, 0, [0, 110], [-u * 0.07, 110], [0, 90]);
      p.sx += seq(ms, 0, [-0.1, 110], [0.12, 180], [0, 200]);
    } else if (act.t === "cast" && act.who === who) {
      if (ms < 500) p.frame = attack(ms / 1000);
      p.x += seq(ms, 0, [-dir * u * 0.06, 160], [dir * u * 0.12, 130], [dir * u * 0.12, 60], [0, 280]);
      const f = seq(ms, 0, [0.55, 180], [0, 260]);
      if (f > 0) Object.assign(p, { tint: f, hue: ELEMENT[act.el].light });
    } else if (act.t === "hurt" && act.who === who) {
      const hard = act.crit || act.edge === "Super!" ? 1.5 : 1;
      if (ms < 460) p.frame = HURT + (ms < 200 ? 0 : 1);
      p.x += seq(ms, 0, [-dir * u * 0.05 * hard, 60], [dir * u * 0.02 * hard, 70], [-dir * u * 0.02, 60], [0, 110]);
      p.sy += seq(ms, 0, [-0.14 * hard, 60], [0.06, 110], [0, 140]);
      const f = seq(ms, 0, [0.95, 30], [0.2, 90], [0.7, 40], [0, 160]);
      if (f > 0) Object.assign(p, { tint: f, hue: "#ffffff" });
    } else if ((act.t === "burn" || act.t === "burning" || act.t === "stage") && act.who === who) {
      const f = seq(ms, 0, [0.7, 120], [0.25, 130], [0.6, 110], [0, 200]);
      if (f > 0) Object.assign(p, { tint: f, hue: act.t !== "stage" ? "#ff7a2f" : act.up ? "#ffd36b" : "#5b6fa8" });
    } else if (act.t === "snare" && act.who !== who) {
      const into = ms - FLY;
      if (into > 0) {
        const g = Math.min(1, into / 260) ** 2;
        Object.assign(p, { tint: Math.min(1, into / 120), hue: "#fff5bf", sx: 1 - 0.95 * g, sy: 1 - 0.95 * g, y: -a[who].size * 0.3 * g });
        if (into > 250) p.alpha = 0;
      }
    }
  }
  return p;
};

/** Health as it stands, as the bar shows it, and the pale ghost behind the bar. */
export const health = (acts: Act[], who: Who, s: number, full: number, start = full) => {
  let [now, bar, ghost] = [start, start, start];
  for (const a of acts) {
    if ((a.t !== "hurt" && a.t !== "burn") || a.who !== who || s < a.at) continue;
    const from = now;
    now = a.hp;
    bar = from + (now - from) * interpolate(s - a.at, [0, 0.26], [0, 1], clamp);
    ghost = from + (now - from) * interpolate(s - a.at, [0.32, 0.74], [0, 1], clamp);
  }
  return { now, part: bar / full, ghost: ghost / full, full };
};

const midOf = (p: Spot) => ({ x: p.x, y: p.y - p.size * 0.36 });

const burstsOf = (acts: Act[], a: Arena, me: Pet, foe: Pet): BurstSpec[] =>
  acts.flatMap((act): BurstSpec[] => {
    const m = midOf(a[act.who]);
    const u = a.u;
    switch (act.t) {
      case "hurt": {
        const t = act.el && ELEMENT[act.el];
        const hard = act.crit || act.edge === "Super!";
        return [
          { at: act.at, ...m, cell: act.el ? CELL[act.el] : 5, power: u * (hard ? 0.38 : 0.22), fall: u * 0.12, colors: [t?.main ?? "#fff1c0", t?.light ?? "#ffffff"], n: hard ? 34 : 22 },
          ...(hard ? [{ at: act.at + 0.03, ...m, cell: 5, power: u * 0.26, colors: ["#ffffff", "#ffd36b"] as [string, string], n: 16, life: 0.6 }] : []),
        ];
      }
      case "burn":
      case "burning":
        return [{ at: act.at, ...m, cell: 0, power: u * 0.18, fall: -u * 0.24, colors: ["#ff7a2f", "#ffb545"] }];
      case "snare": {
        const z = midOf(a[other(act.who)]);
        const ground = a[other(act.who)].y - u * 0.07;
        const { land, end } = snareTimes(act);
        return [
          { at: land, ...z, cell: 5, power: u * 0.26, colors: ["#fff1c0", "#c9e265"] },
          { at: end, x: z.x, y: ground, cell: 5, power: u * 0.46, fall: u * 0.1, colors: ["#ffd36b", "#ffffff"], n: 40 },
          { at: end, x: z.x, y: ground, cell: 2, power: u * 0.34, fall: u * 0.3, colors: ["#6fbf4a", "#c9e265"], n: 30, life: 1.2 },
        ];
      }
      case "enter": {
        const c = act.who === "me" ? me : foe;
        return [{ at: act.at + 0.17, x: a[act.who].x, y: a[act.who].y, cell: CELL[elementOf(c)], power: u * 0.12, colors: [ELEMENT[elementOf(c)].light, "#ffffff"], n: 10, life: 0.6 }];
      }
      default:
        return [];
    }
  });

/** The glow and shapes that fly from one to the other. */
const Bolts = ({ s, acts, a }: { s: number; acts: Act[]; a: Arena }) => {
  const k = a.u / 390;
  return (
    <svg style={{ position: "absolute", left: 0, top: 0, width: 1, height: 1, overflow: "visible" }}>
      {acts.flatMap((act, j) => {
        if (act.t !== "cast") return [];
        const t = ELEMENT[act.el];
        const [from, to] = [midOf(a[act.who]), midOf(a[other(act.who)])];
        const ms = ((s - act.at) * 1000) / (act.slow ?? 1) - 150;
        return Array.from({ length: 14 }, (_, i) => {
          const lag = i < 4 ? i * 0.05 : (i - 4) * 0.035;
          const p = ms / 400 - lag;
          if (p < 0 || p > 1) return null;
          const wave = Math.sin(p * 9 + i * 2.1) * (i < 4 ? 2 : 13) * k;
          const x = from.x + (to.x - from.x) * p;
          const y = from.y + (to.y - from.y) * p - Math.sin(p * Math.PI) * a.u * (act.el === "earth" ? 0.3 : 0.1) + wave;
          return <Bit key={`${j}-${i}`} cell={i < 4 ? 0 : CELL[act.el]} x={x} y={y} k={(i < 4 ? 1.5 - i * 0.25 : 0.72 - (i - 4) * 0.045) * k} turn={p * 8 + i} color={i % 2 ? t.main : t.light} alpha={i < 4 ? 0.6 : 1} />;
        });
      })}
    </svg>
  );
};

const SnareArt = ({ s, act, a }: { s: number; act: Extract<Act, { t: "snare" }>; a: Arena }) => {
  if (s < act.at) return null;
  const { u } = a;
  const slow = act.slow ?? 1;
  const [from, to] = [midOf(a[act.who]), midOf(a[other(act.who)])];
  const ground = a[other(act.who)].y - u * 0.07;
  const { land, shakes, end } = snareTimes(act);
  const t = Math.min(1, (s - act.at) / (land - act.at));
  const top = Math.min(from.y, to.y) - u * 0.34;
  let y = t < 0.5 ? from.y + (top - from.y) * quad(t * 2) : top + (to.y - top) * (t * 2 - 1) ** 2;
  let turn = 12.56 * t * (act.who === "me" ? 1 : -1);
  let scale = 0.5 + 0.75 * t;
  const shut = s >= land + 0.24 * slow;
  if (shut) {
    const ms = (s - land - 0.24 * slow) * 1000;
    y = seq(ms, to.y, [ground, 170], [ground - u * 0.03, 90], [ground, 90]);
    scale = seq(ms, 1.25, [0.85, 90], [1, 120]);
    turn = 0;
    shakes.forEach((at, i) => {
      const q = 0.34 + i * 0.09;
      turn += seq((s - at) * 1000, 0, [q, 80], [-q, 80], [q * 0.7, 80], [-q * 0.4, 80], [0, 80]);
    });
    if (s >= end) scale *= seq((s - end) * 1000, 1, [1.35, 130], [1, 200]);
  }
  const size = u * 0.24;
  return (
    <div style={{ position: "absolute", left: from.x + (to.x - from.x) * t - size / 2, top: y - size / 2, transform: `scale(${scale}) rotate(${turn}rad)` }}>
      <Pic src={`items/${shut ? "snare-shut" : "snare"}.webp`} w={size} />
    </div>
  );
};

const Pops = ({ s, acts, a }: { s: number; acts: Act[]; a: Arena }) => {
  const k = (a.u / 390) * (a.w > 1000 ? 0.92 : 1);
  const pops = acts.flatMap((act): { at: number; who: Who; text: string; color: string; size: number; lift: number }[] => {
    if (act.t === "hurt") {
      return [
        { at: act.at, who: act.who, text: `${act.n}`, color: act.crit ? "#ffb545" : C.cream, size: act.crit ? 54 : 44, lift: 0 },
        ...(act.crit ? [{ at: act.at + 0.05, who: act.who, text: "Crit!", color: "#ffd36b", size: 28, lift: 1 }] : []),
        ...(act.edge ? [{ at: act.at + 0.1, who: act.who, text: act.edge, color: act.edge === "Super!" ? "#ffd36b" : "#b9d6e8", size: act.edge === "Super!" ? 30 : 24, lift: act.crit ? 1.7 : 1 }] : []),
      ];
    }
    if (act.t === "burn") return [{ at: act.at, who: act.who, text: `${act.n}`, color: "#ff9a4a", size: 34, lift: 0 }];
    if (act.t === "stage") return [{ at: act.at, who: act.who, text: act.text, color: act.up ? "#ffd36b" : "#b9c4ee", size: 24, lift: 0 }];
    if (act.t === "snare") return [{ at: snareTimes(act).end, who: other(act.who), text: "Caught!", color: "#ffd36b", size: 46, lift: 0.4 }];
    return [];
  });
  return (
    <>
      {pops.map((p, i) => {
        const ms = (s - p.at) * 1000;
        if (ms < 0 || ms > 1300) return null;
        const spot = a[p.who];
        const scale = seq(ms, 0.3, [1.35, 110], [0.94, 110], [1, 110]);
        return (
          <div key={i} style={{ position: "absolute", left: spot.x - 400, width: 800, top: spot.y - spot.size * 0.72 - p.lift * 44 * k - 44 * k * quad(Math.min(1, ms / 1000)), transform: `scale(${scale})`, opacity: interpolate(ms, [1000, 1300], [1, 0], clamp), display: "flex", justifyContent: "center" }}>
            <Chunky size={p.size * k} color={p.color}>{p.text}</Chunky>
          </div>
        );
      })}
    </>
  );
};

/** How hard the picture shakes right now. */
const jolt = (acts: Act[], s: number, u: number) => {
  let [x, y] = [0, 0];
  const add = (at: number, amp: number) => {
    const t = (s - at) / 0.36;
    if (t < 0 || t > 1) return;
    x += Math.sin(s * 90) * amp * (1 - t) ** 2;
    y += Math.cos(s * 75) * amp * 0.7 * (1 - t) ** 2;
  };
  for (const a of acts) {
    if (a.t === "hurt") add(a.at, (a.crit || a.edge === "Super!" ? 0.032 : 0.013) * u);
    if (a.t === "snare") snareTimes(a).shakes.forEach((t) => add(t, 0.005 * u));
  }
  return `translate(${x}px, ${y}px)`;
};

/** The painted clearing with two fighters in it. */
export const Stage = ({ s, a, me, foe, acts, myAlpha = 1 }: { s: number; a: Arena; me: Pet; foe: Pet; acts: Act[]; myAlpha?: number }) => {
  const wide = a.w > 1000;
  const [bw, bh] = wide ? [2060, 1900] : [a.w * 1.5, a.h * 1.04];
  const mine = rig(acts, "me", s, a, 0);
  const caught = acts.find((x): x is Extract<Act, { t: "snare" }> => x.t === "snare");
  return (
    <div style={{ ...fill, overflow: "hidden", backgroundColor: "#17342a" }}>
      <div style={{ ...fill, transform: jolt(acts, s, a.u) }}>
        <Img src={staticFile("scenes/battle.webp")} style={{ position: "absolute", left: (a.w - bw) / 2, top: wide ? -300 : -a.h * 0.02, width: bw, height: bh, maxWidth: "none" }} />
        <Leaves s={s} w={a.w} h={a.h * 0.6} n={6} />
        <Sprite c={foe} x={a.foe.x} y={a.foe.y} size={a.foe.size} flip pose={rig(acts, "foe", s, a, 1)} />
        <Sprite c={me} x={a.me.x} y={a.me.y} size={a.me.size} pose={{ ...mine, alpha: (mine.alpha ?? 1) * myAlpha }} />
        {caught && <SnareArt s={s} act={caught} a={a} />}
        <Bolts s={s} acts={acts} a={a} />
        <Bursts s={s} list={burstsOf(acts, a, me, foe)} unit={a.u / 390} />
        <Fireflies s={s} w={a.w} h={a.h * 0.72} n={12} />
      </div>
      <Pops s={s} acts={acts} a={a} />
      {caught && <div style={{ ...fill, backgroundColor: "#fff6dc", opacity: interpolate(s - snareTimes(caught).end, [-0.01, 0.04, 0.4], [0, 0.55, 0], clamp) }} />}
    </div>
  );
};

/** The app's running commentary for a throw. */
export const snareLines = (act: Extract<Act, { t: "snare" }>, thrower?: string): [number, string][] => {
  const { shakes, end } = snareTimes(act);
  const words = ["It is wriggling...", "Still wriggling...", "Almost..."];
  return [[act.at, thrower ? `${thrower} throws a snare!` : "Snare away!"], ...shakes.map((t, i): [number, string] => [t, words[i]]), [end, "Caught!"]];
};
export const used = (c: Pet, skill: string) => `${nameOf(c)} used ${skill}!`;
