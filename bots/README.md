# Mac trainers

Players that live on this Mac. Each one runs the phone game's own store and
rules (`src/state/store.ts`, `src/core`), joins the mesh through
`offline-protocol-service`, and is played by `brain.ts`, which presses the same
buttons a person would. To a phone it is just another trainer.

## Set up, once

```bash
cd bots
uv venv --python 3.14 .venv
uv pip install --python .venv/bin/python offline-protocol-sdk==0.36.0
```

The terminal needs Bluetooth: System Settings, Privacy & Security, Bluetooth.

## Run

```bash
node bots/run.mjs --name bramwick            # steady and strong
node bots/run.mjs --name nettle --steal      # goes after phones
node bots/run.mjs --name pip                 # weak, five eggs
node bots/run.mjs --name nettle --fresh      # forgets who it was
```

Any other `--name` is an ordinary trainer. Ctrl-C leaves cleanly. Saves and
identities are kept in `bots/state/<name>`, with the service's own log.

One trainer per terminal. **The first one started has the radio; the others go
through it**, because a phone keeps a single Bluetooth link to a Mac, bound to
the first trainer it heard. Phones reach the others one hop further on. When
the first one leaves, another takes the radio, in about five seconds.

## Orders

```bash
node bots/ctl.mjs nettle look                 # who is in sight, with creature ids
node bots/ctl.mjs nettle raid Mizan owl       # alias or address; id, species or nothing
node bots/ctl.mjs nettle raid Mizan 9de7996a4eced33b
node bots/ctl.mjs nettle duel "Old Bramwick"
node bots/ctl.mjs nettle save
node bots/ctl.mjs nettle die-at give          # dies between the save and the send
node bots/ctl.mjs nettle help
```

`raid` answers when it is over: `stolen`, how the fight ended, or `refused` and
why. The exit code is 0 only if the order worked. `--script FILE` runs the same
orders, one a line, then leaves; it stops at the first that fails:

```
meet Mizan 60
raid Mizan owl
wait 5
save
```

## Test

```bash
npx jest __tests__/bots                       # no engine, no radio
node --test bots/*.test.mjs                   # real engines, no radio
```
