# Art guide

The look: Miscrits: World of Adventure. A painted storybook forest, chunky
creatures with big eyes, saturated colour, a dark outline. Everything is ours:
no Miscrits or Pokémon design is copied.

## Style

- **Shapes.** Big head (about half the height), short limbs, one feature you
  can recognise from the silhouette alone. Rounded, never spiky by accident.
- **Eyes.** Large, glossy, dark iris with one big and one small white
  highlight. Mischievous, not cute-blank: brows or lids carry the mood.
- **Shading.** Toon: two or three hard-edged tones plus a warm rim light, with
  a soft painted gradient on large areas. No realistic materials.
- **Outline.** Dark, warm brown `#2a1710`, never pure black, thicker on the
  outside than inside.
- **Light.** From the upper left, warm. Shadows lean blue-green.

## Palette

| Use | Colours |
|---|---|
| Forest night | `#0f1f1a` `#17342a` `#23513d` |
| Forest day | `#3f7a4a` `#79b356` `#c8dd7a` |
| Wood and UI | `#5b3a22` `#8a5a33` `#c98f4e` |
| Parchment | `#f4e6c1` `#e2c98f` |
| Glow | `#ffd36b` `#ff9d1f` |
| Fire | `#ff7a2f` `#ffb545` `#b8321a` |
| Water | `#3fb7d9` `#a4ecf2` `#1f5f9e` |
| Nature | `#6fbf4a` `#c9e265` `#2f6e3b` |
| Earth | `#b9895a` `#e0c08a` `#6d4a35` |
| Wind | `#b9d6e8` `#f3fbff` `#6f8fb5` |
| Lightning | `#ffe14d` `#b18cff` `#5b3fa8` |

## The Snatchlings

| Id | Element | Form 1 | Form 2 | Form 3 |
|---|---|---|---|---|
| `fox` | fire | Cindling: ember fox kit, tail tip smoulders | Smolderfox: longer, tail alight, singed ears | Pyrevulp: proud, mane and three tails of flame |
| `axolotl` | water | Plipple: round axolotl, feathery gills | Gillgulp: bigger mouth and belly, fin crest | Maelotl: long, whirlpool swirls, crown of gills |
| `jackalope` | nature | Twigbit: bunny with one twig antler | Bramblehare: two leafy antlers, thorny ruff | Thornlope: tall, flowering antlers, mossy mane |
| `mole` | earth | Pebblit: mole with a pebble back | Cragmole: rock plates, big claws | Terramaw: hulking, crystal-studded back |
| `owl` | wind | Hootle: round fluffy owlet | Gustrel: swept feathers, sharp brow | Tempestrix: great wings, cloud ruff |
| `moth` | lightning | Zizzle: fuzzy moth, spark antennae | Joltmoth: patterned wings, glowing spots | Stormwing: large bolt-shaped wings |

Each form must read as the same creature grown up, and every form needs its
own silhouette. Form 3 fills more of the frame than form 1.

## Sprite sheets

`assets/sprites/<id>-<form>.webp`, form 1 to 3. Transparent background.

- 448 x 448 px frames, 6 columns, 4 rows, no padding: 2688 x 1792.
- Frames 0-11: idle, loops without a jump, plays at 12 fps.
- Frames 12-19: attack, a lunge to the right and back, plays at 16 fps.
- Frames 20-21: hurt, squashed with eyes shut.
- Frames 22-23: empty.
- Side view turned a little towards the viewer, **facing right**.
- The ground is at y = 416 in every frame, and the creature is centred on x.
  No baked shadow: the game draws it.
- Under 900 KB each.

`assets/portraits/<id>-<form>.webp`: 256 x 256, head and shoulders, transparent.
