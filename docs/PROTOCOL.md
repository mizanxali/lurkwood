# What Lurkwood phones say to each other

Everything goes through the Offline Protocol SDK: BLE only, one `appLabel`
(`lurkwood`), addresses are `off1…`. All bodies are JSON.

## Presence: service `lurkwood.v1`

Each phone registers the service and asks for others with `discoverServices`.
The descriptor is signed but readable by anyone nearby. `capabilities`:

| Key | Value |
|---|---|
| `a` | Trainer alias, at most 16 characters |
| `l` | Trainer level |
| `h` | Heat, 0 to 100 |
| `r` | Roaming creatures, a JSON array of `[id, species, level, rarityIndex, flags]` |
| `m` | Seconds of mercy shield left, 0 for none |

`flags` is a bit set: 1 starter, 2 bubble up, 4 being raided now.
`rarityIndex` counts from common = 0. Times are durations, never clock times,
because two phones' clocks differ.

`hop_count` 0 is a direct neighbour. A phone registers again whenever any of
this changes.

## Raids: service requests

Sent with `sendServiceRequest(host, 'lurkwood.v1', method, body)`. The host
answers a refusal with status `error` and `{code, message}`, using the codes in
`src/core/raid.ts`.

**A request that did not arrive sealed (`encrypted: false`) is answered
`error` with code `unsealed`.** The first request to a stranger starts the
session, so the thief waits a moment and asks again.

| Method | Body | Answer |
|---|---|---|
| `open` | `OpenRequest` | `OpenReply` |
| `claim` | `ClaimRequest` | `{verdict}`: `handed-over` or `noted` |

Both are safe to repeat. `open` gives the same raid again while it is running.
A `claim` for a raid already handed over answers `handed-over` again.

The thief sends `claim` when the fight ends for any reason, so the creature that
got away earns its reward.

## Hand-over: direct messages

Sent with `sendMessage`, encrypted, stored and retried by the SDK.

| `k` | Fields | Meaning |
|---|---|---|
| `give` | `c`: the creature, its new link last in `chain` | It is yours now |
| `got` | `id`: creature id, `n`: link number | Confirmed, stop sending |

The receiver checks that the link names both ends, that its key derives the
sender's address, and that the signature covers `linkText`. It writes the
creature to disk, then answers `got`. It answers `got` again for one it already
has. The giver sends `give` again whenever it meets the receiver, until `got`.

## Live defence: direct messages, `ephemeral`

| `k` | Fields | Meaning |
|---|---|---|
| `live` | `raid` | The owner opened the app and is defending |
| `turn` | `raid`, `n`: round, `a`: the thief's move, `hash` | The thief played round n |
| `move` | `raid`, `n`, `a` | The owner's choice for round n |

Once `live` arrives, the thief waits up to 12 s each round for `move`. With none
it uses instinct, exactly as if nobody were there. The log marks a round the
owner chose with `d`.

## Friendly duels: direct messages

| `k` | Fields |
|---|---|
| `duel?` | `id`, `alias`, `team`, `half`: random hex |
| `duel!` | `id`, `ok`, `team`, `half` |
| `dm` | `id`, `n`: round, `a`: action |
| `dq` | `id`: gave up |

The challenger is side 0. The battle seed is both halves joined, challenger
first. Each phone sends its move for round n and plays the round once it has
both, so both see the same fight.
