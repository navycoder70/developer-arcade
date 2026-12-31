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

import { engine } from "./web/duo/board.js";
function play(moves) {
  const s = start("chess");
  for (const mv of moves.split(" ")) assert(move(s, s.turn, mv), mv);
  return s;
}
test("chess rejects illegal moves, checkmate ends play and black wins", () => {
  const s = start("chess");
  for (const x of [0, null, "e2e5", "e2e4q", "a1a8", "e7e5"])
    assert.equal(move(s, 1, x), false);
  assert.equal(move(s, 2, "e2e4"), false);
  const mate = play("f2f3 e7e5 g2g4 d8h4");
  assert.equal(mate.reason, "mate");
  assert.equal(mate.winner, 2);
  assert(!move(mate, 1, "a2a3"));
});
test("castling, en passant, promotion and repetition survive replay", () => {
  const castle = play("e2e4 e7e5 g1f3 b8c6 f1e2 g8f6 e1g1");
  assert.equal(engine(castle).get("f1").type, "r");
  const ep = play("e2e4 a7a6 e4e5 d7d5 e5d6");
  assert.equal(engine(ep).get("d5"), undefined);
  const promo = play("a2a4 h7h5 a4a5 h5h4 a5a6 h4h3 a6b7 h3g2");
  assert(!move(promo, 1, "b7a8"));
  assert(move(promo, 1, "b7a8n"));
  assert.equal(engine(promo).get("a8").type, "n");
  assert.equal(engine(castle).get("g1").type, "k");
  const draw = play("g1f3 g8f6 f3g1 f6g8 g1f3 g8f6 f3g1 f6g8");
  assert.equal(draw.reason, "repeat");
  assert.equal(draw.winner, 3);
});
test("both players must approve a takeback or draw, colors alternate", () => {
  const r = lobby("chess", "a");
  const send = (id, type, i) => apply(r, id, { type, i, rev: r.rev });
  assert(send("b", "join"));
  assert(send("a", "move", "e2e4"));
  assert(send("a", "undo"));
  assert(!send("a", "accept"));
  assert(send("b", "accept"));
  assert.equal(r.state.moves.length, 0);
  assert(send("b", "draw"));
  assert(send("a", "decline"));
  assert(send("a", "draw"));
  assert(send("b", "accept"));
  assert.equal(r.state.winner, 3);
  assert(send("a", "again"));
  assert(send("b", "again"));
  assert.equal(r.state.white, 2);
  assert(send("b", "move", "d2d4"));
  assert(send("a", "resign"));
  assert.deepEqual(r.wins, [0, 1]);
});
test("invite link can be pasted instead of a bare code", () => {
  const c = token();
  assert.equal(normalize("https://example.org/?lang=tr#join=" + c), c);
});

import { chooseMove } from "./web/duo/computer.js";
import { Chess } from "./web/duo/chess.js";
test("AI levels return legal moves without altering the position",()=>{
 const history=["e2e4","e7e5","g1f3"];
 const board=new Chess();
 for(const m of history)board.move(m);
 for(const level of ["easy","medium","hard"]){
   const move=chooseMove(history,level,{budget:120});
   assert(board.moves({verbose:true}).some(m=>m.lan===move));
 }
 assert.deepEqual(history,["e2e4","e7e5","g1f3"]);
});
test("search finds mate and handles terminal positions",()=>{
 const trap=["f2f3","e7e5","g2g4"];
 for(const level of ["medium","hard"]){
   assert.equal(chooseMove(trap,level),"d8h4");
   assert.equal(chooseMove([...trap,"d8h4"],level),null);
 }
 assert.equal(chooseMove([],"hard",{fen:"7k/5Q2/6K1/8/8/8/8/8 b - - 0 1"}),null);
});
test("promotion and a repeated position",()=>{
 assert.equal(chooseMove([],"medium",{fen:"7k/P7/8/8/8/8/8/7K w - - 0 1"}),"a7a8q");
 const loop=["g1f3","g8f6","f3g1","f6g8"];
 assert.equal(chooseMove([...loop,...loop],"hard"),null);
});
