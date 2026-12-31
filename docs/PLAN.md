# Lurkwood: the plan

A hidden forest lies over the real world. Its creatures, the **Snatchlings**,
follow people around. You see the ones roaming near you, and you steal them.

No server. Phones talk to each other over Bluetooth with the Offline Protocol
SDK. The first version is a demo for a few phones, with timers in minutes.

## The point

Build the best den: collect all six kinds in all three forms, hunt the rarest,
raise them, and keep them. The journal remembers every form you ever had, so a
theft costs you the creature but not the progress.

## Core loop

1. **Spot.** The forest shows the Snatchlings roaming around nearby players.
2. **Steal.** Pick one, fight it with yours to weaken it, throw a snare. Lower
   HP means better odds.
3. **Keep it.** A stolen Snatchling starts with low loyalty. It fights worse
   and is easier to steal back until you have used it for a while.
4. **Grow.** Level up, train, evolve, equip relics.

A player picks up to three Snatchlings to **roam**. Only those can be stolen,
and only those earn food and XP over time. The rest are safe in the den. The
starter can roam, but it can never be stolen.

## Rules against hoarding

| Rule | What it does | Who enforces it |
|---|---|---|
| Snares | You hold 3, they refill slowly | Thief's phone |
| Same-victim cooldown | You cannot rob one person twice in a row | Victim's phone |
| Mercy shield | Losing one protects your others for a while | Victim's phone |
| Bubble shield | Costs food, protects one Snatchling, never all three | Victim's phone |
| Heat | Each theft makes you more wanted: weaker shields, bigger reward | Announced by the thief |
| Den size | Grows with trainer level | Own phone |

Everything the victim's phone enforces holds against a modified thief app.

## How a steal works

1. **Spot.** Each phone tells its neighbours, every few seconds, its trainer
   alias and roaming creatures, and passes on what it hears from others. Any
   player nearby can read it, so it holds no real names.
2. **Open.** The thief asks to raid one creature. The victim's phone checks
   shields and cooldowns, then answers with the creature's full record and a
   random seed. Only over the encrypted session.
3. **Fight.** The battle is deterministic: same creatures, seed and moves give
   the same result. It runs on the thief's phone. If the victim opens the app
   in time they take over their creature.
4. **Claim.** The thief sends the list of moves. The victim's phone replays the
   battle and checks that the snare really caught.
5. **Hand over.** The victim's phone first saves the creature as gone, then
   signs it over and sends it until the thief confirms.

**Invariant: at every moment at most one phone may use a creature.** A dropped
link can delay a creature, never duplicate it. This is why the victim saves
before sending, and why a sent creature is never taken back.

Without a server a modified app can still copy its own save. The signed
ownership chain exposes the copy when both meet; it cannot prevent it.

## Timers

| | Demo | Everyday |
|---|---|---|
| Snare refill | 3 min | 4 h |
| Same-victim cooldown | 10 min | 24 h |
| Mercy shield | 3 min | 8 h |
| Bubble shield | 5 min | 6 h |

All in `src/core/tuning.ts`.

## Build order

1. **Risky parts first.** Two phones find each other and finish a raid while
   the victim's phone is locked, both ways round. One creature goes from
   Blender to a sprite on a phone. If a locked iPhone is unreliable, its
   creatures "sleep" and cannot be robbed.
2. **Game rules.** Battle, capture, XP, evolution, loyalty. Plain TypeScript,
   no React, with tests and simulated battles for balance.
3. **Stealing over the mesh.** Ownership, hand-over, cooldowns. Kill the app
   and drop Bluetooth at each step.
4. **Screens.** Forest, battle, den, creature page, training, raid alert.
5. **Economy.** Snares, shields, heat, eggs, relics, revenge marker.
6. **Friendly 3v3 and Mac trainers.**
7. **Demo polish.** Sound, onboarding, reset, full two-phone run.

Later: heists, drifters, decoy shields.

## Art

Every creature is modelled in Blender by the scripts in `art/`, then rendered
to flat side-view sprites: chunky shapes, big eyes, painted colours, dark
outline. Each form has an idle loop, an attack and a hurt pose. Bounces,
flashes and faints are done in code. Six creatures, three forms each.

Miscrits: World of Adventure is the reference for the feel. Creatures, names
and art are our own.
