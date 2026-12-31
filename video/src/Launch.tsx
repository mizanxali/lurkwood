import { Audio } from "@remotion/media";
import { AbsoluteFill, interpolate, Sequence, staticFile, Track, useVideoConfig } from "remotion";
import {
  BACK_AT, BACK_END, BACK_LAND, BEAT, BubbleBeat, CLOSE, Close, ColdOpen, ElementsBeat, FIGHT_ON, FULL, FullDenBeat, GROW, GrowBeat, HandOverBeat, LOGO, LOST, LOST_LAND, PARTY, PhoneLands, POINT, PointBeat, RevengeBeat, RINGS, RobbedBeat, SLAM, SpotBeat, STEAL_CUT, STEAL_END,
  STEAL_LAND, StealBeat, WantedBeat,
} from "./beats";
import mischief from "../music/mischief-maker.mp3";
import movement from "../music/movement-proposition.mp3";
import { Preload } from "./kit";
import { HEADROOM, LEAD } from "./set";
import { clamp } from "./time";

/** Seconds. Every start follows from the lengths before it. */
const BEATS = [
  ["Cold open", SLAM + 8 * BEAT, ColdOpen],
  ["The point", POINT, PointBeat],
  ["The phone lands", 2.4, PhoneLands],
  ["1 · See who's lurking", LEAD + 8.6, SpotBeat],
  ["2 · Help yourself", STEAL_END + 1.7, StealBeat],
  ["3 · No server", LEAD + 6.2, HandOverBeat],
  ["4 · Both ways", LOST + 3.1, RobbedBeat],
  ["5 · Elements", 6.24, ElementsBeat],
  ["6 · Hatch a plan", GROW + 5.4, GrowBeat],
  ["Wanted", 3.6, WantedBeat],
  ["7 · Take it back", BACK_END + 4.6, RevengeBeat],
  // Long enough to bring the den in on a beat of the party's music.
  ["8 · Sleep easy", 19 * BEAT - (4.6 - (PARTY - BACK_END)), BubbleBeat],
  ["The full den", FULL, FullDenBeat],
  ["Close", CLOSE, Close],
] as const;

const START = BEATS.map((_, i) => BEATS.slice(0, i).reduce((t, b) => t + b[1], 0));
export const TOTAL = START[BEATS.length - 1] + BEATS[BEATS.length - 1][1];
const at = (name: string) => START[BEATS.findIndex((b) => b[0].includes(name))];

/**
 * The score. "Mischief Maker" sneaks about, "Movement Proposition" fights; both by
 * Kevin MacLeod (incompetech.com), CC BY 4.0: credit them wherever the video is posted.
 * They are cut on their bar lines, so each drop lands on something you see, and
 * they stop dead whenever a snare is shaking. The game's own forest tune opens the film.
 */
const TUNES = {
  forest: { src: staticFile("sounds/forest.m4a"), bar: 1 },
  mischief: { src: mischief, bar: (4 * 60) / 125 },
  fight: { src: movement, bar: (4 * 60) / 126 },
};
interface Cue {
  tune: keyof typeof TUNES;
  from: number;
  to: number;
  /** Where in the tune it comes in, in bars from its start. */
  bar: number;
  /** Volume at times on the film's clock. One number holds throughout. */
  vol: number | [number, number][];
  /** Seconds to fade out before `to`. */
  out?: number;
}
const LOUD = 0.5;
const TALK = 0.4; // while there is something to read
const FILL = TUNES.fight.bar; // the fight tune winds up for one bar, then drops

const [spot, steal, server, robbed, elements, hatch, wanted, revenge, close] = ["lurking", "Help", "No server", "Both ways", "Elements", "Hatch", "Wanted", "Take it back", "Close"].map(at);
const slam = wanted + 0.32;
const CUES: Cue[] = [
  { tune: "forest", from: 0, to: SLAM, bar: 8, vol: [[0, 0], [1.2, 0.3], [5, 0.3], [SLAM - 0.2, 0]] },
  { tune: "mischief", from: SLAM, to: steal + STEAL_CUT - 0.1, bar: 0, vol: [[SLAM, LOUD], [spot + 0.6, LOUD], [spot + 1.4, TALK], [spot + LEAD, TALK], [spot + LEAD + 0.8, LOUD]], out: 0.4 },
  // Out of the phone: the drop.
  { tune: "fight", from: steal + STEAL_CUT - FILL, to: steal + STEAL_LAND, bar: 0, vol: LOUD, out: 0.06 },
  // Caught!
  { tune: "mischief", from: steal + STEAL_END, to: robbed + RINGS - 0.35, bar: 12, vol: [[steal + STEAL_END, LOUD], [server + 0.6, LOUD], [server + 1.4, TALK], [server + LEAD, TALK], [server + LEAD + 0.8, LOUD], [robbed, LOUD], [robbed + 1.2, 0.3], [robbed + RINGS - 1.2, 0.26]], out: 0.8 },
  { tune: "fight", from: robbed + FIGHT_ON - FILL, to: robbed + LOST_LAND, bar: 0, vol: LOUD, out: 0.06 },
  { tune: "mischief", from: elements, to: hatch + GROW - 0.05, bar: 24, vol: [[elements, LOUD], [hatch + 0.6, LOUD], [hatch + 1.4, TALK], [hatch + LEAD, TALK], [hatch + LEAD + 0.8, LOUD]], out: 0.4 },
  // The poster is nailed up on the drop.
  { tune: "fight", from: slam - FILL, to: revenge + BACK_AT - 0.1, bar: 0, vol: [[slam, LOUD], [revenge + 0.4, LOUD], [revenge + 1.2, TALK], [revenge + LEAD, TALK], [revenge + LEAD + 0.8, LOUD]], out: 0.35 },
  { tune: "fight", from: revenge + BACK_AT, to: revenge + BACK_LAND, bar: 32, vol: LOUD + 0.04, out: 0.06 },
  { tune: "mischief", from: revenge + PARTY, to: close + 0.25, bar: 32, vol: LOUD, out: 0.6 },
  // Drums on tiptoe under the last words, then the tune's own last four bars.
  { tune: "fight", from: close + LOGO - 2 * FILL, to: close + LOGO, bar: 57, vol: 0.6, out: 0.05 },
  { tune: "fight", from: close + LOGO, to: close + CLOSE, bar: 67, vol: LOUD + 0.04, out: 0.5 },
];

const volumeOf = (c: Cue, t: number) =>
  (typeof c.vol === "number" ? c.vol : interpolate(t, c.vol.map((v) => v[0]), c.vol.map((v) => v[1]), clamp)) * interpolate(t, [c.to - (c.out ?? 0.02), c.to], [1, 0], clamp);

export const Launch = () => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#04080a" }}>
      <Preload />
      <Track name="Film">
        {BEATS.map(([name, length, Beat], i) => {
          const from = Math.round(START[i] * fps);
          return (
            <Sequence key={name} name={name} from={from} durationInFrames={Math.round((START[i] + length) * fps) - from}>
              <Beat />
            </Sequence>
          );
        })}
      </Track>
      <Track name="Music">
        {CUES.map((c, i) => (
          <Sequence key={i} name={`${c.tune}, bar ${c.bar}`} from={Math.round(c.from * fps)} durationInFrames={Math.round(c.to * fps) - Math.round(c.from * fps)} layout="none">
            <Audio src={TUNES[c.tune].src} trimBefore={Math.round(c.bar * TUNES[c.tune].bar * fps)} volume={(f) => HEADROOM * volumeOf(c, c.from + f / fps)} />
          </Sequence>
        ))}
      </Track>
    </AbsoluteFill>
  );
};

export const SCHEDULE = BEATS.map(([name], i) => [name, START[i]] as const);
