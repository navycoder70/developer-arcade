# Dev Arcade

[Play in English](https://navycoder70.github.io/arcade/?lang=en) · [Türkçe oyna](https://navycoder70.github.io/arcade/?lang=tr)

Nine short, original puzzles across three skills.

- Load balancing. Pack a fixed sequence of jobs onto servers without exceeding capacity. Undo and replay decisions.
- SQL hunt. Find a predicate that selects exactly the target set. A local predicate simulator checks the selected rows.
- AI threshold. Explore the cost of false positives and missed positives on labeled synthetic scores.

Completion is stored locally per level. No login or tracking. Use Node 22 for tests and Python 3 for preview.

```sh
npm test
python -m http.server 8000 --directory web
```

Tests enumerate possible server assignments, verify filter targets and evaluate threshold minima. Lesson data is fixed to make decisions reproducible.

## Duet · Two-player rooms

[Play together](https://navycoder70.github.io/arcade/duo/?lang=en) · [İki kişilik oyunlar](https://navycoder70.github.io/arcade/duo/?lang=tr)

Pick Orbit, Twins or Island Hop. Create a room and privately send the link or code to one friend. The guest joins with one click after opening the link. Keep the host tab open. After a win, the host can change games. Both players must agree to a rematch.

The host owns the game state. Turns are checked against a revision and snapshots omit face-down cards for the guest. Reconnect within the same tab uses sessionStorage. A room contains two seats and is not a persistent account. Anyone with the invite can access the room before it fills. This casual demo assumes trusted players and is not cheat-proof.

Game packets travel over MQTT with TLS through public EMQX or HiveMQ test brokers. Web Crypto encrypts the game payload using a key derived from the random invite. Brokers see connection metadata and topic traffic. Never enter a personal password. No guaranteed availability. If a network blocks the connection, create a new room with the alternate server option and send the new code.

Run npm ci and npm test with Node 22. For a real relay test install playwright-core and Chrome, then run npm run online. Set ALT=1 to test the alternate broker or DUO_URL to test a published page. The browser client is vendored from the locked mqtt package with its license. Copy dist/mqtt.min.js and LICENSE.md from node_modules/mqtt to web/duo/ when upgrading, retaining the mqtt-LICENSE.md name.
