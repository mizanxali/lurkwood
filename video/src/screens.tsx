import type { ReactNode } from "react";
import { Img, staticFile } from "remotion";
import { elementOf, formOf, nameOf, skillsOf, statsOf, xpToNext, type Creature } from "../../src/core/creature";
import { matchup } from "../../src/core/elements";
import { SPECIES, STAT_KEYS, STAT_NAMES, type StatKey } from "../../src/core/species";
import type { NearbyTrainer, WildCreature } from "../../src/state/types";
import { BANDS, layOut, noSpots, WORLD, type Group } from "../../src/ui/logic/clearing";
import { YOU } from "./cast";
import { health, PHONE, Stage, type Act } from "./fight";
import {
  Art, Bar, Board, BubbleShell, Btn, Chunky, ElementBadge, Face, fill, hop, hpColor, idle, Popup, RarityTag, Ribbon, row, Sprite, Txt, V, type Pet,
} from "./kit";
import { C, ELEMENT } from "./theme";
import { bump, flash, latest, spring } from "./time";
import { Forest, Rays } from "./world";

/** The app's screens, 390 x 844, driven only by props. */

const W = 390;
const H = 844;
const SAFE = 50;
const NAV = 76;

// ---------------------------------------------------------------- the forest

/** Where everybody stands. The app's own layout code. */
export const clearing = (trainers: NearbyTrainer[]): Group[] => {
  const spots = noSpots();
  for (const t of trainers) spots[t.range].push(t.address);
  return layOut(trainers, spots, W, H, H - NAV - 38);
};
export const MAX_PAN = (WORLD - 1) * W;
/** Screen point of one creature's middle at a pan. */
export const spotOf = (groups: Group[], alias: string, species: string, pan: number): [number, number] => {
  const g = groups.find((x) => x.trainer.alias === alias)!;
  const c = g.standing.find((x) => x.creature.species === species)!;
  return [c.x - pan * BANDS[g.range].pan, c.y - c.size * 0.36];
};

const boardTop = (g: Group, k: number) => {
  if (g.range === "mid") return Math.max(...g.standing.map((s) => s.y)) + 26;
  const marked = g.standing.some((s) => s.creature.starter || s.creature.revenge);
  return g.top - 46 * k - (marked ? 24 * k : 0);
};

const Band = ({ s, range, groups, pan }: { s: number; range: Group["range"]; groups: Group[]; pan: number }) => {
  return (
    <div style={{ ...fill, transform: `translateX(${-pan * BANDS[range].pan}px)` }}>
      {groups.filter((g) => g.range === range).map((g) => (
        <div key={g.trainer.alias}>
          {g.standing.map((c, i) => (
            <Sprite key={c.id} c={c.creature} x={c.x} y={c.y} size={c.size} flip={c.flip} pose={{ frame: idle(s, c.x), ...hop(s % 7, c.size, 1 + i * 1.7) }}>
              {c.creature.bubble && <BubbleShell size={c.size} s={s} />}
            </Sprite>
          ))}
        </div>
      ))}
    </div>
  );
};

const Marks = ({ s, range, groups, pan }: { s: number; range: Group["range"]; groups: Group[]; pan: number }) => {
  const k = range === "near" ? 1 : range === "mid" ? 0.85 : 0.72;
  return (
    <div style={{ ...fill, transform: `translateX(${-pan * BANDS[range].pan}px)` }}>
      {groups.filter((g) => g.range === range).map((g) => (
        <div key={g.trainer.alias}>
          <V style={{ position: "absolute", width: 220, alignItems: "center", left: g.x - 110, top: boardTop(g, k) }}>
            <Board look="dark" radius={12} edge={2.5} inner={{ ...row, gap: 5, padding: "3px 6px 3px 9px" }}>
              {g.trainer.wanted && <Art name="heat" size={20 * k + 4} />}
              <Txt kind="display" size={13 + 5 * k} color={C.cream} style={{ whiteSpace: "nowrap" }}>{g.trainer.alias}</Txt>
              <V style={{ minWidth: 22, borderRadius: 11, backgroundColor: C.glow, border: `2px solid ${C.ink}`, alignItems: "center", padding: "0 4px" }}><Txt kind="bold" size={11 + 3 * k}>{g.trainer.level}</Txt></V>
            </Board>
          </V>
          {g.standing.map((c) => {
            const mark = c.creature.revenge ? "revenge" : c.creature.starter ? "crown" : null;
            const size = mark === "revenge" ? 44 * k * (1 + 0.12 * Math.sin(s * 6)) : 32 * k;
            return (
              <div key={c.id}>
                {mark && <Art name={mark} size={size} style={{ position: "absolute", left: c.x - size / 2, top: c.y - c.size * 0.8 - (mark === "revenge" ? 26 : 16) }} />}
                <Txt kind="display" size={11 + 3 * k} color={C.cream} drop center style={{ position: "absolute", left: c.x - 40, width: 80, top: c.y + c.size * 0.04 + 2 }}>{`Lv ${c.creature.level}`}</Txt>
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
};

export const ForestScreen = ({ s, groups, pan, snares = 3, berries = 148, heat = 0, level = 4, badge = 0, alias = YOU, toast }: {
  alias?: string; s: number; groups: Group[]; pan: number; snares?: number; berries?: number; heat?: number; level?: number; badge?: number; toast?: { p: number; tone: "good" | "bad"; text: string };
}) => (
  <div style={{ ...fill, overflow: "hidden" }}>
    <Forest
      s={s} w={W} view={H} pan={pan}
      far={<Band s={s} range="far" groups={groups} pan={pan} />} mid={<Band s={s} range="mid" groups={groups} pan={pan} />} near={<Band s={s} range="near" groups={groups} pan={pan} />}
    />
    {(["far", "mid", "near"] as const).map((r) => <Marks key={r} s={s} range={r} groups={groups} pan={pan} />)}
    <V style={{ position: "absolute", left: 12, right: 12, top: SAFE + 6, gap: 8 }}>
      <V style={{ ...row, justifyContent: "space-between" }}>
        <Board radius={16} inner={{ ...row, gap: 8, height: 40, padding: "0 14px 0 5px" }}>
          <V style={{ width: 32, height: 32, borderRadius: 16, border: `2.5px solid ${C.ink}`, alignItems: "center", justifyContent: "center", backgroundImage: "linear-gradient(180deg, #a9d65a, #3f8a3a)" }}>
            <Txt kind="display" size={18} color={C.cream} drop>{level}</Txt>
          </V>
          <Txt kind="display" size={18} color={C.cream} drop>{alias}</Txt>
        </Board>
        <Board radius={16} inner={{ ...row, gap: 5, height: 38, paddingHorizontal: 10 }}>
          <Art name="berry" size={26} />
          <Txt kind="display" size={18} color={C.cream} drop>{berries}</Txt>
        </Board>
      </V>
      <V style={{ ...row, justifyContent: "space-between" }}>
        <Board look="dark" radius={16} edge={2.5} inner={{ ...row, gap: 5, height: 38, paddingHorizontal: 10 }}>
          {[0, 1, 2].map((i) => <Art key={i} name="snare" size={27} dim={i >= snares} />)}
        </Board>
        {heat > 0 && (
          <Board look="dark" radius={16} edge={2.5} inner={{ ...row, gap: 5, height: 38, paddingHorizontal: 10 }}>
            <Art name="heat" size={26} />
            <Bar value={heat / 100} color="#d8432b" light="#ffb545" height={11} style={{ width: 58 }} />
          </Board>
        )}
      </V>
    </V>
    <V style={{ ...row, position: "absolute", left: 14, right: 14, bottom: 0, gap: 10, paddingBottom: 30 }}>
      {(["Den", "Spar", "Journal"] as const).map((label) => (
        <V key={label} style={{ flex: 1 }}>
          <Board radius={20} inner={{ alignItems: "center", paddingTop: 7, paddingBottom: 8 }}>
            <Art name={label.toLowerCase()} size={38} />
            <Txt kind="display" size={16} color={C.cream} drop>{label}</Txt>
          </Board>
          {label === "Den" && badge > 0 && (
            <V style={{ position: "absolute", top: -7, right: -3, width: 27, height: 27, borderRadius: 14, border: `2.5px solid ${C.ink}`, backgroundColor: C.red, alignItems: "center", justifyContent: "center" }}>
              <Txt kind="display" size={14} color={C.cream}>{badge}</Txt>
            </V>
          )}
        </V>
      ))}
    </V>
    {toast && toast.p > 0 && <Toast {...toast} />}
  </div>
);

export const Toast = ({ p, tone, text }: { p: number; tone: "good" | "bad"; text: string }) => (
  <V style={{ position: "absolute", left: 16, right: 16, top: SAFE + 8 - (1 - p) * 160, zIndex: 90 }}>
    <Board look="parchment" inner={{ ...row, gap: 10, padding: "11px 14px", borderRadius: 14, minHeight: 50, backgroundColor: tone === "good" ? "#dbe9a8" : "#f3c4a4" }}>
      <Art name={tone === "good" ? "check" : "revenge"} size={30} />
      <Txt kind="bold" size={17}>{text}</Txt>
    </Board>
  </V>
);

export const Busy = ({ s, p }: { s: number; p: number }) =>
  p <= 0 ? null : (
    <V style={{ ...fill, alignItems: "center", justifyContent: "center", backgroundColor: "rgba(8,18,14,0.45)", opacity: p, zIndex: 80 }}>
      <Board inner={{ padding: "18px 26px", alignItems: "center", gap: 6 }}>
        <Art name="paw" size={52} style={{ transform: `translateX(${Math.sin(s * 7) * 13}px) rotate(${Math.sin(s * 7) * 13}deg)` }} />
        <Txt kind="display" size={20} color={C.cream} drop>Creeping closer...</Txt>
      </Board>
    </V>
  );

const StageArt = ({ s, c, size, rays, flip, height }: { s: number; c: Pet; size: number; rays?: number; flip?: boolean; height: number }) => (
  <div style={{ position: "relative", height, alignSelf: "stretch" }}>
    <div style={{ position: "absolute", left: "50%", top: height * 0.5 }}>
      {rays !== undefined && <Rays s={s} size={size * 2.1} p={rays} />}
      <div style={{ position: "absolute", left: -size * 0.6, top: -size * 0.6, width: size * 1.2, height: size * 1.2, background: "radial-gradient(closest-side, rgba(255,248,214,0.9), rgba(255,236,170,0))" }} />
      <Sprite c={c} x={0} y={height * 0.5 - size * 0.12} size={size} flip={flip} pose={{ frame: idle(s) }} />
    </div>
  </div>
);

/** Up close with somebody else's creature. */
export const WildCard = ({ s, p, trainer, wild, line, down }: { s: number; p: number; trainer: NearbyTrainer; wild: WildCreature; line: string; down?: boolean }) => (
  <Popup
    title={nameOf(wild)} p={p}
    footer={
      <>
        <Btn icon="spar" hue="green" label="Duel" style={{ flex: 2 }} />
        <Btn label={wild.revenge ? "Take it back" : "Steal"} icon="snare" hue={wild.revenge ? "red" : "gold"} down={down} style={{ flex: 3 }} />
      </>
    }
  >
    <StageArt s={s} c={wild} size={176} flip height={196} />
    <V style={{ ...row, justifyContent: "center", gap: 9 }}>
      <ElementBadge element={elementOf(wild)} size={32} />
      <Txt kind="display" size={20}>{`Level ${wild.level}`}</Txt>
      <RarityTag rarity={wild.rarity} />
    </V>
    <Txt size={16} center color={C.inkSoft} style={{ marginTop: 6 }}>{SPECIES[wild.species].lore[formOf(wild.level)]}</Txt>
    <V style={{ ...row, justifyContent: "center", gap: 6, marginTop: 8 }}>
      <Txt kind="bold" size={16}>{`Follows ${trainer.alias}`}</Txt>
      <Txt size={16} color={C.inkSoft}>{`trainer level ${trainer.level}`}</Txt>
      {trainer.wanted && <Art name="heat" size={22} />}
    </V>
    <V style={{ ...row, gap: 9, padding: 10, borderRadius: 12, border: "2px solid #5d9a45", backgroundColor: "#dbe9a8", marginTop: 10 }}>
      <Art name="check" size={24} />
      <Txt kind="bold" size={16}>{line}</Txt>
    </V>
  </Popup>
);

// ---------------------------------------------------------------- the fight

export const Plaque = ({ c, hp, owner, burning, crowd = 1, chip = "flex-start" }: { chip?: "flex-start" | "flex-end"; c: Creature; hp: ReturnType<typeof health>; owner: string; burning?: boolean; crowd?: number }) => {
  const [color, light] = hpColor(hp.part);
  return (
    <V style={{ flex: 1 }}>
      <Board radius={16} inner={{ padding: "8px 8px 9px", gap: 4 }}>
        <V style={{ ...row, gap: 5 }}>
          <ElementBadge element={elementOf(c)} size={27} />
          <Txt kind="display" size={nameOf(c).length > 8 ? 16 : 18} color={C.cream} drop style={{ flex: 1, whiteSpace: "nowrap" }}>{nameOf(c)}</Txt>
          <Txt kind="display" size={15} color={C.glow} drop style={{ whiteSpace: "nowrap" }}>{`Lv ${c.level}`}</Txt>
        </V>
        <Bar value={hp.part} ghost={hp.ghost} color={color} light={light} height={15} />
        <V style={{ ...row, gap: 4 }}>
          <Txt kind="bold" size={14} color={C.parchmentDark}>{owner}</Txt>
          {crowd > 1 && Array.from({ length: crowd }, (_, i) => <div key={i} style={{ width: 10, height: 10, borderRadius: 5, border: `1.5px solid ${C.ink}`, boxSizing: "border-box", backgroundColor: "#a9d65a" }} />)}
          <div style={{ flex: 1 }} />
          <Txt kind="bold" size={14} color={C.cream}>{`${hp.now}/${hp.full}`}</Txt>
        </V>
      </Board>
      {burning && (
        <V style={{ ...row, alignSelf: chip, gap: 3, borderRadius: 10, border: `2px solid ${C.ink}`, padding: "0 6px", backgroundColor: "#d8541f", margin: "7px 6px 0" }}>
          <Art name="element-fire" size={17} />
          <Txt kind="display" size={13} color={C.cream} drop>Burning</Txt>
        </V>
      )}
    </V>
  );
};

const SkillBtn = ({ c, slot, foe, down, wait, cool }: { c: Creature; slot: number; foe: Pet; down?: boolean; wait?: boolean; cool?: boolean }) => {
  const skill = skillsOf(c)[slot];
  const element = elementOf(c);
  const t = skill.kind === "physical" ? { main: "#a9744a", light: "#dcb27e", dark: "#5f3a20" } : ELEMENT[element];
  const edge = skill.kind === "elemental" ? matchup(element, elementOf(foe)) : 100;
  const name = skill.names[formOf(c.level)];
  return (
    <V style={{ height: 60, flex: "1 1 47%" }}>
      <div style={{ position: "absolute", left: 0, right: 0, top: 4, bottom: 0, borderRadius: 15, border: `2.5px solid ${C.ink}`, backgroundColor: t.dark }} />
      <V
        style={{
          ...row, position: "absolute", left: 0, right: 0, top: 0, bottom: 5, borderRadius: 15, border: `2.5px solid ${C.ink}`, gap: 8, paddingHorizontal: 9,
          backgroundImage: `linear-gradient(180deg, ${t.light}, ${t.main} 45%, ${t.main})`, opacity: cool ? 0.38 : wait ? 0.8 : 1,
          transform: down ? "translateY(4px) scale(0.975)" : undefined, filter: down ? "brightness(1.2)" : undefined,
        }}
      >
        <div style={{ position: "absolute", left: 7, right: 7, top: 3, height: 4, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.4)" }} />
        {skill.kind === "elemental" ? <ElementBadge element={element} size={34} /> : <Art name={skill.kind === "physical" ? "claw" : "plus"} size={32} />}
        <V style={{ flex: 1 }}>
          <Txt kind="display" size={name.length > 12 ? 14 : name.length > 10 ? 15 : 17} color={C.cream} drop style={{ whiteSpace: "nowrap" }}>{name}</Txt>
          <V style={{ ...row, gap: 7 }}>
            <Txt kind="bold" size={14} color={C.cream} drop>{skill.power ? `Power ${skill.power}` : "Trick"}</Txt>
            {edge > 100 && <Txt kind="display" size={13} color="#fff2a8" drop>Super</Txt>}
            {edge < 100 && <Txt kind="display" size={13} color="#e1e8f2" drop>Weak</Txt>}
          </V>
        </V>
      </V>
      {cool && (
        <V style={{ ...row, ...fill, justifyContent: "center", gap: 5, borderRadius: 15, backgroundColor: "rgba(26,12,6,0.5)" }}>
          <Art name="clock" size={24} />
          <Txt kind="display" size={18} color={C.cream} drop>2</Txt>
        </V>
      )}
    </V>
  );
};

const WORDS: [number, string][] = [[0.15, "No way"], [0.3, "Slim"], [0.5, "Maybe"], [0.7, "Good"], [2, "Now!"]];
const oddsWord = (part: number) => WORDS.find(([top]) => part < top)![1];

/** The odds as a filling meter and one honest word. */
export const SnareBtn = ({ s, odds, left = 3, down, off }: { s: number; odds: number; left?: number; down?: boolean; off?: boolean }) => (
  <V style={{ width: "40%", transform: odds >= 0.5 && !off ? `scale(${1.025 + 0.025 * Math.sin(s * 9.8)})` : undefined }}>
    <Btn
      icon="snare" hue="gold" disabled={off} down={down}
      extra={
        <V style={{ flex: 1, gap: 1 }}>
          <V style={{ ...row, alignItems: "baseline", justifyContent: "space-between", gap: 4 }}>
            <Txt kind="display" size={18} color={off ? C.cream : "#4a2208"} style={{ whiteSpace: "nowrap" }}>{oddsWord(odds)}</Txt>
            <Txt kind="display" size={15} color={off ? C.cream : "#4a2208"}>{`x${left}`}</Txt>
          </V>
          <Bar value={odds} color={odds < 0.3 ? C.red : odds < 0.5 ? "#e89a1f" : "#58b13c"} height={9} />
        </V>
      }
    />
  </V>
);

export interface FightProps {
  s: number;
  kind: "raid" | "defence";
  me: Creature;
  foe: Creature;
  foeAlias: string;
  acts: Act[];
  lines: [number, string][];
  odds?: number;
  snares?: number;
  /** A skill slot, or the snare. */
  down?: number | "snare";
  wait?: boolean;
  cool?: number;
  crowd?: number;
  children?: ReactNode;
}

export const burningAt = (acts: Act[], who: "me" | "foe", s: number) => acts.some((a) => a.t === "burning" && a.who === who && s >= a.at);

export const FightScreen = ({ s, kind, me, foe, foeAlias, acts, lines, odds = 0.2, snares = 3, down, wait, cool, crowd = 1, children }: FightProps) => {
  const line = latest(s, lines);
  const [mine, theirs] = [statsOf(me).hp, statsOf(foe).hp];
  return (
    <div style={{ ...fill, overflow: "hidden" }}>
      <Stage s={s} a={PHONE} me={me} foe={foe} acts={acts} />
      <V style={{ ...row, alignItems: "flex-start", position: "absolute", left: 8, right: 8, top: SAFE + 6, gap: 8 }}>
        <Plaque c={me} hp={health(acts, "me", s, mine)} owner="You" burning={burningAt(acts, "me", s)} crowd={crowd} />
        <Plaque c={foe} hp={health(acts, "foe", s, theirs)} owner={foeAlias} burning={burningAt(acts, "foe", s)} />
      </V>
      {line && (
        <V style={{ position: "absolute", left: 14, right: 14, top: SAFE + 122, alignItems: "center" }}>
          <Board look="parchment" radius={14} edge={2.5} inner={{ padding: "6px 16px" }}><Txt kind="display" size={18} center>{line}</Txt></Board>
        </V>
      )}
      <Board radius={24} style={{ position: "absolute", left: 0, right: 0, bottom: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0, borderLeftWidth: 0, borderRightWidth: 0, borderBottomWidth: 0 }} inner={{ padding: "13px 11px 34px", gap: 10 }}>
        <V style={{ ...row, flexWrap: "wrap", gap: 8 }}>
          {[0, 1, 2, 3].map((i) => <SkillBtn key={i} c={me} slot={i} foe={foe} down={down === i} wait={wait} cool={cool === i} />)}
        </V>
        <V style={{ ...row, gap: 8 }}>
          {kind === "defence" ? (
            <Board look="dark" radius={16} edge={2.5} flat style={{ width: "64%", height: 48 }} inner={{ ...row, flex: 1, justifyContent: "center", gap: 5, paddingHorizontal: 10 }}>
              <Txt kind="bold" size={15} color={C.parchmentDark}>{`${foeAlias}'s snares`}</Txt>
              {[0, 1, 2].map((i) => <Art key={i} name="snare" size={26} dim={i >= snares} />)}
            </Board>
          ) : (
            <Btn label="Swap" icon="swap" hue="wood" tight style={{ flex: 1 }} />
          )}
          {kind === "raid" && <SnareBtn s={s} odds={odds} left={snares} down={down === "snare"} off={wait} />}
          <Btn label={kind === "raid" ? "Flee" : "Leave"} icon="flee" hue="wood" tight style={{ flex: 1 }} />
        </V>
      </Board>
      {children}
    </div>
  );
};

/** How it went. `prize` 0 is a snare still rocking on its way, 1 the creature home. */
export const Ending = ({ s, p, title, c, line, note, prize, button, tone = "green", dim }: {
  s: number; p: number; title: string; c: Pet; line: string; note?: string; prize?: number; button: string; tone?: "green" | "wood"; dim?: boolean;
}) => {
  const t = s % 0.96;
  const rock = t < 0.34 ? Math.sin((t / 0.34) * Math.PI * 2) * 9 : 0;
  return (
    <Popup title={title} p={p} dim={0.5} close={false} footer={<Btn label={button} hue={tone} style={{ flex: 1 }} />}>
      <V style={{ alignItems: "center", marginBottom: 10, height: 112, justifyContent: "center" }}>
        {prize === undefined ? (
          <Face c={c} size={96} dim={dim} badge={false} />
        ) : prize <= 0 ? (
          <Art name="snare-shut" size={104} style={{ transform: `rotate(${rock}deg)` }} />
        ) : (
          <div style={{ transform: `scale(${prize})` }}><Face c={c} size={110} /></div>
        )}
      </V>
      <Txt size={18} center>{line}</Txt>
      {note && <Txt kind="bold" size={16} center color={C.leaf} style={{ marginTop: 6 }}>{note}</Txt>}
    </Popup>
  );
};

// ---------------------------------------------------------------- being robbed

export const LockScreen = ({ s, bell }: { s: number; bell: number }) => (
  <div style={{ ...fill, background: "linear-gradient(180deg, #0a1514, #10241f 60%, #0a1210)" }}>
    <Img src={staticFile("scenes/forest-near.webp")} style={{ position: "absolute", left: -143, top: 0, width: 676, height: 844, maxWidth: "none", opacity: 0.55 }} />
    <div style={{ ...fill, backgroundColor: "#000", opacity: bell > 0 ? 0 : 0.5 }} />
    <div style={{ position: "absolute", left: 0, right: 0, top: 96, textAlign: "center", color: "#f4ecd6", opacity: bell > 0 ? 1 : 0.55, fontFamily: "-apple-system, 'SF Pro Display', system-ui" }}>
      <div style={{ fontSize: 19, fontWeight: 600 }}>Thursday, December 31</div>
      <div style={{ fontSize: 88, fontWeight: 700, lineHeight: 1.08, letterSpacing: -2 }}>9:41</div>
    </div>
    {bell > 0 && (
      <div style={{ position: "absolute", left: 10, right: 10, top: 292, transform: `translateY(${(1 - bell) * 60}px) scale(${0.8 + 0.2 * bell}) rotate(${Math.sin(s * 60) * flash(s, 0.36, 0.6)}deg)`, opacity: Math.min(1, bell * 2), display: "flex", gap: 11, alignItems: "center", padding: 13, borderRadius: 24, backgroundColor: "rgba(246,240,226,0.94)", fontFamily: "-apple-system, 'SF Pro Text', system-ui", color: "#1c1410" }}>
        <Img src={staticFile("ui/icon.png")} style={{ width: 42, height: 42, borderRadius: 10 }} />
        <div style={{ flex: 1 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 15.5, fontWeight: 650 }}>
            <span>Zed is after your Hootle!</span>
            <span style={{ fontWeight: 400, fontSize: 13, opacity: 0.55 }}>now</span>
          </div>
          <div style={{ fontSize: 15 }}>Open Lurkwood to fight back.</div>
        </div>
      </div>
    )}
  </div>
);

export const ThiefAlert = ({ s, p, c, down }: { s: number; p: number; c: Pet; down?: boolean }) => (
  <Popup
    title="Thief!" p={p} dim={0.7} close={false}
    footer={
      <>
        <Btn label="Let it go" hue="wood" style={{ flex: 2 }} />
        <Btn label="Defend!" icon="shield" hue="red" down={down} style={{ flex: 3 }} />
      </>
    }
  >
    <V style={{ alignSelf: "center", transform: `rotate(${Math.sin(s * 45) * 3.5 * Math.max(0, Math.sin(s * 5))}deg)` }}>
      <Face c={c} size={128} />
      <Art name="snare" size={64} style={{ position: "absolute", right: -34, top: -14, rotate: "18deg" }} />
    </V>
    <Txt kind="display" size={23} center style={{ margin: "10px 0 6px" }}>{`Zed is stealing your ${nameOf(c)}!`}</Txt>
    <Txt size={17} center color={C.inkSoft}>It is putting up a fight. It would fight better with you there.</Txt>
  </Popup>
);

// ---------------------------------------------------------------- the den

const Page = ({ title, berries, scroll = 0, children }: { title: string; berries: number; scroll?: number; children: ReactNode }) => (
  <div style={{ ...fill, overflow: "hidden", backgroundColor: "#17342a" }}>
    <Img src={staticFile("scenes/den.webp")} style={{ ...fill, width: W, height: H, objectFit: "cover" }} />
    <div style={{ ...fill, backgroundImage: "linear-gradient(180deg, rgba(15,31,26,0.75), rgba(15,31,26,0.15) 22%, rgba(15,31,26,0.55))" }} />
    <V style={{ position: "absolute", left: 14, right: 14, top: SAFE + 82 - scroll, gap: 14 }}>{children}</V>
    <Board look="dark" radius={0} style={{ position: "absolute", left: -4, right: -4, top: -4, height: SAFE + 60 }} />
    <V style={{ ...row, position: "absolute", left: 12, right: 12, top: SAFE + 4, justifyContent: "space-between" }}>
      <Btn icon="back" hue="wood" size="small" style={{ width: 56 }} />
      <Ribbon>{title}</Ribbon>
      <Board look="dark" radius={14} edge={2.5} inner={{ ...row, gap: 4, height: 36, paddingHorizontal: 8 }}>
        <Art name="berry" size={24} />
        <Txt kind="display" size={17} color={C.cream} drop>{berries}</Txt>
      </Board>
    </V>
  </div>
);

const Head = ({ title, note }: { title: string; note: string }) => (
  <V>
    <Txt kind="display" size={21} color={C.cream} drop>{title}</Txt>
    <Txt size={15} color={C.parchmentDark}>{note}</Txt>
  </V>
);
const CELL = 102;
const Bed = ({ c, mark }: { c: Creature; mark?: string }) => (
  <V style={{ width: CELL }}>
    <Face c={c} size={CELL} />
    {mark && <Art name={mark} size={30} style={{ position: "absolute", top: -8, left: -8 }} />}
    <Txt kind="display" size={15} center color={C.cream} drop style={{ marginTop: 5 }}>{nameOf(c)}</Txt>
    <V style={{ ...row, justifyContent: "center", gap: 4 }}>
      <Txt kind="bold" size={14} color={C.glow} drop>{`Lv ${c.level}`}</Txt>
      <Art name="heart" size={14} />
      <Txt kind="bold" size={14} color={C.cream} drop>{c.loyalty}</Txt>
    </V>
  </V>
);
const grid = { ...row, alignItems: "flex-start", gap: 12 } as const;

export const DenScreen = ({ s, roaming, resting }: { s: number; roaming: Creature[]; resting: Creature[] }) => {
  const t = s % 0.9;
  const rock = t < 0.4 ? Math.sin((t / 0.4) * Math.PI * 4) * 7 : 0;
  return (
    <Page title="Den" berries={148}>
      <Board inner={{ padding: "12px 12px 14px", gap: 12 }}>
        <Head title="Out roaming" note="They earn berries and learn, but they can be stolen." />
        <V style={grid}>
          {roaming.map((c, i) => <Bed key={c.id} c={c} mark={i === 0 ? "star" : undefined} />)}
          {roaming.length < 3 && (
            <V style={{ width: CELL, height: CELL, borderRadius: 16, border: "2.5px dashed rgba(244,230,193,0.45)", backgroundColor: "rgba(30,14,6,0.35)", alignItems: "center", justifyContent: "center", gap: 2 }}>
              <Art name="paw" size={34} dim />
              <Txt size={14} color={C.parchmentDark}>Free spot</Txt>
            </V>
          )}
        </V>
      </Board>
      <Board inner={{ padding: "12px 12px 14px", gap: 12 }}>
        <Head title="Nest" note="Every new face you meet leaves an egg." />
        <V style={grid}>
          <V style={{ width: CELL }}>
            <V style={{ width: CELL, height: CELL, borderRadius: 16, border: `2.5px solid ${C.ink}`, alignItems: "center", justifyContent: "center", backgroundImage: "radial-gradient(circle, #ffd98a, #b5702a)" }}>
              <Art name="egg-cracked" size={CELL * 0.86} style={{ transformOrigin: "50% 85%", transform: `rotate(${rock}deg)` }} />
            </V>
            <Txt kind="display" size={16} center color={C.glow} drop style={{ marginTop: 5 }}>Tap it!</Txt>
            <Txt size={14} center color={C.parchmentDark}>From Wren</Txt>
          </V>
          <V style={{ width: CELL }}>
            <V style={{ width: CELL, height: CELL, borderRadius: 16, border: `2.5px solid ${C.ink}`, alignItems: "center", justifyContent: "center", backgroundImage: "linear-gradient(180deg, #4c2f1c, #2c180d)" }}>
              <Art name="egg" size={CELL * 0.86} />
            </V>
            <Txt kind="display" size={16} center color={C.cream} drop style={{ marginTop: 5 }}>{`1:${String(48 - Math.floor(s)).padStart(2, "0")}`}</Txt>
            <Txt size={14} center color={C.parchmentDark}>From Zed</Txt>
          </V>
        </V>
      </Board>
      <Board inner={{ padding: "12px 12px 14px", gap: 12 }}>
        <Head title="Safe and snoring" note={`${roaming.length + resting.length} of 10 beds taken.`} />
        <V style={grid}>{resting.map((c) => <Bed key={c.id} c={c} />)}</V>
      </Board>
    </Page>
  );
};

const Dark = ({ children }: { children: ReactNode }) => (
  <V style={{ ...fill, zIndex: 70, backgroundImage: "radial-gradient(circle at 50% 38%, #2f6a55, #0f1f1a 75%)", alignItems: "center", justifyContent: "center", padding: "0 24px", gap: 12 }}>{children}</V>
);

export const HATCH = 1.7;
/** An egg opening, `t` seconds in. */
export const Hatching = ({ t, c }: { t: number; c: Creature }) => {
  const kick = [0, 0.5, 0.86, 1.02, 1.16, 1.28].reduce((sum, at, i) => sum + bump(t, at, 0.24 - i * 0.02) * Math.sin((t - at) * 40) * (8 + i * 2.4), 0);
  const out = t >= HATCH;
  const p = spring(t, HATCH, 14, 7);
  const words = spring(t, HATCH + 0.25);
  return (
    <Dark>
      <V style={{ height: 330, alignSelf: "stretch", alignItems: "center", justifyContent: "flex-end" }}>
        {out ? (
          <div style={{ transform: `scale(${p})`, alignSelf: "stretch" }}><StageArt s={t} c={c} size={250} rays={Math.min(1, p)} height={280} /></div>
        ) : (
          <Art name={t > HATCH * 0.5 ? "egg-cracked" : "egg"} size={220} style={{ transformOrigin: "50% 85%", transform: `rotate(${kick}deg) scale(${1 + 0.25 * Math.max(0, (t - HATCH + 0.42) / 0.42)})` }} />
        )}
      </V>
      <V style={{ minHeight: 240, gap: 12, alignItems: "center", alignSelf: "stretch" }}>
        {out ? (
          <V style={{ gap: 12, alignItems: "center", alignSelf: "stretch", opacity: Math.min(1, words * 2), transform: `translateY(${(1 - words) * 40}px)` }}>
            <Chunky size={40}>{nameOf(c)}</Chunky>
            <V style={{ ...row, gap: 10 }}>
              <ElementBadge element={elementOf(c)} size={34} />
              <Txt kind="display" size={20} color={C.cream} drop>{`Level ${c.level}`}</Txt>
              <RarityTag rarity={c.rarity} size={15} />
            </V>
            <Txt size={18} center color={C.parchment}>{SPECIES[c.species].lore[0]}</Txt>
            <V style={{ ...row, gap: 10, marginTop: 8, alignSelf: "stretch" }}>
              <Btn label="Say hello" hue="gold" style={{ flex: 1 }} />
              <Btn label="Tuck it in" hue="wood" style={{ flex: 1 }} />
            </V>
          </V>
        ) : (
          <Chunky size={30}>Something stirs...</Chunky>
        )}
      </V>
      <div style={{ ...fill, backgroundColor: "#fff6dc", opacity: flash(t, HATCH, 0.52) }} />
    </Dark>
  );
};

const STAT_ICON: Record<StatKey, string> = { hp: "heart", spd: "foot", ea: "spark", pa: "claw", ed: "ward", pd: "shield" };
const TOP: Record<StatKey, number> = { hp: 210, spd: 80, ea: 80, pa: 80, ed: 80, pd: 80 };

const Gauge = ({ icon, label, value, color, light, text }: { icon: string; label: string; value: number; color: string; light: string; text: string }) => (
  <V style={{ ...row, gap: 10 }}>
    <Art name={icon} size={24} />
    <V style={{ flex: 1 }}>
      <V style={{ ...row, justifyContent: "space-between" }}>
        <Txt kind="bold" size={15}>{label}</Txt>
        <Txt size={15} color={C.inkSoft}>{text}</Txt>
      </V>
      <Bar value={value} color={color} light={light} height={13} />
    </V>
  </V>
);

/** `down` is the stat whose button is held. */
export const CreatureScreen = ({ s, c, berries, scroll, down, cheer = 0 }: { s: number; c: Creature; berries: number; scroll: number; down?: StatKey; cheer?: number }) => (
  <Page title={nameOf(c)} berries={berries} scroll={scroll}>
    <V>
      <StageArt s={s} c={c} size={236 * (1 + cheer * 0.08)} height={264} />
      <V style={{ ...row, justifyContent: "center", gap: 10 }}>
        <ElementBadge element={elementOf(c)} size={34} />
        <Txt kind="display" size={24} color={C.cream} drop>{`Level ${c.level}`}</Txt>
        <RarityTag rarity={c.rarity} size={15} />
      </V>
    </V>
    <Board look="parchment" inner={{ padding: 14, gap: 10 }}>
      <Txt size={17} center color={C.inkSoft}>{SPECIES[c.species].lore[formOf(c.level)]}</Txt>
      <Gauge icon="star" label="XP" value={c.xp / xpToNext(c.level)} color={C.amber} light={C.glow} text={`${c.xp} / ${xpToNext(c.level)}`} />
      <Gauge icon="heart" label="Loyalty" value={c.loyalty / 100} color="#d0402a" light="#ff9a7a" text={`Fond of you, ${c.loyalty}`} />
      <Txt kind="bold" size={15} center color={C.leaf}>Something is going to happen at level 10</Txt>
    </Board>
    <Board look="parchment" inner={{ padding: 14, gap: 10 }}>
      <Txt kind="display" size={21}>Training</Txt>
      {STAT_KEYS.map((key) => {
        const value = statsOf(c)[key];
        const t = ELEMENT[elementOf(c)];
        return (
          <V key={key} style={{ ...row, gap: 9 }}>
            <Art name={STAT_ICON[key]} size={27} />
            <V style={{ flex: 1 }}>
              <V style={{ ...row, justifyContent: "space-between" }}>
                <Txt kind="bold" size={15}>{STAT_NAMES[key]}</Txt>
                <Txt kind="display" size={16}>{value}</Txt>
              </V>
              <Bar value={value / TOP[key]} color={t.main} light={t.light} height={12} />
            </V>
            <Btn
              size="small" hue="green" down={down === key} style={{ width: 86 }}
              extra={
                <V style={{ ...row, gap: 3 }}>
                  <Art name="berry" size={20} />
                  <Txt kind="display" size={16} color={C.cream} drop>{8 + (c.training[key] ?? 0) * 5}</Txt>
                </V>
              }
            />
          </V>
        );
      })}
    </Board>
  </Page>
);


