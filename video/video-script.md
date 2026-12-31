# Lurkwood launch video: script

**Vibe:** a storybook heist. Upbeat, cheeky, a little spooky at both ends.
**Length:** 2:37. **Format:** 1920 x 1080, 60 fps.
**Sound:** two high-energy tunes by Kevin MacLeod, cut on their bar lines, under the game's own effects and voices. **Credit needed wherever it is posted**, see `music/CREDITS.md`.
**Look:** the game's painted forest fills the frame and a phone stands in it. Words hang on wooden signs. Creatures loiter around the phone and watch.
**Touch:** a soft fingertip that lands on its button on the beat.
**Camera:** punch-ins on the phone, a slower forest behind it, shakes on hits. For big moments it dives into the phone and the fight fills the frame.
**Cast:** Robin (you), Wren, Zed, Old Bram. Stolen: Twigbit, then Hootle. Hero: Cindling. Late arrival: Zizzle.

**The point:** build the best den in the forest. Collect all six kinds, raise them, hunt the rarest, keep them. Said right after the logo, shown full near the end.

**The story:** you steal, you get robbed, you hatch a plan, you take it back.

**The score.** "Mischief Maker" (125 BPM) sneaks, "Movement Proposition" (126 BPM) fights. The drops land on: the logo, the fight bursting out of the phone, "Caught!", Defend, the WANTED poster, the revenge fight, the reunion and the last logo. The music stops dead while a snare shakes, while the phone rings and while Zizzle evolves. The element knockouts are on the beat, and the last hit falls as the lights go out.

**The numbers are real.** All three fights were played by `src/core/battle.ts` from fixed seeds (`v563`, `v0`, `v18`) and copied into `src/cast.ts`.

### The repeating feature beat

The phone slides to one side while the forest walks past. A sign drops in on ropes on the other side with a title and one or two sentences, and hangs until 4.3 s. Then it is yanked up, the phone returns to the middle and the feature plays.

---

## 0:00 · Cold open
Night. One pair of eyes opens. "There is a forest / right where you are standing". More eyes. "And everyone near you / has something you want". "So go take it." Flash: daylight, the logo lands, six Snatchlings jump into line. "Steal them. Raise them. Keep them."

## 0:10 · The point
"Build the best den in the forest" over 24 empty beds. "Collect all six kinds", "Raise them through three forms", "Hunt down the rarest" (the rims climb from common to legendary), "Keep them. Everyone wants them." A snare drops in and takes an owl.

## 0:18 · The phone lands
It drops out of the sky into the clearing, and the locals come to look.

## 0:20 · 1. See who's lurking
"Snatchlings follow people around. When another player comes near, theirs step into your forest."
Swipe from Zed to Wren, tap Twigbit, read its card, **Steal**, "Creeping closer...".

## 0:33 · 2. Help yourself
"Pick one you like and wear it down. The weaker it gets, the better your snare holds."
Ember Spit on the phone, then Blaze Rush, and the fight bursts out of the phone. Twigbit is left with 1 health. The snare button says **Now!** The music stops for three shakes. Caught.

## 0:53 · 3. No server. No internet.
"Phones talk straight to each other over Bluetooth. A creature lives on one phone at a time, so stealing it really moves it."
Both phones are in airplane mode. Twigbit flies out of Wren's and into yours.

## 1:04 · 4. Oh, it goes both ways
"Your phone rings even locked in a pocket. Jump in, and you fight the thief yourself, move by move."
The lock screen rings, **Thief!**, **Defend!**, then the same fight live on both phones. Two critical hits are not enough: Hootle is stolen.

## 1:25 · 5. Each one beats the next
Two rings of three knock each other over. "Hootle is wind. So bring lightning."

## 1:31 · 6. Hatch a plan
"Every new face you meet leaves you an egg. Feed what hatches, train it, and watch it evolve."
Wren's egg hatches into Zizzle, training, and then Zizzle grows into Joltmoth, full frame.

## 1:48 · Wanted
A poster of Zed. "Stealing makes you hot. At 50, everybody can see it."

## 1:52 · 7. Take it back
"A thief can't hide what it stole. Look for the red mask, and steal it home."
Arc Zap: 57, critical and super. Snared. Everybody jumps on Hootle.

## 2:13 · 8. Sleep easy
"Blow a bubble to keep thieves out. Tuck the rest up in your den."
Zed's fox sneaks up, leaps, and goes BOING.

## 2:19 · The full den
The beds fill up to "24 of 24 beds taken". "Now keep it that way."

## 2:23 · Close
"Keep your friends close. / Their Snatchlings, closer." The logo, all six final forms, "iPhone and Android, over Bluetooth", "Built on Offline Protocol". Cindling runs in and steals the last sign. Dark. Two eyes blink.

---

## Where it lives

| File | Holds |
|---|---|
| `src/Launch.tsx` | Beat order and lengths, music cues. Every start follows from the lengths |
| `src/beats.tsx` | One component per beat, on its own clock in seconds |
| `src/set.tsx` | Phone, camera, touch, hanging signs, onlookers, sounds |
| `src/screens.tsx` | The app's screens, driven by props. The forest uses the app's own layout code |
| `src/fight.tsx` | A fight as a list of acts, drawn on a phone or full frame |
| `src/cast.ts` | Creatures, trainers and the three real fights |
| `src/world.tsx`, `src/kit.tsx` | Forest and particles, boards, buttons and sprites |

Art, fonts and sounds are read from `../assets`; nothing is copied. The music is in `music/`.

```bash
cd video && npm install
npm run dev       # preview
npm run render    # out/lurkwood-launch.mp4, and a lighter -share copy
npm run lint
```
