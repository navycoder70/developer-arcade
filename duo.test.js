import test from "node:test";
import assert from "node:assert/strict";
import {
  apply,
  move,
  start,
  lobby,
  allowed,
  hide,
  view,
} from "./web/duo/rules.js";
import { channel, token, normalize, isCode } from "./web/duo/relay.js";
test("invite and payload round trip", async () => {
  const c = token();
  assert(isCode(normalize(c)));
  const sender = await channel(c),
    receiver = await channel(c);
  assert.equal(sender.topic, receiver.topic);
  assert(!sender.topic.includes(c));
  const msg = { type: "move", i: 2 };
  assert.deepEqual(await receiver.open(await sender.seal(msg)), msg);
});
test("room seats, turns, revisions and simultaneous votes", () => {
  const r = lobby("orbit", "a");
  assert(apply(r, "b", { type: "join" }));
  assert(!apply(r, "c", { type: "join" }));
  assert(!apply(r, "b", { type: "move", rev: r.rev, i: 0 }));
  for (const [turn, i] of [0, 5, 1, 6, 2, 7, 3].entries()) {
    const cmd = { type: "move", rev: r.rev, i };
    assert(apply(r, turn % 2 ? "b" : "a", cmd));
    assert(!apply(r, "a", cmd));
  }
  assert.deepEqual(r.wins, [1, 0]);
  assert(apply(r, "a", { rev: r.rev, type: "game", game: "isles" }));
  const vote = { rev: r.rev, type: "again", next: "isles", round: 1 };
  assert(apply(r, "a", vote));
  assert(apply(r, "b", vote));
  assert.equal(r.state.game, "isles");
  assert.equal(r.state.turn, 2);
  assert(!apply(r, "a", vote));
});
test("board boundaries and diagonal win", () => {
  const s = start("orbit");
  for (const i of [0, 1, 6, 2, 12, 3, 18]) assert(move(s, s.turn, i));
  assert.equal(s.winner, 1);
  assert(!move(s, 1, 4));
});
test("twins never exposes face-down cards in snapshots", () => {
  const s = start("pairs");
  assert(view(s).deck.every((x) => x === -1));
  const other = s.deck.findIndex((x) => x !== s.deck[0]);
  move(s, 1, 0);
  assert(!move(s, 1, 0));
  move(s, 1, other);
  assert(!move(s, 1, 2));
  assert(hide(s));
  assert.equal(s.turn, 2);
  for (let i = 0; i < 8; i++) {
    assert(move(s, 2, s.deck.indexOf(i)));
    assert(move(s, 2, s.deck.lastIndexOf(i)));
  }
  assert.equal(s.winner, 2);
});
test("islands enforce adjacency, block visited cells and end", () => {
  const s = start("isles");
  assert(!move(s, 1, 6));
  assert(!move(s, 1, 24));
  for (let i = 0; i < 24 && !s.winner; i++)
    assert(
      move(
        s,
        s.turn,
        s.grid.findIndex((_, k) => allowed(s, k)),
      ),
    );
  assert(s.winner);
  assert(!s.grid.some((_, k) => allowed(s, k)));
});
