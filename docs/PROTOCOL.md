# What Lurkwood phones say to each other

Everything goes through the Offline Protocol SDK: BLE only, one `appLabel`
(`lurkwood`), addresses are `off1…`. All bodies are JSON.

## Presence: direct messages, never stored

Each phone sends `here` to every direct neighbour (`neighbor_discovered`) when
the link comes up, on a change, and every 10 s. A phone whose game is not on
screen has no running timers, so it also answers a `here` with its own when one
is due. It is
`ephemeral`: sealed, sent once, never acknowledged or resent.

```
{ "k": "here", "c": caps, "y": [tag, ...], "o": [[address, caps, hops, age], ...] }
```

`c` is about the sender. `y` lists the neighbours it hears itself, each by the last
8 characters of the address. **A phone that keeps hearing a neighbour whose `y`
leaves it out for 25 s restarts its Bluetooth**, because its side of that link is
dead: after the other app restarts, an iPhone can go on hearing it while
everything it sends is lost. `o` passes on up to six other trainers it hears from,
with how many hops away from the sender they are and how many seconds ago they
were heard. An entry past 3 hops or 35 s is dropped, so a trainer who left fades
out. What `o` says is hearsay: anything that matters is asked of the trainer
itself, end to end.

`caps`:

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

**Never find trainers with `discoverServices` on a timer.** A query is a stored,
acknowledged message to every peer met in the last 30 minutes. Asked every 8 s
with a few trainers gone, it filled a Bluetooth link for good, and a creature
being handed over took 3 min 40 s to cross.

## Raids: service requests

The service `lurkwood.v1` is registered only so that these arrive.

Sent with `sendServiceRequest(host, 'lurkwood.v1', method, body)`. The host
answers a refusal with status `error` and `{code, message}`, using the codes in
`src/core/raid.ts`.

**A request that did not arrive sealed (`encrypted: false`) is answered
`error` with code `unsealed`.** The first request to a stranger starts the
session with a direct neighbour. Across a relay only a message does, so the
thief sends `{k: 'hi'}`, which is otherwise ignored, waits a moment and asks
again.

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

## Live defence: direct messages

| `k` | Fields | Meaning |
|---|---|---|
| `live` | `raid` | The owner opened the app and is defending |
| `turn` | `raid`, `log` | Every round played so far. The fight waits at the next one |
| `move` | `raid`, `n`, `a` | The owner's choice for round `n`, counting from 1 |

The thief answers `live` with `turn`, and sends `turn` again after every round,
the last one included. `turn` carries the whole log, so a lost one does no harm.
It never carries the thief's next move. Once both have chosen, the thief's phone
plays the round. It waits up to 12 s for `move`; with none it uses instinct,
exactly as if nobody were there. The log marks a round the owner chose with `d`.

Sent `ephemeral` when there is a direct link, as an ordinary message otherwise.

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
