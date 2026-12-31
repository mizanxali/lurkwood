import type { ReactNode } from "react";
import { AbsoluteFill, Img, staticFile } from "remotion";
import { elementOf, statsOf, type Creature } from "../../src/core/creature";
import type { Element } from "../../src/core/elements";
import { SPECIES } from "../../src/core/species";
import {
  CINDLING, HOOTLE, HOOTLE_GONE, JOLTMOTH, mirrored, OLD_BRAM, PEBBLIT, PLIPPLE, revengeActs, robbedActs, ROBIN, stealActs, TWIGBIT, WREN, ZED, ZED_WANTED, ZEDFOX, ZIZZLE,
} from "./cast";
import { health, snareLines, snareTimes, Stage, used, WIDE, type Act } from "./fight";
import { Art, attack, Bar, Board, BubbleShell, Chunky, ElementBadge, Face, fill, hop, HURT, idle, Pic, row, Sprite, Txt, V, type Pet, type Pose } from "./kit";
import { burningAt, Busy, clearing, CreatureScreen, DenScreen, Ending, FightScreen, ForestScreen, HATCH, Hatching, LockScreen, Plaque, SnareBtn, spotOf, ThiefAlert, WildCard } from "./screens";
import { Audience, besides, CENTRE, Critter, Dive, FightSounds, HangingSign, LEAD, LEFT, mix, on, Phone, RIGHT, Set, Slam, Snd, Touch, Voice, White, wideShot, type Place } from "./set";
import { C, ELEMENT, RARITY_COLOR } from "./theme";
import { bump, easeIn, flash, held, inOut, k, keys, latest, linear, outExpo, quake, spring, useS } from "./time";
import { Bursts, Fireflies, Glade, Rays, type BurstSpec } from "./world";

/** The film, one component per beat. Times are seconds into the beat. */

/** One beat of "Mischief Maker". */
export const BEAT = 60 / 125;

const PAN = 520;
/** The walk from one clearing to the next while the phone slides aside. */
const walk = (s: number, beat: number) => 400 + PAN * (beat - 1 + k(s, 0, 1.1, inOut));

// ---------------------------------------------------------------- cold open: eyes in the dark

/** Where the eyes are in each first form's frame, as parts of its side: x, y, width. */
const EYES: Record<string, [number, number, number][]> = {
  fox: [[0.688, 0.625, 0.1], [0.797, 0.61, 0.05]],
  axolotl: [[0.662, 0.577, 0.105], [0.872, 0.545, 0.075]],
  jackalope: [[0.56, 0.585, 0.09], [0.664, 0.57, 0.045]],
  mole: [[0.494, 0.54, 0.11], [0.615, 0.505, 0.045]],
  owl: [[0.6, 0.64, 0.14], [0.71, 0.6, 0.07]],
  moth: [[0.56, 0.63, 0.1], [0.655, 0.61, 0.06]],
};
const GLOW: Record<Element, string> = { fire: "#ffb23e", water: "#8fe6ff", nature: "#c6f06a", earth: "#ffcf5c", wind: "#ffd94a", lightning: "#d9a6ff" };

/** One narrow, suspicious eye. */
const Eye = ({ w, open, color }: { w: number; open: number; color: string }) => (
  <svg width={w} height={w} viewBox="-50 -50 100 100" style={{ position: "absolute", left: -w / 2, top: -w / 2, overflow: "visible", transform: `scaleY(${open})`, filter: `drop-shadow(0 0 ${w * 0.22}px ${color})` }}>
    <path d="M-50 -14 C-20 -22 24 -14 50 6 C36 32 -18 40 -42 14 Z" fill={color} />
    <ellipse cx="6" cy="8" rx="7" ry="20" fill="#1a0d06" />
  </svg>
);

interface Lurker { c: Pet; x: number; y: number; size: number; flip?: boolean; at: number; blink: number }
const LURKERS: Lurker[] = [
  { c: CINDLING, x: 560, y: 900, size: 430, at: 0.55, blink: 2.0 },
  { c: { species: "owl", level: 8, rarity: "common" }, x: 1420, y: 860, size: 400, flip: true, at: 2.7, blink: 4.2 },
  { c: { species: "axolotl", level: 1, rarity: "common" }, x: 1010, y: 1010, size: 400, at: 2.95, blink: 4.0 },
  { c: { species: "mole", level: 1, rarity: "common" }, x: 230, y: 1010, size: 400, at: 3.2, blink: 4.5 },
  { c: { species: "jackalope", level: 1, rarity: "common" }, x: 1700, y: 1020, size: 400, flip: true, at: 3.4, blink: 4.7 },
  { c: { species: "moth", level: 1, rarity: "common" }, x: 1190, y: 700, size: 300, flip: true, at: 3.55, blink: 4.4 },
];
const FAR = Array.from({ length: 13 }, (_, i) => ({ x: 90 + ((i * 397) % 1760), y: 470 + ((i * 173) % 190), w: 13 + (i % 4) * 5, at: 3.6 + i * 0.09 }));

export const SLAM = 6.5;
const HOME_X = [285, 555, 825, 1095, 1365, 1635];
const ORDER = ["mole", "axolotl", "fox", "owl", "jackalope", "moth"];

export const ColdOpen = () => {
  const s = useS();
  const lit = s >= SLAM;
  const dark = 1 - k(s, 0, 1.2) * 0.12;
  const [jx, jy] = quake(s, SLAM + 0.42, 26, 0.6);
  const zoom = lit ? 1 + 0.03 * k(s, SLAM, SLAM + 4.6, linear) : 1.18 - 0.1 * (s / SLAM);
  const logo = spring(s, SLAM + 0.12, 15, 8);
  const leave = k(s, 9.75, 10.32, easeIn);
  return (
    <AbsoluteFill style={{ backgroundColor: "#04080a" }}>
      <AbsoluteFill style={{ transform: `translate(${jx}px, ${jy}px) scale(${zoom})` }}>
        <Glade s={s} pan={lit ? 300 + PAN * 0.2 * k(s, SLAM, 11, linear) : 120 + s * 16} night={lit ? 0 : 1} />
        {!lit && <div style={{ ...fill, backgroundColor: "#03070d", opacity: dark * 0.62 }} />}
        {!lit && FAR.map((e, i) => {
          const open = spring(s, e.at, 20, 14) * (1 - bump(s, e.at + 1.1 + (i % 3) * 0.3, 0.16));
          return s > e.at ? (
            <div key={i} style={{ position: "absolute", left: e.x, top: e.y }}>
              <Eye w={e.w} open={open} color="#ffd36b" />
              <div style={{ position: "absolute", left: e.w * 1.5, transform: "scaleX(-1)" }}><Eye w={e.w} open={open} color="#ffd36b" /></div>
            </div>
          ) : null;
        })}
        {LURKERS.map((l) => {
          const i = ORDER.indexOf(l.c.species);
          const at = SLAM + 0.05 + i * 0.07;
          const p = k(s, at, at + 0.55, inOut);
          const x = l.x + (HOME_X[i] - l.x) * p;
          const y = l.y + (985 - l.y) * p - Math.sin(p * Math.PI) * 330;
          const size = l.size + (340 - l.size) * p;
          const h = hop(s, 340, at + 0.55, 8.1 + i * 0.13, 9.0 + ((i * 5) % 6) * 0.1);
          const off = leave * (i < 3 ? -1500 : 1500);
          const open = spring(s, l.at, 18, 13) * (1 - bump(s, l.blink, 0.18)) * (1 - bump(s, l.at + 0.75, 0.16));
          const rise = lit ? 0 : (1 - k(s, l.at - 0.3, l.at + 0.4)) * 40;
          return (
            <Sprite
              key={l.c.species} c={l.c} x={x + off} y={y + rise} size={size} flip={leave > 0 ? i < 3 : p < 0.5 ? l.flip : i > 2} halo={false} shadow={lit ? 0.34 : 0}
              pose={{ ...h, y: (h.y ?? 0) - Math.abs(Math.sin(leave * 9)) * 60, frame: idle(s, i), tint: lit ? Math.max(0, 1 - (s - SLAM) * 9) : 0.97, hue: lit ? "#fff6dc" : "#050a0e", alpha: lit ? 1 : k(s, l.at - 0.5, l.at) }}
            >
              {!lit && s > l.at && EYES[l.c.species].map(([ex, ey, ew], j) => (
                <div key={j} style={{ position: "absolute", left: (ex - 0.5) * size, top: (ey - 416 / 448) * size, transform: j ? "scaleX(-1)" : undefined }}><Eye w={ew * size * 1.25} open={open} color={GLOW[elementOf(l.c)]} /></div>
              ))}
            </Sprite>
          );
        })}
        {lit && (
          <div style={{ position: "absolute", left: 960, top: 340 - leave * 900 }}>
            <Rays s={s} size={1700} p={k(s, SLAM + 0.3, SLAM + 1) * (1 - leave)} />
            <div style={{ position: "absolute", left: -600, top: -262, transform: `translateY(${(1 - logo) * -820}px) scale(${1 + 0.1 * bump(s, SLAM + 0.4, 0.3)}, ${1 - 0.14 * bump(s, SLAM + 0.36, 0.2)})` }}><Pic src="ui/logo.webp" w={1200} h={504} /></div>
          </div>
        )}
        <Bursts s={s} unit={2.6} list={[{ at: SLAM + 0.34, x: 960, y: 520, cell: 2, power: 900, fall: 420, colors: ["#6fbf4a", "#c9e265"], n: 60, life: 1.7 }, { at: SLAM + 0.34, x: 960, y: 420, cell: 5, power: 760, colors: ["#ffd36b", "#ffffff"], n: 34 }]} />
      </AbsoluteFill>
      {lit && (
        <V style={{ position: "absolute", left: 0, right: 0, top: 590 - leave * 1100, alignItems: "center", transform: `scale(${spring(s, SLAM + 1.15)})` }}>
          <Board look="parchment" radius={24} edge={5} inner={{ padding: "12px 38px 16px" }}><Txt kind="display" size={42} color="#43270f">Steal them. Raise them. Keep them.</Txt></Board>
        </V>
      )}
      {!lit && (
        <AbsoluteFill style={{ alignItems: "center", top: 180 }}>
          <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center" }}>
            <Slam at={0.9} to={2.45} size={118}>There is a forest</Slam>
            <Slam at={1.5} to={2.45} size={118} color={C.glow}>right where you are standing</Slam>
          </div>
          <div style={{ position: "absolute", display: "flex", flexDirection: "column", alignItems: "center" }}>
            <Slam at={2.8} to={4.75} size={118}>And everyone near you</Slam>
            <Slam at={3.5} to={4.75} size={118} color={C.glow}>has something you want</Slam>
          </div>
          <div style={{ position: "absolute", display: "flex", gap: 44, top: 60 }}>
            <Slam at={5.05} to={6.3} size={170}>So</Slam>
            <Slam at={5.4} to={6.3} size={170}>go</Slam>
            <Slam at={5.75} to={6.3} size={170} color={C.amber}>take it.</Slam>
          </div>
        </AbsoluteFill>
      )}
      <White at={SLAM} len={0.4} />
      <Snd at={0.5} name="snare_shake" vol={0.25} />
      <Voice at={0.62} c={CINDLING} vol={0.3} />
      {LURKERS.slice(1).map((l) => <Snd key={l.at} at={l.at} name="card" vol={0.22} />)}
      {[5.05, 5.4, 5.75].map((t, i) => <Snd key={t} at={t} name="hit" vol={0.3 + i * 0.12} />)}
      <Snd at={SLAM} name="crit" vol={0.7} />
      <Snd at={SLAM + 0.36} name="hit_earth" vol={0.8} />
      {LURKERS.map((l) => <Voice key={l.c.species} at={7.35 + ORDER.indexOf(l.c.species) * 0.16} c={l.c} vol={0.42} />)}
      <Snd at={9.75} name="swap" vol={0.5} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the point of it all

const KINDS = ["fox", "axolotl", "jackalope", "mole", "owl", "moth"] as const;
const RANKS = ["common", "rare", "epic", "exotic", "legendary"] as const;
const BED = 146;

/** The den: 24 beds, which is as big as it gets. `at(i)` is what sleeps in bed i, if anything. */
const Beds = ({ s, p, at, children }: { s: number; p: number; at: (i: number) => { c: Pet; pop: number; shine?: number } | null; children?: ReactNode }) => (
  <>
    <AbsoluteFill style={{ transform: `scale(${1.04 + s * 0.012})` }}>
      <Img src={staticFile("scenes/den.webp")} style={{ position: "absolute", left: 0, top: -760, width: 1920, height: 2954, maxWidth: "none" }} />
      <div style={{ ...fill, background: "radial-gradient(ellipse at 50% 50%, #120a06a0, #070403e6)" }} />
      <Fireflies s={s} w={1920} h={1080} n={26} />
    </AbsoluteFill>
    <div style={{ position: "absolute", left: 960, top: 545, transform: `scale(${p})` }}>
      <Board radius={40} edge={7} nails style={{ position: "absolute", left: -700, top: -278, width: 1400 }} inner={{ padding: "36px 45px 40px" }}>
        <div style={{ display: "grid", gridTemplateColumns: `repeat(8, ${BED}px)`, gap: 17 }}>
          {Array.from({ length: 24 }, (_, i) => {
            const bed = at(i);
            return (
              <div key={i} style={{ position: "relative", width: BED, height: BED }}>
                <div style={{ ...fill, boxSizing: "border-box", borderRadius: 28, border: "4px dashed rgba(244,230,193,0.32)", backgroundColor: "rgba(30,14,6,0.42)" }} />
                {bed && bed.pop > 0 && (
                  <div style={{ ...fill, transform: `scale(${bed.pop})`, filter: bed.shine ? `brightness(${1 + bed.shine * 0.7})` : undefined }}><Face c={bed.c} size={BED} badge={false} /></div>
                )}
              </div>
            );
          })}
        </div>
      </Board>
      {children}
    </div>
  </>
);

/** Why any of this is worth doing, in four breaths, on the beat. */
export const POINT = 16 * BEAT;
export const PointBeat = () => {
  const s = useS();
  const b = s / BEAT;
  const rank = b < 9 ? 0 : Math.min(4, 1 + Math.floor((b - 9) * 2));
  const grab = 13 * BEAT;
  const gone = k(s, grab, grab + 0.5, easeIn);
  const [jx, jy] = quake(s, grab, 14, 0.4);
  const spot = (i: number) => i + 1; // the middle six of a row
  const down = 2 * (BED + 17); // a row for each form, and the last one is worth stealing
  const says: [number, number, string, string][] = [[2, 4.8, "Collect", "all six kinds"], [5, 7.8, "Raise them", "through three forms"], [8.2, 11.2, "Hunt down", "the rarest"], [11.6, 99, "Keep them.", "Everyone wants them."]];
  const sparkle: BurstSpec[] = [6, 7, 9, 9.5, 10, 10.5].flatMap((n, j) => KINDS.map((_, i): BurstSpec => ({ at: n * BEAT, x: 960 - 700 + 45 + spot(i) * (BED + 17) + BED / 2, y: 545 - 278 + 40 + BED / 2 + (j < 2 ? j + 1 : 2) * (BED + 17), cell: 5, power: 120, colors: ["#ffffff", j < 2 ? "#ffd36b" : RARITY_COLOR[RANKS[j - 1]]], n: 9, life: 0.55 })));
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#0a0503" }}>
      <AbsoluteFill style={{ transform: `translate(${jx}px, ${jy}px)` }}>
        <Beds
          s={s} p={spring(s, 0.02, 15, 10)}
          at={(i) => {
            const [form, n] = [Math.floor(i / 8), (i % 8) - 1];
            if (n < 0 || n > 5 || (form === 2 && n === 4 && s >= grab + 0.02)) return null;
            const shine = Math.max(...[9, 9.5, 10, 10.5].map((q) => flash(s, q * BEAT, 0.25)));
            const from = form === 0 ? (2 + n * 0.5) * BEAT : (5 + form + n * 0.08) * BEAT;
            return { c: { species: KINDS[n], level: [1, 10, 20][form], rarity: RANKS[rank] }, pop: spring(s, from, 18, 11) * (1 + 0.08 * shine), shine };
          }}
        />
        {/* And there goes the owl. */}
        {s > grab - 0.45 && gone < 1 && (
          <div style={{ position: "absolute", left: 960 - 700 + 45 + spot(4) * (BED + 17) + BED / 2 + gone * 900, top: down + 545 - 278 + 40 + BED / 2 - 900 * (1 - k(s, grab - 0.45, grab, easeIn)) - gone * 900, transform: `rotate(${gone * 200}deg)` }}>
            {s >= grab && <div style={{ position: "absolute", left: -BED / 2, top: -BED / 2 }}><Face c={{ species: "owl", level: 20, rarity: "legendary" }} size={BED} badge={false} /></div>}
            <Pic src="items/snare.webp" w={250} style={{ position: "absolute", left: -125, top: -125 }} />
          </div>
        )}
        <Bursts s={s} unit={1.5} list={sparkle} />
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", top: 62 }}><Slam at={0.1} size={104}>Build the best den in the forest</Slam></AbsoluteFill>
      {says.map(([from, to, a, z]) => (
        <div key={a} style={{ position: "absolute", left: 0, right: 0, top: 878, display: "flex", justifyContent: "center", gap: 26 }}>
          <Slam at={from * BEAT} to={to * BEAT} size={92} color={C.glow}>{a}</Slam>
          <Slam at={(from + 0.5) * BEAT} to={to * BEAT} size={92}>{z}</Slam>
        </div>
      ))}
      <Snd at={0.02} name="hit_earth" vol={0.45} />
      {KINDS.map((species, i) => <Snd key={species} at={(2 + i * 0.5) * BEAT} name="card" vol={0.5} />)}
      {[6, 7].map((n) => <Snd key={n} at={n * BEAT} name="stat_up" vol={0.6} />)}
      {[9, 9.5, 10, 10.5].map((n) => <Snd key={n} at={n * BEAT} name="coins" vol={0.5} />)}
      <Snd at={grab - 0.3} name="snare_throw" vol={0.7} />
      <Voice at={grab + 0.03} c={{ species: "owl", level: 20, rarity: "legendary" }} vol={0.85} />
    </AbsoluteFill>
  );
};

/** The same den at the end of the road. */
export const FULL = 9 * BEAT;
export const FullDenBeat = () => {
  const s = useS();
  const when = (i: number) => (0.5 + ((i * 7) % 24) * (3.5 / 24)) * BEAT;
  const n = Array.from({ length: 24 }, (_, i) => when(i)).filter((t) => s >= t).length;
  const all = 4 * BEAT;
  const [jx, jy] = quake(s, all, 16, 0.45);
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#0a0503" }}>
      <AbsoluteFill style={{ transform: `translate(${jx}px, ${jy}px)` }}>
        <Beds s={s} p={1 + 0.04 * bump(s, all, 0.3)} at={(i) => ({ c: { species: KINDS[(i * 5 + Math.floor(i / 8)) % 6], level: 20, rarity: i % 3 === 1 ? "exotic" : "legendary" }, pop: spring(s, when(i), 18, 11), shine: flash(s, all, 0.4) })} />
        <Bursts s={s} unit={2} list={[{ at: all, x: 960, y: 545, cell: 5, power: 900, colors: ["#ffd36b", "#ffffff"], n: 60, life: 1.1 }]} />
      </AbsoluteFill>
      <div style={{ position: "absolute", left: 0, right: 0, top: 62, display: "flex", justifyContent: "center" }}><Slam at={0.05} size={104} color={n === 24 ? C.glow : C.cream}>{`${n} of 24 beds taken`}</Slam></div>
      <AbsoluteFill style={{ alignItems: "center", top: 878 }}><Slam at={5 * BEAT} size={92}>Now keep it that way.</Slam></AbsoluteFill>
      {Array.from({ length: 8 }, (_, i) => <Snd key={i} at={(0.5 + i * 0.44) * BEAT} name="card" vol={0.42} />)}
      <Snd at={all} name="crit" vol={0.55} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- the phone lands

const FIRST = clearing([WREN, ZED, OLD_BRAM]);
const WREN_PAN = 22;
/** The phone opens on Zed, whose Smolderfox will matter later. */
const ZED_PAN = 317;

export const PhoneLands = () => {
  const s = useS();
  const y = s < 0.42 ? -1200 * (1 - (s / 0.42) ** 2) : -46 * bump(s, 0.42, 0.26);
  const dust: BurstSpec[] = [-190, 0, 190].map((x) => ({ at: 0.42, x: 960 + x, y: 975, cell: 4, power: 190, fall: 120, colors: ["#7d8f4e", "#c8dd7a"], n: 12, life: 0.7 }));
  return (
    <Set shots={[[0, 1.06, 0, 0], [2.4, 1, 0, 0]]} pan={400 + PAN * 0} shake={[[0.42, 18]]}>
      {[PLIPPLE, TWIGBIT, PEBBLIT].map((c, i) => <Critter key={c.id} c={c} x={[330, 1490, 1730][i]} y={[985, 960, 1000][i]} size={[330, 300, 300][i]} flip={i > 0} from={0.62 + i * 0.16} to={2.15 - i * 0.1} side={i ? 1 : -1} hops={[1.4 + i * 0.1]} seed={i} />)}
      <Phone at={[0, y, 1]} turn={-5 * bump(s, 0.42, 0.4)}>
        <ForestScreen s={s} groups={FIRST} pan={ZED_PAN} />
      </Phone>
      <Bursts s={s} unit={1.6} list={dust} />
      <Snd at={0.05} name="miss" vol={0.35} />
      <Snd at={0.4} name="hit_earth" vol={0.75} />
      <Snd at={0.42} name="hit" vol={0.6} />
      <Voice at={0.9} c={PLIPPLE} vol={0.4} />
    </Set>
  );
};

// ---------------------------------------------------------------- 1 see who's lurking

export const SpotBeat = () => {
  const s = useS();
  const a = s - LEAD;
  const at = besides(s, LEFT, CENTRE, CENTRE);
  const pan = keys(a, [0.9, 2.1], [ZED_PAN, WREN_PAN]);
  const [tx, ty] = spotOf(FIRST, "Wren", "jackalope", WREN_PAN);
  const card = a < 7.35 ? spring(a, 3.75) : 1 - k(a, 7.35, 7.5);
  return (
    <Set shots={[wideShot(LEAD - 0.2), on(LEAD + 0.6, 1.3, CENTRE, 195, 500), on(LEAD + 2.7, 1.42, CENTRE, 195, 560), on(LEAD + 3.6, 1.42, CENTRE, 195, 560), on(LEAD + 4.2, 1.5, CENTRE, 195, 400), on(LEAD + 5.9, 1.5, CENTRE, 195, 440), on(LEAD + 7.0, 1.5, CENTRE, 195, 520), on(LEAD + 7.6, 1.3, CENTRE, 195, 440), wideShot(LEAD + 8.5)]} pan={walk(s, 1)}>
      <Critter c={TWIGBIT} x={1540} size={360} flip from={0.5} to={LEAD - 0.4} side={1} hops={[1.9, 3.0]} />
      <Critter c={PLIPPLE} x={1230} y={1000} size={330} from={0.75} to={LEAD - 0.5} side={1} hops={[2.4]} seed={2} flip />
      <Audience left={CINDLING} right={PEBBLIT} from={LEAD + 0.5} to={LEAD + 7.7} hops={[LEAD + 2.2, LEAD + 3.9]} />
      <Phone at={at}>
        <ForestScreen s={s + 2.4} groups={FIRST} pan={pan} />
        <WildCard s={s} p={card} trainer={WREN} wild={WREN.creatures[1]} line="Nobody is looking. Off you go." down={held(a, 7.2)} />
        <Busy s={s} p={k(a, 7.55, 7.7)} />
        <Touch s={a} path={[[0.75, 45, 690], [0.9, 45, 690], [2.1, 340, 680], [2.6, 335, 690], [3.6, tx, ty], [4.4, tx + 30, ty + 40], [6.5, 270, 610], [7.2, 262, 637]]} taps={[3.6, 7.2]} drag={[0.85, 2.1]} />
      </Phone>
      <HangingSign x={1390} title="See who's lurking" body="Snatchlings follow people around. When another player comes near, theirs step into your forest." />
      <Snd at={0} name="swap" vol={0.35} />
      <Snd at={0.32} name="card" vol={0.6} />
      <Voice at={2.0} c={TWIGBIT} vol={0.5} />
      <Snd at={LEAD + 3.6} name="press" />
      <Snd at={LEAD + 3.72} name="card" />
      <Voice at={LEAD + 4.3} c={TWIGBIT} vol={0.7} />
      <Snd at={LEAD + 7.2} name="press" />
    </Set>
  );
};

// ---------------------------------------------------------------- the big fight, out of the phone

const Big = ({ s, me, foe, foeAlias, acts, lines, from, odds, press }: { s: number; me: Creature; foe: Creature; foeAlias: string; acts: Act[]; lines: [number, string][]; from: number; odds?: [at: number, to: number, value: number]; press?: number }) => {
  const said = latest(s, lines);
  const line = said === "Caught!" ? "" : said; // the big letters say it already
  const snare = acts.find((x): x is Extract<Act, { t: "snare" }> => x.t === "snare")!;
  const { land, shakes, end } = snareTimes(snare);
  const close = k(s, land + 0.3, land + 0.9);
  const wide = k(s, end - 0.02, end + 0.2, outExpo);
  const zoom = (1.16 - 0.16 * k(s, from, from + 0.7, outExpo)) * (1 + (0.32 + shakes.length * 0.05 * k(s, land + 0.9, end, linear)) * close * (1 - wide));
  const hold = 1 - k(s, land, land + 0.4) + k(s, end, end + 0.3);
  const [hp1, hp2] = [health(acts, "me", s, statsOf(me).hp), health(acts, "foe", s, statsOf(foe).hp)];
  const button = odds ? spring(s, odds[0], 18, 11) * (1 - k(s, odds[1], odds[1] + 0.25, easeIn)) : 0;
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#0f1f1a" }}>
      <AbsoluteFill style={{ transformOrigin: `${WIDE.foe.x}px ${WIDE.foe.y - 90}px`, transform: `scale(${zoom})` }}><Stage s={s} a={WIDE} me={me} foe={foe} acts={acts} /></AbsoluteFill>
      <AbsoluteFill style={{ background: `radial-gradient(circle at ${WIDE.foe.x / 19.2}% 74%, #0000 18%, #03090bee 62%)`, opacity: close * (1 - wide) * 0.85 }} />
      <div style={{ position: "absolute", left: 60, top: 46 - (1 - hold) * 260, width: 260, transform: "scale(2.3)", transformOrigin: "0 0" }}><Plaque c={me} hp={hp1} owner="You" burning={burningAt(acts, "me", s)} /></div>
      <div style={{ position: "absolute", right: 60, top: 46 - (1 - hold) * 260, width: 260, transform: "scale(2.3)", transformOrigin: "100% 0" }}><Plaque c={foe} hp={hp2} owner={foeAlias} burning={burningAt(acts, "foe", s)} chip="flex-end" /></div>
      {line && (
        <V style={{ position: "absolute", left: 0, right: 0, top: 62 + 60 * (1 - hold), alignItems: "center", transform: `scale(${0.8 + 0.3 * (1 - hold)})` }}>
          <Board look="parchment" radius={26} edge={5} inner={{ padding: "12px 36px 16px" }}><Txt kind="display" size={46} center style={{ whiteSpace: "nowrap" }}>{line}</Txt></Board>
        </V>
      )}
      {odds && button > 0 && (
        <div style={{ position: "absolute", left: 960 - 430, bottom: 90, width: 1, transform: `scale(${button * (press && held(s, press) ? 0.93 : 1)})`, transformOrigin: "430px 100px" }}>
          <div style={{ width: 860 / 0.4 / 4.4, transform: "scale(4.4)", transformOrigin: "0 100%" }}><SnareBtn s={s} odds={odds[2]} down={press ? held(s, press) : false} /></div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 2 help yourself

const R1 = LEAD + 0.95;
const R2 = LEAD + 4.0;
const CUT = R2 + 1.35;
const STEAL_SNARE = CUT + 5.0;
const STEAL = stealActs({ r1: R1, r2: R2, snare: STEAL_SNARE }, 1.7);
const steal = STEAL[STEAL.length - 1] as Extract<Act, { t: "snare" }>;
export const STEAL_CUT = CUT;
export const STEAL_LAND = snareTimes(steal).land;
export const STEAL_END = snareTimes(steal).end;

export const StealBeat = () => {
  const s = useS();
  const at = besides(s, RIGHT, CENTRE, CENTRE);
  const acts: Act[] = [{ at: 0.35, who: "me", t: "enter" }, { at: 0.55, who: "foe", t: "enter" }, ...STEAL];
  const tap1 = R1 - 0.25;
  const tap2 = R2 - 0.25;
  const wide = s >= CUT;
  const boom = CUT + 0.56 * 1.7;
  const lines: [number, string][] = [
    [0.6, "Wear Twigbit down, then snare it"], [R1, used(TWIGBIT, "Twig Jab")], [R1 + 1.15, used(CINDLING, "Ember Spit")], [R1 + 2.4, ""],
    [R2, used(TWIGBIT, "Thorn Flick")], [CUT, used(CINDLING, "Blaze Rush")], [boom + 1.2, "The burn stings"], [boom + 2.1, "One health left. Now!"], ...snareLines(steal),
  ];
  return (
    <AbsoluteFill>
      {!wide && (
        <Dive at={CUT - 0.4} len={0.42}>
          <Set shots={[wideShot(LEAD - 0.5), on(LEAD + 0.4, 1.5, CENTRE, 195, 640), on(LEAD + 0.8, 1.5, CENTRE, 195, 640), on(LEAD + 1.4, 1.5, CENTRE, 195, 380), on(R2 - 0.9, 1.5, CENTRE, 195, 380), on(R2 - 0.45, 1.5, CENTRE, 195, 600), on(R2 + 0.2, 1.6, CENTRE, 195, 420), on(CUT, 1.8, CENTRE, 195, 430)]} pan={walk(s, 2)}>
            <Critter c={CINDLING} x={530} size={400} from={0.4} to={LEAD - 0.5} side={-1} hops={[1.7, 2.9]} />
            <Audience left={PLIPPLE} right={PEBBLIT} from={LEAD + 0.3} hops={[R1 + 0.4, R1 + 1.75, R2 + 0.6]} />
            <Phone at={at}>
              <FightScreen s={s} kind="raid" me={CINDLING} foe={TWIGBIT} foeAlias="Wren" acts={acts} lines={lines} odds={s < R1 + 1.71 ? 0.228 : 0.392} down={held(s, tap1) ? 1 : held(s, tap2) ? 3 : undefined} wait={(s > tap1 && s < R2 - 0.9) || s > tap2} crowd={2} />
              <div style={{ ...fill, backgroundColor: "#fff6dc", opacity: flash(s, 0.05, 0.45, 0.9) }} />
              <Touch s={s} path={[[LEAD + 0.15, 230, 760], [tap1, 290, 655], [tap1 + 0.5, 300, 720]]} taps={[tap1]} />
              <Touch s={s} path={[[R2 - 0.85, 300, 780], [tap2, 292, 722], [tap2 + 0.4, 300, 760]]} taps={[tap2]} />
            </Phone>
            <HangingSign x={530} title="Help yourself" body="Pick one you like and wear it down. The weaker it gets, the better your snare holds." />
          </Set>
        </Dive>
      )}
      {wide && <Big s={s} me={CINDLING} foe={TWIGBIT} foeAlias="Wren" acts={STEAL} lines={lines} from={CUT} odds={[boom + 2.0, STEAL_SNARE - 0.12, 0.776]} press={STEAL_SNARE - 0.25} />}
      <White at={CUT} />
      <Snd at={0} name="swap" vol={0.35} />
      <Snd at={0.32} name="card" vol={0.6} />
      <Voice at={0.7} c={CINDLING} vol={0.5} />
      <Voice at={1.25} c={TWIGBIT} vol={0.5} />
      <Snd at={tap1} name="press" />
      <Snd at={tap2} name="press" />
      <Snd at={CUT - 0.35} name="snare_throw" vol={0.6} />
      <Snd at={boom + 2.0} name="card" vol={0.7} />
      <Snd at={STEAL_SNARE - 0.25} name="press" vol={0.9} />
      <FightSounds acts={STEAL} vol={0.72} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 3 no server, no internet

const HERS = clearing([ROBIN, OLD_BRAM]);
/** The fight that is just over, long enough ago to be still. */
const DONE = stealActs({ r1: -40, r2: -36, snare: -20 });

export const HandOverBeat = () => {
  const s = useS();
  const a = s - LEAD;
  const mine = besides(s, LEFT, CENTRE, RIGHT);
  const hers: Place = mix([-1500, 0, 0.95], LEFT, k(a, -0.5, 0.45, outExpo));
  const t = k(a, 1.7, 3.0, inOut);
  const fly = a > 1.7 && a < 3.0;
  const X = -430 + 860 * t;
  const Y = 40 - Math.sin(t * Math.PI) * 390;
  const home = a > 3.0 ? spring(a, 3.0, 15, 8) : 0;
  return (
    <Set shots={[wideShot(LEAD), [LEAD + 1.4, 1.03, 0, 0], [LEAD + 3.0, 1.03, 0, 0], on(LEAD + 3.8, 1.42, RIGHT, 195, 420), on(LEAD + 5.4, 1.42, RIGHT, 195, 420), wideShot(LEAD + 6.2)]} pan={walk(s, 3)} shake={[[LEAD + 3.0, 10]]}>
      <Critter c={PEBBLIT} x={1240} y={1000} size={330} from={0.5} to={LEAD - 0.9} side={1} hops={[2.2]} flip />
      <Critter c={{ species: "moth", level: 1, rarity: "common" }} x={1560} y={940} size={300} from={0.7} to={LEAD - 0.9} side={1} hops={[1.6, 3.0]} flip seed={1} />
      {/* Bluetooth, drawn as ripples between the two. */}
      {a > 0.5 && a < 3.4 && [0, 1, 2, 3].map((i) => {
        const r = ((a - 0.5) * 0.9 + i / 4) % 1;
        return <div key={i} style={{ position: "absolute", left: 960 - 430 + 200, top: 540 - 260, width: 460, height: 520, opacity: k(a, 0.5, 0.9) * (1 - k(a, 3.0, 3.4)) * Math.sin(r * Math.PI) }}><div style={{ position: "absolute", left: r * 400, top: 130 - r * 0, width: 60, height: 260, borderRight: "12px solid #8fdcff", borderRadius: "50%", filter: "drop-shadow(0 0 14px #4bb4ff)" }} /></div>;
      })}
      <Phone at={hers} glow={bump(a, 1.6, 0.5)} turn={2.5 * Math.sin(a * 40) * bump(a, 1.35, 0.5)}>
        <ForestScreen s={s + 9} alias="Wren" level={7} berries={212} groups={HERS} pan={WREN_PAN} toast={{ p: spring(a, 1.75), tone: "bad", text: "Robin made off with Twigbit!" }} />
      </Phone>
      <Phone at={mine} glow={bump(a, 2.95, 0.7)}>
        <FightScreen s={s} kind="raid" me={CINDLING} foe={TWIGBIT} foeAlias="Wren" acts={DONE} lines={[]} wait crowd={2}>
          <Ending
            s={s} p={spring(s, 0.05)} title="Got it!" c={TWIGBIT} prize={home} button={home > 0 ? "Back to the forest" : "Keep walking"}
            line={home > 0 ? "Twigbit is yours. It is sulking, and will not hide in the den until it likes you." : "Twigbit is in the snare. Wren will notice any moment now."}
            note={home > 0 ? undefined : "Tiptoeing home with it. Stay close!"}
          />
        </FightScreen>
      </Phone>
      {a > 0.75 && <V style={{ position: "absolute", left: 960 + hers[0] - 200, width: 400, top: 36, alignItems: "center" }}><Tag s={a} at={0.8} text="Wren's phone" /></V>}
      {a > 0.75 && <V style={{ position: "absolute", left: 960 + mine[0] - 200, width: 400, top: 36, alignItems: "center" }}><Tag s={a} at={0.95} text="Your phone" /></V>}
      {fly && (
        <div style={{ position: "absolute", left: 960 + X, top: 540 + Y, transform: `scale(${0.8 + Math.sin(t * Math.PI) * 0.9})` }}>
          <div style={{ position: "absolute", transform: `rotate(${Math.sin(t * 15) * 26}deg)` }}>
            <Sprite c={TWIGBIT} x={0} y={72} size={270} shadow={0} halo={false} pose={{ frame: HURT }} />
            <Pic src="items/snare-shut.webp" w={150} style={{ position: "absolute", left: -78, top: 0 }} />
          </div>
        </div>
      )}
      <Bursts s={a} unit={1.7} list={[
        { at: 1.72, x: 530, y: 560, cell: 2, power: 330, fall: 200, colors: ["#6fbf4a", "#c9e265"] },
        ...Array.from({ length: 9 }, (_, i): BurstSpec => { const q = (i + 0.5) / 9; const tt = inOut(q); return { at: 1.7 + q * 1.3, x: 530 + 860 * tt, y: 580 - Math.sin(tt * Math.PI) * 390, cell: 5, power: 70, fall: 60, colors: ["#ffd36b", "#ffffff"], n: 7, life: 0.7 }; }),
        { at: 3.0, x: 1390, y: 440, cell: 5, power: 420, colors: ["#ffd36b", "#ffffff"], n: 36 },
      ]} />
      <HangingSign x={1390} title="No server. No internet." body="Phones talk straight to each other over Bluetooth. A creature lives on one phone at a time, so stealing it really moves it." />
      <Snd at={0} name="swap" vol={0.35} />
      <Snd at={0.32} name="card" vol={0.6} />
      <Snd at={LEAD - 0.45} name="swap" vol={0.45} />
      <Snd at={LEAD + 1.35} name="snare_shake" vol={0.6} />
      <Snd at={LEAD + 1.7} name="snare_throw" vol={0.8} />
      <Voice at={LEAD + 1.95} c={TWIGBIT} vol={0.8} />
      <Snd at={LEAD + 3.0} name="arrive" vol={0.9} />
      <Voice at={LEAD + 3.7} c={TWIGBIT} vol={0.6} />
    </Set>
  );
};

const Tag = ({ s, at, text }: { s: number; at: number; text: string }) => (
  <div style={{ transform: `scale(${spring(s, at)})` }}><Board look="dark" radius={18} edge={4} inner={{ padding: "4px 24px 8px" }}><Txt kind="display" size={32} color={C.cream} drop>{text}</Txt></Board></div>
);

// ---------------------------------------------------------------- 4 robbed

const RING = LEAD + 0.1;
const OPEN = RING + 1.65;
const DEFEND = OPEN + 1.75;
const D1 = DEFEND + 1.55;
const D2 = D1 + 2.45;
const D_SNARE = D2 + 3.15;
const ROBBED = robbedActs({ r1: D1, r2: D2, snare: D_SNARE });
const lost = ROBBED[ROBBED.length - 1] as Extract<Act, { t: "snare" }>;
export const RINGS = RING;
export const FIGHT_ON = DEFEND + 0.2;
export const LOST_LAND = snareTimes(lost).land;
export const LOST = snareTimes(lost).end;

export const RobbedBeat = () => {
  const s = useS();
  const split = k(s, DEFEND + 0.25, DEFEND + 0.95, outExpo);
  const at = mix(besides(s, LEFT, CENTRE, CENTRE), LEFT, split);
  const his = mix([1500, 0, 0.95], RIGHT, split);
  const acts: Act[] = [{ at: DEFEND + 0.35, who: "me", t: "enter" }, { at: DEFEND + 0.5, who: "foe", t: "enter" }, ...ROBBED];
  const talk: [number, string][] = [[D1, used(ZEDFOX, "Flame Lick")], [D1 + 1.1, used(HOOTLE, "Gust")], [D1 + 2.2, ""], [D2, used(ZEDFOX, "Wildfire Rush")], [D2 + 1.4, used(HOOTLE, "Razor Gale")], [D2 + 2.5, "The burn stings"]];
  const over = spring(s, LOST + 0.55);
  const buzz = s > RING && s < OPEN ? Math.sin(s * 80) * 1.3 * Math.max(0, Math.sin((s - RING) * 9)) : 0;
  const tapD1 = D1 - 0.3;
  const tapD2 = D2 - 0.3;
  return (
    <Set
      night={k(s, 0.1, 1.2) * 0.62} pan={walk(s, 4)} shake={[[RING, 14], [LOST, 12]]}
      shots={[wideShot(LEAD - 0.3), on(RING + 0.35, 1.5, CENTRE, 195, 370), on(OPEN - 0.2, 1.5, CENTRE, 195, 370), on(OPEN + 0.5, 1.45, CENTRE, 195, 430), on(DEFEND, 1.45, CENTRE, 195, 460), wideShot(DEFEND + 0.8), [LOST - 0.4, 1.05, 0, 0], on(LOST + 0.9, 1.4, LEFT, 195, 420), on(LOST + 2.6, 1.4, LEFT, 195, 420), wideShot(LOST + 3.1)]}
    >
      <Critter c={ZEDFOX} x={1430} size={430} flip from={1.0} to={LEAD - 0.6} side={1} hops={[2.8]} />
      <Phone at={at} turn={buzz} dark={s < OPEN}>
        {s < OPEN ? (
          <LockScreen s={Math.max(0, s - RING)} bell={spring(s, RING)} />
        ) : s < DEFEND + 0.2 ? (
          <>
            <ForestScreen s={s} groups={FIRST} pan={160} snares={2} badge={1} />
            <ThiefAlert s={s} p={spring(s, OPEN + 0.05)} c={HOOTLE} down={held(s, DEFEND)} />
          </>
        ) : (
          <FightScreen s={s} kind="defence" me={HOOTLE} foe={ZEDFOX} foeAlias="Zed" acts={acts} snares={s >= D_SNARE ? 2 : 3} lines={[[DEFEND + 0.5, "Zed is here. Hold on!"], ...talk, ...snareLines(lost, "Zed")]} down={held(s, tapD1) ? 1 : held(s, tapD2) ? 3 : undefined} wait={(s > tapD1 && s < D2 - 0.7) || s > tapD2}>
            <Ending s={s} p={over} title="Stolen!" c={HOOTLE} dim line="Zed got away with Hootle. It is marked now, so go and get it back." button="Back to the forest" tone="wood" />
          </FightScreen>
        )}
        <div style={{ ...fill, backgroundColor: "#fff6dc", opacity: flash(s, DEFEND + 0.2, 0.4, 0.9) }} />
        <Touch s={s} path={[[OPEN - 0.75, 260, 470], [OPEN - 0.12, 210, 330], [OPEN + 0.5, 250, 480], [DEFEND, 262, 568], [DEFEND + 0.2, 262, 580]]} taps={[OPEN - 0.12, DEFEND]} />
        <Touch s={s} path={[[tapD1 - 0.5, 260, 760], [tapD1, 290, 655], [tapD1 + 0.3, 300, 700]]} taps={[tapD1]} />
        <Touch s={s} path={[[tapD2 - 0.5, 270, 780], [tapD2, 292, 722], [tapD2 + 0.3, 300, 750]]} taps={[tapD2]} />
      </Phone>
      {split > 0 && (
        <Phone at={his}>
          <FightScreen s={s} kind="raid" me={ZEDFOX} foe={HOOTLE} foeAlias="Robin" acts={mirrored(acts)} snares={s >= D_SNARE ? 2 : 3} odds={s < D1 + 0.56 ? 0.18 : s < D2 + 0.56 ? 0.294 : 0.552} lines={[[DEFEND + 0.5, "Robin is fighting back!"], ...talk, ...snareLines(lost)]} down={held(s, tapD1 + 0.12) ? 1 : held(s, tapD2 + 0.12) ? 3 : held(s, D_SNARE - 0.2) ? "snare" : undefined} wait={(s > tapD1 + 0.12 && s < D2 - 0.7) || (s > tapD2 + 0.12 && s < D_SNARE - 0.8) || s > D_SNARE - 0.1}>
            <Ending s={s} p={spring(s, LOST + 0.75)} title="Got it!" c={HOOTLE} prize={1} line="Hootle is yours. It is sulking, and will not hide in the den until it likes you." button="Back to the forest" />
          </FightScreen>
          <Touch s={s} path={[[tapD1 - 0.3, 240, 770], [tapD1 + 0.12, 290, 655], [tapD1 + 0.5, 300, 700]]} taps={[tapD1 + 0.12]} />
          <Touch s={s} path={[[tapD2 - 0.3, 240, 790], [tapD2 + 0.12, 292, 722], [tapD2 + 0.5, 300, 750]]} taps={[tapD2 + 0.12]} />
          <Touch s={s} path={[[D_SNARE - 0.75, 240, 740], [D_SNARE - 0.2, 190, 784], [D_SNARE + 0.1, 195, 760]]} taps={[D_SNARE - 0.2]} />
        </Phone>
      )}
      {split > 0 && <V style={{ position: "absolute", left: 960 - 170, width: 340, top: 440, alignItems: "center", opacity: 1 - k(s, LOST + 0.3, LOST + 0.6) }}><Slam at={DEFEND + 1.0} size={120} color={C.amber}>VS</Slam><Tag s={s} at={DEFEND + 1.2} text="live, both sides" /></V>}
      {split > 0 && <V style={{ position: "absolute", left: 960 + at[0] - 200, width: 400, top: 30, alignItems: "center" }}><Tag s={s} at={DEFEND + 0.7} text="Your phone" /></V>}
      {split > 0 && <V style={{ position: "absolute", left: 960 + his[0] - 200, width: 400, top: 30, alignItems: "center" }}><Tag s={s} at={DEFEND + 0.8} text="Zed's phone" /></V>}
      <HangingSign x={1390} title="Oh, it goes both ways" body="Your phone rings even locked in a pocket. Jump in, and you fight the thief yourself, move by move." />
      <Snd at={0} name="swap" vol={0.35} />
      <Snd at={0.32} name="card" vol={0.6} />
      <Voice at={1.6} c={ZEDFOX} vol={0.55} />
      <Snd at={RING} name="raid_alert" vol={0.95} />
      <Snd at={OPEN - 0.12} name="press" />
      <Snd at={DEFEND} name="press" vol={0.8} />
      <Snd at={DEFEND + 0.2} name="swap" vol={0.6} />
      <Voice at={DEFEND + 0.7} c={HOOTLE} vol={0.6} />
      <Snd at={tapD1} name="press" />
      <Snd at={tapD2} name="press" />
      <FightSounds acts={ROBBED} vol={0.6} />
      <Snd at={LOST + 0.5} name="loss" vol={0.75} />
    </Set>
  );
};

// ---------------------------------------------------------------- 5 elements

const L1: Pet[] = [CINDLING, { species: "jackalope", level: 9, rarity: "common" }, { species: "axolotl", level: 9, rarity: "common" }];
const L2: Pet[] = [{ species: "mole", level: 9, rarity: "common" }, { species: "moth", level: 9, rarity: "common" }, { species: "owl", level: 9, rarity: "common" }];

/** When each ring starts. The blow lands 0.16 s after the lunge. */
const RING1 = 3 * BEAT - 0.16;
const RING2 = 6 * BEAT - 0.16;

/** Three in a ring, each knocking over the next. */
const Ring = ({ s, x, y, pets, at, dimTo }: { s: number; x: number; y: number; pets: Pet[]; at: number; dimTo?: [number, number[]] }) => {
  const R = 262;
  const pt = (i: number) => { const t = -Math.PI / 2 + (i * Math.PI * 2) / 3; return [x + Math.cos(t) * R * 1.22, y + Math.sin(t) * R]; };
  return (
    <>
      {pets.map((_, i) => {
        const [a, b] = [pt(i), pt((i + 1) % 3)];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        const p = k(s, at + i * BEAT, at + i * BEAT + 0.25, outExpo);
        const faded = dimTo && s > dimTo[0] && !(dimTo[1].includes(i) && dimTo[1].includes((i + 1) % 3) && i === dimTo[1][0]);
        return (
          <svg key={i} width={1} height={1} style={{ position: "absolute", left: a[0], top: a[1], overflow: "visible", opacity: faded ? 1 - 0.85 * k(s, dimTo[0], dimTo[0] + 0.3) : 1 }}>
            <g transform={`rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI})`}>
              <path d={`M140 0 H${140 + (len - 310) * p}`} stroke={C.ink} strokeWidth={30} strokeLinecap="round" opacity={p} />
              {p > 0.3 && <path d={`M${len - 200} -40 L${len - 144} 0 L${len - 200} 40 Z`} fill={ELEMENT[elementOf(pets[i])].light} stroke={C.ink} strokeWidth={10} strokeLinejoin="round" />}
              <path d={`M140 0 H${140 + (len - 330) * p}`} stroke={ELEMENT[elementOf(pets[i])].light} strokeWidth={15} strokeLinecap="round" opacity={p} />
            </g>
          </svg>
        );
      })}
      {pets.map((c, i) => {
        const [px, py] = pt(i);
        const go = at + i * BEAT;
        const hit = at + ((i + 2) % 3) * BEAT + 0.16;
        const to = pt((i + 1) % 3);
        const flip = to[0] < px;
        const pose: Pose = { frame: idle(s, i) };
        if (s >= go && s < go + 0.45) Object.assign(pose, { frame: attack(s - go), x: Math.sign(to[0] - px) * bump(s, go, 0.45) * 50 });
        if (s >= hit && s < hit + 0.36) Object.assign(pose, { frame: HURT, y: -bump(s, hit, 0.36) * 46, turn: bump(s, hit, 0.36) * 0.22, tint: flash(s, hit, 0.22, 0.8) });
        const p = spring(s, 0.3 + i * 0.08 + (x > 960 ? 0.2 : 0));
        const faded = dimTo && !dimTo[1].includes(i) ? 1 - 0.8 * k(s, dimTo[0], dimTo[0] + 0.3) : 1;
        return (
          <div key={c.species} style={{ opacity: faded }}>
            <div style={{ position: "absolute", left: px, top: py, transform: `scale(${p})` }}>
              <Sprite c={c} x={0} y={118} size={345} flip={flip} pose={pose} halo={false} />
              <ElementBadge element={elementOf(c)} size={84} style={{ position: "absolute", left: flip ? 84 : -176, top: 50 }} />
            </div>
          </div>
        );
      })}
    </>
  );
};

export const ElementsBeat = () => {
  const s = useS();
  const pick = 9 * BEAT - 0.3;
  const hits: BurstSpec[] = [L1, L2].flatMap((pets, r) => pets.map((c, i): BurstSpec => {
    const t = -Math.PI / 2 + (((i + 1) % 3) * Math.PI * 2) / 3;
    const e = ELEMENT[elementOf(c)];
    return { at: (r ? RING2 : RING1) + i * BEAT + 0.16, x: (r ? 1430 : 490) + Math.cos(t) * 320, y: 715 + Math.sin(t) * 262, cell: 5, power: 200, colors: [e.main, e.light], n: 18, life: 0.6 };
  }));
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${1.05 + 0.02 * s})` }}><Glade s={s + 80} pan={2200} night={0.72} /></AbsoluteFill>
      <div style={{ ...fill, backgroundColor: "#07130fa8" }} />
      <Ring s={s} x={490} y={715} pets={L1} at={RING1} dimTo={[pick, []]} />
      <Ring s={s} x={1430} y={715} pets={L2} at={RING2} dimTo={[pick, [1, 2]]} />
      <Bursts s={s} unit={2} list={hits} />
      <HangingSign x={960} y={60} title="Each one beats the next" from={0.1} to={pick - 0.35} width={1080} />
      {s > pick && (
        <AbsoluteFill style={{ alignItems: "center", top: 90 }}>
          <Slam at={pick + 0.3} size={96}>Hootle is wind.</Slam>
          <Slam at={pick + 0.3 + 2 * BEAT} size={96} color={C.glow}>So bring lightning.</Slam>
        </AbsoluteFill>
      )}
      <Snd at={0.15} name="card" vol={0.6} />
      {[...L1, ...L2].map((c, i) => <Snd key={c.species} at={(i < 3 ? RING1 + i * BEAT : RING2 + (i - 3) * BEAT) + 0.16} name={`hit_${elementOf(c)}`} vol={0.55} />)}
      <Voice at={pick + 0.4} c={HOOTLE} vol={0.5} />
      <Snd at={pick + 0.3 + 2 * BEAT} name="hit_lightning" vol={0.7} />
      <Voice at={pick + 0.5 + 2 * BEAT} c={ZIZZLE} vol={0.7} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 6 hatch a plan

const EGG = LEAD + 0.7;
const CRACK = EGG + 0.15;
const PAGE = CRACK + HATCH + 2.35;
const TRAIN = [PAGE + 0.95, PAGE + 1.35, PAGE + 1.75];
export const GROW = PAGE + 2.75;
const BLINK = GROW + 2.3;
const LV9 = { ...ZIZZLE, level: 9, xp: 48, loyalty: 74, training: { ea: 2, spd: 2 } };

export const GrowBeat = () => {
  const s = useS();
  const at = besides(s, RIGHT, CENTRE, CENTRE);
  const fed = TRAIN.filter((t) => s >= t).length;
  const spent = [0, 18, 41, 69][fed];
  const page = k(s, PAGE - 0.05, PAGE + 0.35, outExpo);
  const wide = s >= GROW;
  const flick = [0, 260, 500, 720, 910, 1070, 1200, 1300, 1380, 1450, 1510, 1570, 1630, 1690, 1750, 1810, 1870, 1930, 1990, 2050, 2110, 2170, 2230].filter((t) => (s - GROW) * 1000 >= t).length % 2;
  const grown = s >= BLINK;
  const p = spring(s, BLINK, 14, 7);
  const zap: BurstSpec[] = [{ at: BLINK, x: 960, y: 560, cell: 1, power: 900, fall: 100, colors: ["#ffe14d", "#b18cff"], n: 46, life: 1.2 }, { at: BLINK, x: 960, y: 560, cell: 5, power: 620, colors: ["#ffffff", "#ffd36b"], n: 36 }];
  return (
    <AbsoluteFill>
      {!wide ? (
        <Dive at={GROW - 0.4} len={0.42}>
          <Set shots={[wideShot(LEAD - 0.4), on(EGG - 0.2, 1.5, CENTRE, 110, 470), on(CRACK + 0.3, 1.3, CENTRE, 195, 422), on(PAGE, 1.3, CENTRE, 195, 422), on(PAGE + 0.75, 1.6, CENTRE, 235, 400), on(GROW - 0.75, 1.6, CENTRE, 235, 400), on(GROW - 0.3, 1.5, CENTRE, 195, 420)]} pan={walk(s, 6)}>
            <Critter c={TWIGBIT} x={370} size={350} from={0.4} to={LEAD - 0.5} side={-1} hops={[1.5, 2.6]} />
            <Critter c={PLIPPLE} x={690} y={1005} size={340} from={0.6} to={LEAD - 0.6} side={-1} hops={[2.1]} seed={3} />
            <Audience left={CINDLING} right={TWIGBIT} from={LEAD + 0.3} hops={[EGG + 0.1, CRACK + HATCH + 0.1, CRACK + HATCH + 0.6, ...TRAIN]} />
            <Phone at={at}>
              {s < PAGE + 0.35 && (s < CRACK ? <DenScreen s={s} roaming={[CINDLING, TWIGBIT]} resting={[PEBBLIT, { ...PLIPPLE, starter: false }]} /> : <Hatching t={s - CRACK} c={ZIZZLE} />)}
              {page > 0 && <div style={{ ...fill, zIndex: 72, transform: `translateX(${(1 - page) * 390}px)` }}><CreatureScreen s={s} c={{ ...LV9, training: { ...LV9.training, ea: 2 + fed } }} berries={148 - spent} scroll={keys(s, [PAGE + 0.25, PAGE + 0.75], [0, 420])} down={held(s, ...TRAIN) ? "ea" : undefined} /></div>}
              <Touch s={s} path={[[EGG - 0.7, 200, 560], [EGG, 78, 476], [EGG + 0.15, 90, 500]]} taps={[EGG]} />
              <Touch s={s} path={[[TRAIN[0] - 0.45, 270, 620], [TRAIN[0], 318, 389], [TRAIN[2] + 0.2, 318, 389]]} taps={TRAIN} />
            </Phone>
            <HangingSign x={530} title="Hatch a plan" body="Every new face you meet leaves you an egg. Feed what hatches, train it, and watch it evolve." />
          </Set>
        </Dive>
      ) : (
        <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 46%, #3a5f7a, #1b2350 45%, #0c0f24 85%)", overflow: "hidden" }}>
          {(() => {
            const [jx, jy] = quake(s, BLINK, 24, 0.6);
            const lift = 1 + 0.28 * k(s, GROW + 0.8, BLINK, easeIn);
            return (
              <AbsoluteFill style={{ transform: `translate(${jx}px, ${jy}px) scale(${grown ? 1 + 0.04 * (s - BLINK) : 1})` }}>
                <div style={{ position: "absolute", left: 960, top: 560 }}>
                  {grown && <Rays s={s} size={1900} p={Math.min(1, p)} />}
                  <div style={{ position: "absolute", left: -420, top: -420, width: 840, height: 840, background: "radial-gradient(closest-side, #fff3c4cc, #fff3c400)", opacity: grown ? 0.9 : 0.35 + 0.4 * flick }} />
                </div>
                <Sprite
                  c={grown ? JOLTMOTH : LV9} x={960} y={860} size={grown ? 860 * p : 620 * lift} shadow={0.25} halo={grown}
                  pose={{ frame: idle(s), x: grown ? 0 : Math.sin(s * 95) * 7 * k(s, GROW + 0.6, BLINK, easeIn), tint: grown ? Math.max(0, 1 - (s - BLINK) * 3) : flick * k(s, GROW, GROW + 0.6), hue: "#fffbe6" }}
                />
                <Bursts s={s} unit={3} list={zap} />
              </AbsoluteFill>
            );
          })()}
          <AbsoluteFill style={{ alignItems: "center", top: grown ? 50 : 70 }}>
            {!grown ? <Slam at={GROW + 0.15} size={96}>Zizzle feels odd...</Slam> : (
              <>
                <Slam at={BLINK + 0.3} size={60} color={C.glow}>Zizzle grew into</Slam>
                <Slam at={BLINK + 0.5} size={150}>Joltmoth</Slam>
              </>
            )}
          </AbsoluteFill>
          {grown && <V style={{ position: "absolute", left: 0, right: 0, bottom: 64, alignItems: "center", transform: `scale(${spring(s, BLINK + 0.95)})` }}><Board look="parchment" radius={24} edge={5} inner={{ padding: "12px 38px 16px" }}><Txt kind="bold" size={42} color="#43270f">{SPECIES.moth.lore[1]}</Txt></Board></V>}
          <White at={BLINK} len={0.55} />
        </AbsoluteFill>
      )}
      <White at={GROW} len={0.35} />
      <Snd at={0} name="swap" vol={0.35} />
      <Snd at={0.32} name="card" vol={0.6} />
      <Voice at={1.7} c={PLIPPLE} vol={0.4} />
      <Snd at={EGG} name="press" />
      <Snd at={CRACK + 0.05} name="egg_wobble" vol={0.8} />
      <Snd at={CRACK + HATCH - 0.55} name="egg_hatch" vol={0.85} />
      <Voice at={CRACK + HATCH + 0.5} c={ZIZZLE} vol={0.8} />
      {TRAIN.map((t) => <Snd key={t} at={t} name="coins" vol={0.6} />)}
      <Snd at={BLINK - 1.55} name="evolve" vol={0.95} />
      <Voice at={BLINK + 0.5} c={JOLTMOTH} vol={0.85} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- 7 take it back

export const WantedBeat = () => {
  const s = useS();
  const p = k(s, 0.1, 0.32, easeIn);
  const [jx, jy] = quake(s, 0.32, 22, 0.5);
  const heat = 34 + 30 * k(s, 1.0, 1.6);
  const stamp = k(s, 1.75, 1.93, easeIn);
  const [kx, ky] = quake(s, 1.93, 14, 0.4);
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${1.08 + 0.02 * s})` }}><Glade s={s + 60} pan={2900} night={0.55} /></AbsoluteFill>
      <AbsoluteFill style={{ transform: `translate(${jx + kx}px, ${jy + ky}px)` }}>
        <div style={{ position: "absolute", left: 560 - 310, top: 80, transform: `scale(${2.4 - 1.4 * p}) rotate(${-14 + 10 * p}deg)`, opacity: Math.min(1, p * 2) }}>
          <Board look="parchment" radius={12} edge={6} nails style={{ width: 620 }} inner={{ alignItems: "center", padding: "20px 40px 36px", gap: 8 }}>
            <Chunky size={112} color="#d8432b">WANTED</Chunky>
            <Face c={ZEDFOX} size={380} badge={false} />
            <Txt kind="display" size={84} style={{ marginTop: 10 }}>Zed</Txt>
            <Txt kind="bold" size={36} center color={C.inkSoft}>for making off with one (1) Hootle</Txt>
          </Board>
          {stamp > 0 && <div style={{ position: "absolute", right: -70, top: 420, transform: `rotate(-14deg) scale(${3 - 2 * stamp})`, opacity: stamp, border: "9px solid #b8321a", borderRadius: 18, padding: "2px 26px 8px", color: "#b8321a", backgroundColor: "#f4e6c1ee", fontFamily: "Skranji-Bold", fontSize: 74 }}>Too hot</div>}
        </div>
        <V style={{ position: "absolute", left: 1010, top: 330, width: 800, gap: 34, alignItems: "center" }}>
          <Slam at={0.55} size={94}>Stealing makes</Slam>
          <Slam at={0.8} size={94} color={C.amber} style={{ marginTop: -34 }}>you hot</Slam>
          <div style={{ transform: `scale(${spring(s, 0.95)})` }}>
            <Board look="dark" radius={30} edge={5} inner={{ ...row, gap: 20, padding: "16px 34px" }}>
              <Art name="heat" size={84} style={{ transform: `scale(${1 + 0.08 * Math.sin(s * 9)})` }} />
              <Bar value={heat / 100} color="#d8432b" light="#ffb545" height={38} style={{ width: 380 }} />
              <Txt kind="display" size={54} color={heat >= 50 ? "#ffb545" : C.cream} drop style={{ width: 80 }}>{Math.round(heat)}</Txt>
            </Board>
          </div>
          <V style={{ transform: `scale(${spring(s, 1.45)})` }}><Txt kind="bold" size={42} color={C.cream} drop center>At 50, everybody can see it.</Txt></V>
        </V>
      </AbsoluteFill>
      <Snd at={0.3} name="hit" vol={0.9} />
      <Snd at={0.32} name="hit_earth" vol={0.6} />
      <Snd at={1.0} name="burn" vol={0.7} />
      <Snd at={1.92} name="crit" vol={0.55} />
      <Voice at={2.05} c={ZEDFOX} vol={0.6} />
    </AbsoluteFill>
  );
};

const ZEDS = clearing([ZED_WANTED, OLD_BRAM]);
const MASK = LEAD + 1.0;
const TAKE = MASK + 1.9;
const RAID = TAKE + 0.55;
const Q1 = RAID + 0.35;
const Q2 = Q1 + 2.35;
const Q_SNARE = Q2 + 3.4;
const BACK = revengeActs({ r1: Q1, r2: Q2, snare: Q_SNARE }, 1.7);
const back = BACK[BACK.length - 1] as Extract<Act, { t: "snare" }>;
export const BACK_AT = RAID;
export const BACK_LAND = snareTimes(back).land;
export const BACK_END = snareTimes(back).end;
/** The flash into the reunion. */
export const PARTY = BACK_END + 1.05;

export const RevengeBeat = () => {
  const s = useS();
  const at = besides(s, LEFT, CENTRE, CENTRE);
  const [tx, ty] = spotOf(ZEDS, "Zed", "owl", WREN_PAN);
  const zap = Q2 + 0.56 * 1.7;
  const lines: [number, string][] = [[Q1, used(JOLTMOTH, "Glare Dust")], [Q1 + 0.95, used(HOOTLE, "Gust")], [Q1 + 2.0, ""], [Q2, used(JOLTMOTH, "Arc Zap")], [zap + 1.5, used(HOOTLE, "Peck")], ...snareLines(back)];
  const hug = BACK_END + 1.35;
  return (
    <AbsoluteFill>
      {s < RAID ? (
        <Dive at={RAID - 0.4} len={0.42}>
          <Set shots={[wideShot(LEAD - 0.4), on(MASK - 0.2, 1.5, CENTRE, 195, 590), on(MASK + 0.6, 1.5, CENTRE, 195, 420), on(TAKE, 1.5, CENTRE, 195, 500), on(RAID, 1.6, CENTRE, 195, 420)]} pan={walk(s, 7)}>
            <Critter c={JOLTMOTH} x={1420} y={960} size={460} flip from={0.4} to={LEAD - 0.5} side={1} hops={[1.6, 2.8]} />
            <Audience left={CINDLING} right={TWIGBIT} from={LEAD + 0.2} hops={[MASK + 0.2, TAKE]} />
            <Phone at={at}>
              <ForestScreen s={s} groups={ZEDS} pan={WREN_PAN} heat={30} snares={3} berries={79} />
              <WildCard s={s} p={spring(s, MASK + 0.15)} trainer={ZED_WANTED} wild={ZED_WANTED.creatures[1]} line="It was yours. Go and get it." down={held(s, TAKE)} />
              <Touch s={s} path={[[MASK - 0.8, 300, 700], [MASK, tx, ty], [MASK + 0.7, 220, 560], [TAKE, 262, 637], [TAKE + 0.15, 262, 645]]} taps={[MASK, TAKE]} />
            </Phone>
            <HangingSign x={1390} title="Take it back" body="A thief can't hide what it stole. Look for the red mask, and steal it home." />
          </Set>
        </Dive>
      ) : (
        <>
          <Big s={s} me={JOLTMOTH} foe={HOOTLE_GONE} foeAlias="Zed" acts={BACK} lines={lines} from={RAID} />
          {s > hug - 0.3 && <Reunion s={s - hug + 0.3} />}
        </>
      )}
      <White at={RAID} len={0.35} />
      <White at={hug - 0.3} len={0.4} />
      <Snd at={0} name="swap" vol={0.35} />
      <Snd at={0.32} name="card" vol={0.6} />
      <Voice at={1.7} c={JOLTMOTH} vol={0.6} />
      <Snd at={MASK} name="press" />
      <Snd at={MASK + 0.12} name="card" />
      <Voice at={MASK + 0.7} c={HOOTLE} vol={0.6} />
      <Snd at={TAKE} name="press" vol={0.8} />
      <Snd at={RAID - 0.35} name="snare_throw" vol={0.6} />
      <FightSounds acts={BACK} vol={0.72} />
      <Snd at={hug - 0.25} name="arrive" vol={0.9} />
      <Voice at={hug + 0.35} c={HOOTLE} vol={0.8} />
      <Voice at={hug + 0.75} c={CINDLING} vol={0.45} />
      <Voice at={hug + 1.0} c={TWIGBIT} vol={0.45} />
    </AbsoluteFill>
  );
};

/** Everybody jumps on Hootle. */
const Reunion = ({ s }: { s: number }) => {
  const crowd: [Pet, number, number, number, 1 | -1][] = [[JOLTMOTH, 1440, 900, 480, 1], [CINDLING, 540, 955, 400, -1], [TWIGBIT, 1290, 1010, 340, 1], [PEBBLIT, 250, 1010, 320, -1], [PLIPPLE, 1700, 1015, 340, 1]];
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `scale(${1.02 + 0.02 * s})` }}>
        <Glade s={s + 20} pan={3400}>
          <div style={{ position: "absolute", left: 930, top: 720 }}><Rays s={s} size={1500} /></div>
          {crowd.map(([c, x, y, size, side], i) => {
            const p = k(s, 0.15 + i * 0.1, 0.75 + i * 0.1, outExpo);
            return <Sprite key={c.species} c={c} x={x + side * (1 - p) * 900} y={y} size={size} flip={side > 0} halo={false} pose={{ ...hop(s, size, 0.35 + i * 0.1, 1.0 + i * 0.11, 1.5 + i * 0.09, 2.1 + i * 0.1, 2.7 + i * 0.12), frame: idle(s, i) }} />;
          })}
          <Sprite c={HOOTLE} x={930} y={980} size={500 * Math.min(1.1, spring(s, 0.05, 14, 7))} pose={{ ...hop(s, 500, 0.8, 1.25, 2.2), frame: idle(s) }} />
        </Glade>
        <Hearts s={s} />
      </AbsoluteFill>
      <V style={{ position: "absolute", left: 0, right: 0, top: 110, alignItems: "center", transform: `scale(${spring(s, 0.55)})` }}>
        <Board look="parchment" radius={28} edge={5} inner={{ padding: "18px 48px 24px" }}><Txt kind="display" size={54} center>Hootle is home again,<br />and very pleased to see you.</Txt></Board>
      </V>
    </AbsoluteFill>
  );
};

const Hearts = ({ s }: { s: number }) => (
  <>
    {Array.from({ length: 14 }, (_, i) => {
      const t = (s - 0.4 - i * 0.16) / 1.8;
      return t > 0 && t < 1 ? <Art key={i} name="heart" size={46 + (i % 3) * 22} style={{ position: "absolute", left: 660 + ((i * 197) % 540) + Math.sin(t * 6 + i) * 26, top: 760 - t * 430, opacity: 1 - t * t, transform: `scale(${Math.min(1, t * 6)})` }} /> : null;
    })}
  </>
);

// ---------------------------------------------------------------- 8 the bubble

export const BubbleBeat = () => {
  const s = useS();
  const up = spring(s, 1.05, 13, 6);
  const HIT = 3.02;
  const sneak = keys(s, [1.4, 1.75, 1.9, 2.2, 2.35, 2.62], [2200, 1890, 1890, 1690, 1690, 1530], linear);
  const jump = k(s, 2.72, HIT, easeIn);
  const off = k(s, HIT, HIT + 0.95, linear);
  const bob = Math.exp(-5 * Math.max(0, s - HIT)) * Math.sin(Math.max(0, s - HIT) * 34);
  const fox: Pose = s < 2.72 ? { frame: idle(s), sy: 0.9 + 0.06 * Math.sin(s * 18) } : s < HIT ? { frame: attack((s - 2.72) * 1.4), y: -150 * Math.sin(jump * Math.PI * 0.6) } : { frame: HURT, turn: off * 17 };
  const fx = s < HIT ? sneak - jump * 330 : 1200 + off * 1050;
  const fy = s < HIT ? 955 : 820 - off * 900;
  const [jx, jy] = quake(s, HIT, 20, 0.45);
  const pals: [Pet, number, number][] = [[CINDLING, 430, 370], [TWIGBIT, 660, 330]];
  return (
    <AbsoluteFill style={{ overflow: "hidden" }}>
      <AbsoluteFill style={{ transform: `translate(${jx}px, ${jy}px) scale(${1.03 + 0.012 * s})` }}>
        <Glade s={s + 100} pan={4100} night={0.28}>
          {pals.map(([c, x, size], i) => <Sprite key={c.species} c={c} x={x} y={975 + i * 20} size={size} halo={false} pose={{ ...hop(s, size, 0.5 + i * 0.2, HIT + 0.35 + i * 0.12, HIT + 0.85 + i * 0.1, HIT + 1.4 + i * 0.13), frame: idle(s, i) }} />)}
          <Sprite c={HOOTLE} x={985} y={965} size={430} pose={{ ...hop(s, 430, HIT + 0.55, HIT + 1.1), frame: idle(s) }} />
          <div style={{ position: "absolute", left: 985, top: 965, transform: `scale(${1 - bob * 0.16}, ${1 + bob * 0.12})`, transformOrigin: "0 -160px" }}>{up > 0 && <BubbleShell size={500} s={s * 1.6} p={up} />}</div>
        </Glade>
        {off < 1 && <Sprite c={ZEDFOX} x={fx} y={fy} size={450 * (1 - off * 0.8)} flip halo={false} shadow={s < HIT ? 0.3 : 0} pose={fox} />}
        <Bursts s={s} unit={2.4} list={[{ at: HIT, x: 1230, y: 760, cell: 5, power: 420, colors: ["#ffffff", "#a4ecf2"], n: 30 }, { at: HIT + 0.95, x: 1870, y: 40, cell: 5, power: 130, colors: ["#ffffff", "#ffd36b"], n: 12, life: 0.7 }]} />
        {s > HIT && s < HIT + 0.7 && <div style={{ position: "absolute", left: 1230, top: 440 }}><Slam at={HIT} to={HIT + 0.55} size={150} color="#a4ecf2">BOING!</Slam></div>}
      </AbsoluteFill>
      <HangingSign x={960} y={56} title="Sleep easy" body="Blow a bubble to keep thieves out. Tuck the rest up in your den." from={0.05} to={4.95} width={900} />
      <Snd at={0.1} name="card" vol={0.6} />
      <Snd at={1.05} name="bubble" vol={0.95} />
      <Voice at={1.8} c={ZEDFOX} vol={0.35} />
      <Snd at={2.72} name="miss" vol={0.6} />
      <Snd at={HIT} name="snare_break" vol={0.6} />
      <Snd at={HIT} name="bubble" vol={0.9} />
      <Voice at={HIT + 0.08} c={ZEDFOX} vol={0.8} />
      <Voice at={HIT + 0.75} c={HOOTLE} vol={0.55} />
      <Voice at={HIT + 1.0} c={CINDLING} vol={0.45} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------- close

const GANG: Pet[] = (["mole", "axolotl", "fox", "owl", "jackalope", "moth"] as const).map((species) => ({ species, level: 25, rarity: "common" }));
export const LOGO = 4.35;
/** Four bars after the logo the music ends on one last hit, just as the lights go out. */
const HEIST = 9.97;
export const CLOSE = 13.8;

export const Close = () => {
  const s = useS();
  const [jx, jy] = quake(s, LOGO + 0.4, 24, 0.6);
  const logo = spring(s, LOGO + 0.12, 15, 8);
  const dusk = s < LOGO ? 0.8 : 0.8 - 0.62 * k(s, LOGO, LOGO + 0.4);
  const run = keys(s, [HEIST, HEIST + 0.55, HEIST + 0.85, HEIST + 1.6], [2250, 1400, 1400, -700], inOut);
  const grab = s >= HEIST + 0.85;
  const carried = grab ? run - 1400 : 0;
  const end = k(s, HEIST + 1.5, HEIST + 2.0);
  return (
    <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#04080a" }}>
      <AbsoluteFill style={{ transform: `translate(${jx}px, ${jy}px) scale(${1.02 + 0.004 * s})` }}>
        <Glade s={s + 150} pan={4700 + s * 14} night={dusk} />
        {GANG.map((c, i) => {
          const at = LOGO + 0.25 + i * 0.08;
          const p = spring(s, at, 13, 9);
          const size = [410, 390, 400, 410, 390, 420][i];
          return s > at ? <Sprite key={c.species} c={c} x={235 + i * 290} y={1010 + (1 - p) * 520} size={size} flip={i > 2} halo={false} pose={{ ...hop(s, size, 6.3 + i * 0.12, 7.7 + ((i * 5) % 6) * 0.12, HEIST + 0.95 + i * 0.05), frame: idle(s, i) }} /> : null;
        })}
        {s > LOGO && (
          <div style={{ position: "absolute", left: 960, top: 262 }}>
            <Rays s={s} size={1700} p={k(s, LOGO + 0.3, LOGO + 1)} />
            <div style={{ position: "absolute", left: -520, top: -228, transform: `translateY(${(1 - logo) * -820}px)` }}><Pic src="ui/logo.webp" w={1040} h={437} /></div>
          </div>
        )}
        <Bursts s={s} unit={2.6} list={[{ at: LOGO + 0.34, x: 960, y: 480, cell: 2, power: 900, fall: 420, colors: ["#6fbf4a", "#c9e265"], n: 60, life: 1.7 }]} />
        <V style={{ position: "absolute", left: 0, right: 0, top: 472, alignItems: "center" }}>
          <div style={{ transform: `scale(${spring(s, LOGO + 1.2)})` }}><Board look="parchment" radius={24} edge={5} inner={{ padding: "12px 38px 16px" }}><Txt kind="display" size={42} color="#43270f">iPhone and Android, over Bluetooth</Txt></Board></div>
        </V>
        <V style={{ position: "absolute", left: 0, right: 0, top: 568, alignItems: "center", transform: `translate(${carried}px, ${grab ? -14 * Math.abs(Math.sin(s * 16)) + 150 * k(s, HEIST + 0.85, HEIST + 1.0) : 0}px) rotate(${grab ? -5 : 0}deg)` }}>
          <div style={{ transform: `scale(${spring(s, LOGO + 1.75)})` }}><Board look="dark" radius={20} edge={5} inner={{ padding: "8px 30px 13px" }}><Txt kind="display" size={36} color={C.cream} drop>Built on Offline Protocol</Txt></Board></div>
        </V>
        {s > HEIST && <Sprite c={CINDLING} x={run - 40} y={975} size={460} flip halo={false} pose={{ frame: grab ? attack(0.35) : idle(s * 2), y: -Math.abs(Math.sin(s * 14)) * (s > HEIST + 0.55 && !grab ? 0 : 46) }} />}
      </AbsoluteFill>
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", gap: 10 }}>
        <Slam at={0.45} to={LOGO - 0.35} size={128}>Keep your friends close.</Slam>
        <div style={{ display: "flex", gap: 34 }}>
          <Slam at={1.75} to={LOGO - 0.35} size={128}>Their Snatchlings,</Slam>
          <Slam at={2.65} to={LOGO - 0.35} size={128} color={C.glow}>closer.</Slam>
        </div>
      </AbsoluteFill>
      <White at={LOGO} len={0.4} />
      <AbsoluteFill style={{ backgroundColor: "#04080a", opacity: end }} />
      {end > 0.6 && (
        <div style={{ position: "absolute", left: 960 - 62, top: 540 }}>
          {[0, 1].map((i) => <div key={i} style={{ position: "absolute", left: i * 124, transform: i ? "scaleX(-1)" : undefined }}><Eye w={96} color="#ffb23e" open={spring(s, HEIST + 1.95, 18, 13) * (1 - bump(s, HEIST + 2.35, 0.16)) * (1 - k(s, CLOSE - 0.2, CLOSE - 0.08))} /></div>)}
        </div>
      )}
      <Voice at={2.75} c={CINDLING} vol={0.5} />
      <Snd at={LOGO} name="crit" vol={0.6} />
      <Snd at={LOGO + 0.36} name="hit_earth" vol={0.8} />
      {GANG.map((c, i) => <Voice key={c.species} at={LOGO + 0.7 + i * 0.15} c={c} vol={0.36} />)}
      <Snd at={HEIST} name="swap" vol={0.5} />
      <Snd at={HEIST + 0.85} name="snare_throw" vol={0.75} />
      <Voice at={HEIST + 0.95} c={CINDLING} vol={0.8} />
      <Snd at={HEIST + 2.0} name="snare_shake" vol={0.35} />
      <Voice at={HEIST + 2.4} c={CINDLING} vol={0.35} />
    </AbsoluteFill>
  );
};

