# Lurkwood

A hidden forest lies over the real world. Its creatures, the Snatchlings, roam
around the people near you, and you steal them.

No server and no internet: phones find each other over Bluetooth with the
[Offline Protocol SDK](https://www.npmjs.com/package/@offline-protocol/mesh-sdk).
React Native, iPhone and Android.

- [The plan](docs/PLAN.md): the game and its rules
- [The protocol](docs/PROTOCOL.md): what phones say to each other
- [Showing it](docs/DEMO.md): a five-minute demo
- [SDK notes](docs/SDK-NOTES.md): what building this taught us
- [The art guide](docs/ART.md): the look, the creatures, the sprite format

## Run it

```bash
npm install
(cd ios && pod install)
scripts/build-ios.sh        # prints the path of the .app
scripts/build-android.sh    # prints the path of the .apk
```

A release build plays over the mesh. A debug build shows the screens over a
fake forest, so the interface can be worked on without a second phone.

Bluetooth needs real phones: a simulator or an emulator has none.

## Where things are

| Folder | What |
|---|---|
| `src/core` | Every rule, as pure TypeScript: battles, raids, saves |
| `src/net` | The mesh behind one small interface |
| `src/state` | The store that joins rules, mesh, save and screens |
| `src/ui` | Screens |
| `src/sound` | Music and effects |
| `bots` | Trainers that run on a Mac |
| `art` | Blender and sound scripts that build everything in `assets` |

## Test it

```bash
npx tsc --noEmit
npx jest
```

`__tests__/store.test.ts` runs two whole phones against each other in memory
and loses each message of a hand-over in turn. A creature must always end up on
one phone.
