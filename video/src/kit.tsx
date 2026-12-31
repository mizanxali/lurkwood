import type { CSSProperties, ReactNode } from "react";
import { useEffect, useId, useState } from "react";
import { Img, staticFile, useDelayRender } from "remotion";
import { elementOf, formOf } from "../../src/core/creature";
import type { Element } from "../../src/core/elements";
import type { Rarity, SpeciesId } from "../../src/core/species";
import parchmentTex from "../../src/ui/art/tex/parchment.webp";
import woodTex from "../../src/ui/art/tex/wood.webp";
import greenBtn from "../../src/ui/art/tint/button-green.webp";
import paperBtn from "../../src/ui/art/tint/button-paper.webp";
import redBtn from "../../src/ui/art/tint/button-red.webp";
import { ICONS, type IconName, type Part } from "./icons";
import { C, F, RARITY_COLOR } from "./theme";

/** The app's kit (src/ui/kit), rebuilt for the web with the same art and numbers. */

// ---------------------------------------------------------------- a View

type RN = CSSProperties & { paddingHorizontal?: number; paddingVertical?: number };
const web = ({ paddingHorizontal: h, paddingVertical: v, ...s }: RN): CSSProperties => ({
  ...(h !== undefined && { paddingLeft: h, paddingRight: h }),
  ...(v !== undefined && { paddingTop: v, paddingBottom: v }),
  ...s,
});

/** A div that lays out like a React Native View. */
export const V = ({ style = {}, children }: { style?: RN; children?: ReactNode }) => (
  <div style={{ display: "flex", flexDirection: "column", boxSizing: "border-box", position: "relative", flexShrink: 0, minWidth: 0, ...web(style) }}>{children}</div>
);
export const row: CSSProperties = { display: "flex", flexDirection: "row", alignItems: "center" };
export const fill: CSSProperties = { position: "absolute", inset: 0 };

// ---------------------------------------------------------------- pictures

const FRAMES = { panel: staticFile("ui/panel.webp"), wood: staticFile("ui/button.webp"), gold: staticFile("ui/button-gold.webp"), green: greenBtn, red: redBtn, paper: paperBtn };
export type Hue = keyof typeof FRAMES;
const UNDER: Record<Hue, string> = { panel: "#f4e6c1", wood: "#946038", gold: "#ffb22e", green: "#4fa23f", red: "#c93b2c", paper: "#e6d3a1" };
const held: HTMLImageElement[] = [];

/** Frames and grain are CSS images, which Remotion does not wait for by itself. */
export const Preload = () => {
  const { delayRender, continueRender } = useDelayRender();
  const [handle] = useState(() => delayRender("Frames and textures"));
  useEffect(() => {
    Promise.all(
      [...Object.values(FRAMES), woodTex, parchmentTex].map((src) => {
        const i = new Image();
        i.src = src;
        held.push(i);
        return i.decode();
      }),
    ).then(() => continueRender(handle));
  }, [handle, continueRender]);
  return null;
};

export const Pic = ({ src, w, h = w, style }: { src: string; w: number; h?: number; style?: CSSProperties }) => (
  <Img src={staticFile(src)} style={{ width: w, height: h, objectFit: "contain", display: "block", flexShrink: 0, ...style }} />
);

const Sign = ({ name, size, style }: { name: IconName; size: number; style?: CSSProperties }) => {
  const id = useId().replace(/\W/g, "");
  const parts = ICONS[name] as Part[];
  return (
    <svg width={size} height={size} viewBox="-2 -2 28 28" style={{ display: "block", flexShrink: 0, overflow: "visible", ...style }}>
      <defs>
        {parts.map((p, i) => (
          <linearGradient key={i} id={`${id}${i}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={p.top} />
            <stop offset="1" stopColor={p.bottom ?? p.top} />
          </linearGradient>
        ))}
      </defs>
      {parts.map((p, i) => (
        <path key={`o${i}`} d={p.d} fill="none" stroke={C.ink} strokeWidth={(p.line ?? 0) + 2.8} strokeLinecap="round" strokeLinejoin="round" />
      ))}
      {parts.map((p, i) =>
        p.line ? (
          <path key={i} d={p.d} fill="none" stroke={p.top} strokeWidth={p.line} strokeLinecap="round" strokeLinejoin="round" />
        ) : (
          <path key={i} d={p.d} fill={`url(#${id}${i})`} />
        ),
      )}
    </svg>
  );
};

/** An inked sign, or a painted item. */
export const Art = ({ name, size, dim, style }: { name: string; size: number; dim?: boolean; style?: CSSProperties }) => {
  const s = { opacity: dim ? 0.4 : 1, ...style };
  return name in ICONS ? <Sign name={name as IconName} size={size} style={s} /> : <Pic src={`items/${name}.webp`} w={size} style={s} />;
};

// ---------------------------------------------------------------- lettering

export const Txt = ({ children, kind = "body", size = 16, color = C.ink, center, drop, style }: {
  children: ReactNode; kind?: keyof typeof F; size?: number; color?: string; center?: boolean; drop?: boolean; style?: CSSProperties;
}) => (
  <div
    style={{
      fontFamily: F[kind], fontSize: size, color, lineHeight: `${Math.round(size * (kind === "display" ? 1.28 : 1.24))}px`,
      fontVariantNumeric: kind === "display" ? undefined : "lining-nums tabular-nums", textAlign: center ? "center" : undefined,
      textShadow: drop ? `0 ${size * 0.09}px ${size * 0.06}px rgba(24,10,4,0.85)` : undefined, minWidth: 0, ...style,
    }}
  >
    {children}
  </div>
);

/** Chunky outlined lettering, thicker underneath. */
export const Chunky = ({ children, size, color = C.cream, thick = Math.max(1.6, size * 0.07), style }: {
  children: ReactNode; size: number; color?: string; thick?: number; style?: CSSProperties;
}) => (
  <div
    style={{
      fontFamily: F.display, fontSize: size, lineHeight: 1.22, color, textAlign: "center", whiteSpace: "nowrap",
      WebkitTextStroke: `${thick * 2}px ${C.ink}`, paintOrder: "stroke fill", filter: `drop-shadow(0 ${thick * 1.1}px 0 ${C.ink})`, ...style,
    }}
  >
    {children}
  </div>
);

// ---------------------------------------------------------------- boards and buttons

const LOOK = {
  wood: { from: "#b5793f", to: "#7d4c29", edge: C.ink, lit: "rgba(255,222,160,0.55)", low: "rgba(40,16,6,0.5)", tex: woodTex, alpha: 0.5 },
  dark: { from: "#6d4526", to: "#452a18", edge: C.ink, lit: "rgba(255,206,140,0.28)", low: "rgba(20,8,2,0.55)", tex: woodTex, alpha: 0.55 },
  parchment: { from: "#fbf0d2", to: "#ecd9a8", edge: "#6b4424", lit: "rgba(255,255,255,0.8)", low: "rgba(150,100,40,0.35)", tex: parchmentTex, alpha: 0.7 },
};

export const Board = ({ look = "wood", radius = 18, edge = 3, nails, flat, style, inner, children }: {
  look?: keyof typeof LOOK; radius?: number; edge?: number; nails?: boolean; flat?: boolean; style?: RN; inner?: RN; children?: ReactNode;
}) => {
  const l = LOOK[look];
  const r = Math.max(0, radius - edge);
  const nail = (at: CSSProperties) => (
    <div style={{ position: "absolute", width: 22, height: 22, borderRadius: 11, border: `3px solid ${C.ink}`, boxSizing: "border-box", backgroundImage: "linear-gradient(150deg, #ffe6a0, #a8681f)", ...at }} />
  );
  return (
    <V style={{ borderRadius: radius, border: `${edge}px solid ${l.edge}`, backgroundColor: l.to, boxShadow: flat ? undefined : "0 5px 0 rgba(18,8,3,0.55), 0 9px 16px rgba(10,6,2,0.35)", ...style }}>
      <div style={{ ...fill, borderRadius: r, overflow: "hidden", backgroundImage: `linear-gradient(180deg, ${l.from}, ${l.to})` }}>
        {/* eslint-disable-next-line @remotion/no-background-image -- it has to repeat, and Preload has it decoded */}
        <div style={{ ...fill, opacity: l.alpha, backgroundImage: `url(${l.tex})` }} />
      </div>
      <div style={{ ...fill, borderRadius: r, boxShadow: `inset 0 2px 0 ${l.lit}, inset 0 -4px 0 ${l.low}` }} />
      {nails && [{ top: 16, left: 16 }, { top: 16, right: 16 }, { bottom: 18, left: 16 }, { bottom: 18, right: 16 }].map((at, i) => <div key={i}>{nail(at)}</div>)}
      <V style={inner}>{children}</V>
    </V>
  );
};

/** A painted frame that stretches in the middle and keeps its corners. */
export const Nine = ({ name, scale = 1 / 3 }: { name: Hue; scale?: number }) => {
  const cut = name === "panel" ? 96 : 56;
  const frame = <div style={{ ...fill, boxSizing: "border-box", borderStyle: "solid", borderColor: "transparent", borderWidth: cut * scale, borderImage: `url(${FRAMES[name]}) ${cut} fill / ${cut * scale}px stretch` }} />;
  // Scaled, the nine pieces part by a hair. The same colour behind them hides it.
  return (
    <>
      <div style={{ position: "absolute", inset: name === "panel" ? 17 : 26 * scale, bottom: name === "panel" ? 17 : 34 * scale, borderRadius: 8, backgroundColor: UNDER[name] }} />
      {frame}
    </>
  );
};

export const Btn = ({ label, icon, hue = "gold", size = "normal", disabled, down, tight, style, extra }: {
  /** Less room at the sides, for three in a row. */ tight?: boolean; label?: string; icon?: string; hue?: Exclude<Hue, "panel">; size?: "small" | "normal" | "big"; disabled?: boolean; down?: boolean; style?: RN; extra?: ReactNode;
}) => {
  const height = size === "big" ? 62 : size === "small" ? 44 : 54;
  const font = size === "big" ? 24 : size === "small" ? 17 : tight ? 18 : 20;
  const dark = !disabled && (hue === "gold" || hue === "paper");
  return (
    <V style={{ height, minWidth: height + 4, opacity: disabled ? 0.68 : 1, ...style }}>
      <V style={{ ...row, flex: 1, justifyContent: "center", gap: tight ? 4 : 7, paddingHorizontal: tight ? 8 : 14, paddingBottom: 6, transform: down ? "translateY(3px) scale(1.02, 0.93)" : undefined, filter: down ? "brightness(1.12)" : undefined }}>
        <Nine name={disabled ? "wood" : hue} scale={height / 162} />
        {icon && <Art name={icon} size={label ? font * 1.35 : height * 0.56} style={{ position: "relative" }} />}
        {label && <Txt kind="display" size={font} color={dark ? "#4a2208" : C.cream} drop={!dark} style={{ whiteSpace: "nowrap", position: "relative" }}>{label}</Txt>}
        {extra}
      </V>
    </V>
  );
};

export const hpColor = (part: number): [string, string] =>
  part > 0.5 ? ["#58b13c", "#b6e264"] : part > 0.22 ? ["#e89a1f", "#ffd96b"] : ["#d23a24", "#ff8d62"];

export const Bar = ({ value, ghost = 0, color, light = color, height = 12, style }: { value: number; ghost?: number; color: string; light?: string; height?: number; style?: CSSProperties }) => (
  <div style={{ position: "relative", height, borderRadius: height / 2, backgroundColor: "#24130b", border: `2px solid ${C.ink}`, boxSizing: "border-box", overflow: "hidden", ...style }}>
    <div style={{ ...fill, right: "auto", width: `${ghost * 100}%`, backgroundColor: "#fff1c9", borderRadius: height / 2 }} />
    <div style={{ ...fill, right: "auto", width: `${value * 100}%`, backgroundImage: `linear-gradient(180deg, ${light}, ${color} 60%)`, borderRadius: height / 2 }} />
  </div>
);

/** A board in the middle of a darkened screen. `p` is how far it has popped in. */
export const Popup = ({ title, p, children, footer, dim = 0.62, close = true }: { title: string; p: number; children: ReactNode; footer?: ReactNode; dim?: number; close?: boolean }) =>
  p <= 0 ? null : (
    <div style={{ ...fill, zIndex: 50, display: "flex", alignItems: "center", justifyContent: "center" }}>
      <div style={{ ...fill, backgroundColor: `rgba(8,18,14,${dim * Math.min(1, p)})` }} />
      <V style={{ width: 354, transform: `scale(${0.4 + 0.6 * p})`, opacity: Math.min(1, p * 2.5) }}>
        <V style={{ padding: 19 }}>
          <Nine name="panel" />
          <V style={{ padding: 10, paddingTop: 22 }}>{children}</V>
          {footer && <V style={{ ...row, gap: 8, padding: "6px 6px 4px" }}>{footer}</V>}
        </V>
        <V style={{ position: "absolute", top: -28, left: 0, right: 0, alignItems: "center" }}><Ribbon>{title}</Ribbon></V>
        {close && <Btn icon="close" hue="red" size="small" style={{ position: "absolute", top: -16, right: -8 }} />}
      </V>
    </div>
  );

export const Ribbon = ({ children }: { children: string }) => (
  <Board radius={14} inner={{ paddingHorizontal: 16, paddingVertical: 4 }}><Chunky size={24}>{children}</Chunky></Board>
);

// ---------------------------------------------------------------- creatures

export const RarityTag = ({ rarity, size = 13 }: { rarity: Rarity; size?: number }) => (
  <V style={{ alignSelf: "center", borderRadius: 9, border: `2px solid ${C.ink}`, padding: "1px 8px", backgroundColor: RARITY_COLOR[rarity] }}>
    <Txt kind="display" size={size} color={rarity === "common" ? C.ink : C.cream} drop={rarity !== "common"}>{rarity[0].toUpperCase() + rarity.slice(1)}</Txt>
  </V>
);

export const ElementBadge = ({ element, size = 28, style }: { element: Element; size?: number; style?: CSSProperties }) => <Art name={`element-${element}`} size={size} style={style} />;

export interface Pet {
  species: SpeciesId;
  level: number;
  rarity: Rarity;
}

export const Face = ({ c, size, flip, dim, badge = true }: { c: Pet; size: number; flip?: boolean; dim?: boolean; badge?: boolean }) => (
  <V style={{ width: size, height: size, borderRadius: size * 0.2, border: `2.5px solid ${C.ink}`, alignItems: "center", justifyContent: "flex-end", opacity: dim ? 0.5 : 1 }}>
    <div style={{ ...fill, boxSizing: "border-box", borderRadius: size * 0.16, border: `${Math.max(2.5, size * 0.045)}px solid ${RARITY_COLOR[c.rarity]}`, backgroundImage: "linear-gradient(180deg, #a9cf86, #3f7a4a)" }} />
    <Pic src={`portraits/${c.species}-${formOf(c.level) + 1}.webp`} w={size * 0.88} style={{ position: "relative", scale: flip ? "-1 1" : undefined }} />
    {badge && <ElementBadge element={elementOf(c)} size={size * 0.32} style={{ position: "absolute", right: -7, bottom: -7 }} />}
  </V>
);

const COLS = 6;
export const GROUND = 416 / 448;
const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);

export interface Pose {
  x?: number;
  y?: number;
  turn?: number;
  sx?: number;
  sy?: number;
  alpha?: number;
  /** How much of `hue` covers it, 0 to 1. */
  tint?: number;
  hue?: string;
  frame?: number;
}

/** The idle loop's frame at a time. `seed` keeps a crowd from breathing in step. */
export const idle = (s: number, seed = 0) => Math.floor(s * 12 + seed * 5) % 12;
export const attack = (t: number) => 12 + Math.max(0, Math.min(7, Math.floor(t * 16)));
export const HURT = 20;

/** One creature standing on (x, y). Everything it does comes in through `pose`. */
export const Sprite = ({ c, x, y, size, flip, pose = {}, halo = true, shadow = 0.34, children }: {
  c: Pet; x: number; y: number; size: number; flip?: boolean; pose?: Pose; halo?: boolean; shadow?: number; children?: ReactNode;
}) => {
  const id = useId().replace(/\W/g, "");
  const { x: dx = 0, y: dy = 0, turn = 0, sx = 1, sy = 1, alpha = 1, tint = 0, hue = "#ffffff", frame = 0 } = pose;
  const [r, g, b] = rgb(hue);
  const keep = 1 - tint;
  const near = Math.max(0.05, Math.min(1, 1 + dy / size)) * sx;
  const color = RARITY_COLOR[c.rarity];
  return (
    <div style={{ position: "absolute", left: x + dx, top: y, width: 0, height: 0, opacity: alpha }}>
      <div style={{ position: "absolute", transform: `scale(${near})` }}>
        {halo && c.rarity !== "common" && (
          <div style={{ position: "absolute", left: -size * 0.52, top: -size * 0.14, width: size * 1.04, height: size * 0.28, opacity: 0.55, background: `radial-gradient(closest-side, ${color}, ${color}dd 50%, ${color}66 74%, ${color}00)` }} />
        )}
        <div style={{ position: "absolute", left: -size * 0.29, top: -size * 0.045, width: size * 0.58, height: size * 0.1, borderRadius: "50%", backgroundColor: `rgba(12,34,30,${shadow})` }} />
      </div>
      {tint > 0 && (
        <svg width="0" height="0" style={{ position: "absolute" }}>
          <filter id={id} colorInterpolationFilters="sRGB" x="0" y="0" width="1" height="1">
            <feColorMatrix values={`${keep} 0 0 0 ${r * tint} 0 ${keep} 0 0 ${g * tint} 0 0 ${keep} 0 ${b * tint} 0 0 0 1 0`} />
          </filter>
        </svg>
      )}
      <div style={{ position: "absolute", transform: `translateY(${dy}px) rotate(${turn}rad) scale(${(flip ? -1 : 1) * sx}, ${sy})` }}>
        <div style={{ position: "absolute", left: -size / 2, top: -size * GROUND, width: size, height: size, overflow: "hidden", filter: tint > 0 ? `url(#${id})` : undefined }}>
          <Img
            src={staticFile(`sprites/${c.species}-${formOf(c.level) + 1}.webp`)}
            style={{ position: "absolute", width: size * COLS, height: size * 4, maxWidth: "none", left: -(frame % COLS) * size, top: -Math.floor(frame / COLS) * size }}
          />
        </div>
        {children}
      </div>
    </div>
  );
};

/** Hops at the given times (seconds). */
export const hop = (s: number, size: number, ...at: number[]): Pose => {
  const h = at.reduce((sum, t) => sum + Math.max(0, Math.sin(Math.min(1, Math.max(0, (s - t) / 0.34)) * Math.PI)), 0);
  const land = at.reduce((sum, t) => sum + (s > t + 0.34 ? Math.exp(-(s - t - 0.34) * 14) * Math.sin((s - t - 0.34) * 30) : 0), 0);
  return { y: -h * size * 0.2, sx: 1 - h * 0.05 + land * 0.09, sy: 1 + h * 0.07 - land * 0.11 };
};

export const BubbleShell = ({ size, s, p = 1 }: { size: number; s: number; p?: number }) => (
  <Pic src="items/bubble.webp" w={size * 1.04} style={{ position: "absolute", left: -size * 0.52, top: -size * 0.9, transform: `scale(${p * (1 + Math.sin(s * 1.7) * 0.025)}, ${p * (1 - Math.sin(s * 1.7) * 0.025)})` }} />
);
