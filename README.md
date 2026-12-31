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

Pick Orbit, Twins, Island Hop or [Chess](https://navycoder70.github.io/arcade/duo/?lang=en&game=chess). Use **Play on one device** to pass the device between turns without a relay. For separate devices, choose a game. Create a room and privately send the link or code to one friend. The guest joins with one click after opening the link. Keep the host tab open. After a win, the host can change games. Both players must agree to a rematch.

The host owns the game state. Turns are checked against a revision and snapshots omit face-down cards for the guest. Reconnect within the same tab uses sessionStorage. A room contains two seats and is not a persistent account. Anyone with the invite can access the room before it fills. This casual demo assumes trusted players and is not cheat-proof.

Game packets travel over MQTT with TLS through public EMQX or HiveMQ test brokers. Web Crypto encrypts the game payload using a key derived from the random invite. Brokers see connection metadata and topic traffic. Never enter a personal password. No guaranteed availability. After six seconds without peer messages the browser also tries the other relay with the same invitation. Both players can paste either a complete invite or the short code. A blocked network may prevent both connections.

Run npm ci and npm test with Node 22. For a real relay test install playwright-core and Chrome, then run npm run online. Set ALT=1 to test the alternate broker or DUO_URL to test a published page. The browser client is vendored from the locked mqtt package with its license. Copy dist/mqtt.min.js and LICENSE.md from node_modules/mqtt to web/duo/ when upgrading, retaining the mqtt-LICENSE.md name.

### Chess and Twins

- Select a piece and a marked destination. A ring marks captures. Both players may flip the board and download PGN. White alternates each round. A takeback or agreed draw requires both players online. A move cancels any open offer.
- The engine handles castling, en passant, underpromotion, checkmate, stalemate and insufficient material. The casual rules automatically draw after threefold repetition or fifty moves without a pawn move or capture. No clock is used. Moves are replayed from the starting position on reconnect.
- The browser uses the vendored ESM distribution of chess.js 1.4.0 with its BSD license in web/duo/chess-LICENSE.txt. Only the source map footer is removed.
- Twins uses the same visibility rules for both boards. A mismatched pair stays up until the second client has received the reveal, then flips back after 1.55 seconds. The host stores the full deck in tab state, so trusted friends should play together.
- Browser regression tests use two isolated contexts. Run `DUO_TEST_BUS=1 node duo-check.mjs` with playwright-core and Chrome for an offline run. Omit the variable for real relay testing.

## 3D chess

[Play against the computer](https://navycoder70.github.io/arcade/duo/?game=chess&lang=en). Choose either color. The computer runs locally in a module worker. Beginner sometimes misses captures. Intermediate searches up to two plies. Advanced uses iterative deepening up to five plies with a 1.35 second search budget and limited extra capture search. Levels have no measured Elo. The AI uses chess.js 1.4 internal move operations on a disposable board. Run the tactical tests when upgrading. All returned moves are validated by the main game.

The 3D board uses original procedural geometry and Three.js 0.180.0 (MIT, web/duo/three-LICENSE.txt). Copy three.module.min.js and three.core.min.js together from the same release. A flat SVG board is available without WebGL2. Render on demand. Capture and mate shake can be disabled and respect reduced motion. Run node chess-check.mjs with playwright-core and Chrome installed, or set BROWSER=msedge. Set REQUIRE_VOLUME=1 to require WebGL2.
