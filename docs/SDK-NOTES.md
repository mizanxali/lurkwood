# What Lurkwood learned about the SDK

`@offline-protocol/mesh-sdk` 0.36.0, iPhone 16 (iOS 27.2) and Galaxy M17
(Android 17), 28 December 2026. Each was seen on the phones or read in the code
as said.

1. **`discoverServices` on a timer floods Bluetooth.** Each query is a stored,
   acknowledged message to every peer in `known_peers` (kept 30 minutes) and is
   retried up to 10 times. Asked every 8 s with some peers gone, the retry queues
   stood at 53 and 73, the link carried about 11 fragments a second without
   pause, and a hand-over took 3 min 40 s. With neighbour messages instead: 6
   fragments in 10 s, nothing queued, 0.9 s. Queries could be sent without
   acknowledgement, or the guide could warn against polling.
2. **An iPhone's link can go one-way when the Android app restarts.** The iPhone
   keeps receiving, while everything it sends expires with "Message
   characteristic not found - discovering services". In `BleManager.swift` that
   branch only rediscovers when `peripheral.services` is nil or empty; after a
   restart the list may be neither, and lack our service. That is a reading of
   the code, not proven to be the cause. Restarting the transport
   (`disableTransport('ble')`, then `enableTransport('ble')`) recovers it, and
   Lurkwood does that itself (`src/net/presence.ts`).
3. **A new identity over a live link leaves peers bound to the old one.** Seen
   after wiping the identity in a running app. Lurkwood keeps the address.
4. **`service_discovered.hop_count` can be 0 across a relay.**
5. **A service request across a relay never starts a secure session.** An
   ordinary message does.
6. **React Native 0.89 needs NDK 28.2.** Built with 27.1, the app compiles and
   dies at launch: "couldn't find DSO to load: libfbjni.so", from a C++ runtime
   without `__cxa_init_primary_exception`.
