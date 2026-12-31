import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import assert from "node:assert/strict";
const { chromium } = createRequire(import.meta.url)("playwright-core");
const port = process.env.ALT ? 8962 : 8961;
const base = process.env.DUO_URL || "http://127.0.0.1:" + port + "/duo/";
const server = process.env.DUO_URL
  ? null
  : createServer((req, res) => {
      const file = new URL(req.url, base).pathname;
      if (!/^\/duo\/(?:[a-z.-]+)?$/.test(file)) {
        res.writeHead(404);
        res.end();
        return;
      }
      const path = "web" + (file.endsWith("/") ? file + "index.html" : file);
      try {
        const bytes = readFileSync(path);
        res.setHeader(
          "content-type",
          file.endsWith(".js")
            ? "text/javascript"
            : file.endsWith(".css")
              ? "text/css"
              : "text/html; charset=utf-8",
        );
        res.end(bytes);
      } catch {
        res.writeHead(404);
        res.end();
      }
    }).listen(port, "127.0.0.1");
const browser = await chromium.launch({
  channel: process.env.BROWSER || "chrome",
});
const sessions = [];
async function page(width) {
  const c = await browser.newContext({ viewport: { width, height: 930 } });
  sessions.push(c);
  const p = await c.newPage();
  // Offline CI uses an in-process topic bus across isolated browser contexts.
  if (process.env.DUO_TEST_BUS) {
    await p.exposeFunction("testPublish", async (topic, bytes) => {
      const pages = sessions.flatMap((context) => context.pages());
      await Promise.all(
        pages.map((peer) =>
          peer
            .evaluate(
              ([topic, bytes]) => window.testReceive?.(topic, bytes),
              [topic, bytes],
            )
            .catch(() => {}),
        ),
      );
    });
    await p.route("**/mqtt.min.js", (route) =>
      route.fulfill({
        contentType: "text/javascript",
        body: `
      window.mqtt={connect(url){
       const events={}
       setTimeout(()=>events.connect(),10)
       return {
        on(name,fn){events[name]=fn},
        subscribe(topic,opts,done){
          window.testReceive=(key,data)=>{if(topic===key)events.message(topic,new Uint8Array(data),{})}
          done(null,[{qos:0}])
        },
        publish(topic,data){window.testPublish(topic,Array.from(data))},
        end(){window.testReceive=null}
       }
      }}`,
      }),
    );
  }

  p.setDefaultTimeout(18000);
  p.on("pageerror", (e) => console.log("ERROR", e.message));
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().split("#")[0].slice(0, 130));
  });
  return p;
}
const act = (p, k) => p.click("[data-act=" + k + "]");
const cell = (p, k) => p.click('[data-cell="' + k + '"]');
try {
  const host = await page(1240),
    guest = await page(390);
  await host.goto(base);
  await guest.goto(base + "?lang=en");
  if (process.env.SHOTS)
    await host.screenshot({ path: process.env.TEMP + "/duo-entry.png" });
  if (process.env.ALT) await host.check("#backup");
  await host.fill("#nickname", "Çağrı");
  await guest.fill("#nickname", "İpek");
  await act(host, "host");
  const code = await host.textContent("code");
  await guest.fill("#key", code);
  await guest.click("form button");
  await Promise.all([
    host.waitForSelector(".online"),
    guest.waitForSelector(".online"),
  ]);
  for (const p of [host,guest]) assert.match(await p.innerText(".players"), /Çağrı[\s\S]*İpek/);
  console.log("Remote pairing OK");
  assert(await guest.isDisabled('[data-cell="0"]'));
  await cell(host, 0);
  await cell(guest, 5);
  await guest.reload();
  await guest.waitForSelector(".online");
  await cell(host, 1);
  await cell(guest, 6);
  const third = await page(650);
  await third.goto(base + "#join=" + code.replaceAll("-", ""));
  await third.click("form button");
  await third.waitForFunction(() =>
    document.querySelector(".connection")?.textContent.includes("iki oyuncu"),
  );
  console.log("Full room denied; resume OK");
  await third.close();
  await cell(host, 2);
  await cell(guest, 7);
  await cell(host, 3);
  await guest.waitForSelector(".win");
  assert.equal(await host.locator(".win").count(), 4);
  assert(
    await guest.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  );
  console.log("Orbit completed");
  if (process.env.SHOTS)
    await guest.screenshot({
      path: process.env.TEMP + "/duo-game.png",
      fullPage: true,
    });
  await host.selectOption("#choose", "pairs");
  await guest.waitForFunction(() =>
    document.querySelector(".again")?.textContent.includes("Twins"),
  );
  await act(host, "again");
  await act(guest, "again");
  await guest.waitForSelector(".pairs");
  const hidden = async (p) =>
    (await p.locator(".pairs button").allTextContents()).filter(
      (x) => x === "?",
    ).length;
  assert.equal(await hidden(host), 16);
  assert.equal(await hidden(guest), 16);
  await cell(guest, 0);
  await host.waitForFunction(
    () => document.querySelector(".pairs button")?.textContent !== "?",
  );
  assert.equal(await hidden(host), 15);
  const deck = await host.evaluate(
    () => JSON.parse(sessionStorage.getItem("mo-duet-v1")).room.state.deck,
  );
  await cell(
    guest,
    deck.findIndex((n) => n !== deck[0]),
  );
  await host.waitForFunction(
    () => document.querySelectorAll(".pairs button:enabled").length === 16,
  );
  assert.equal(await hidden(host), 16);
  await guest.waitForFunction(() =>
    [...document.querySelectorAll(".pairs button")].every(
      (x) => x.textContent === "?",
    ),
  );
  await cell(host, 0);
  await cell(host, deck.lastIndexOf(deck[0]));
  await guest.waitForSelector(".pairs .p1");
  assert.equal(await hidden(guest), 14);
  assert.equal(await hidden(host), 14);
  await host.reload();
  await host.waitForSelector(".online");
  assert.equal(await hidden(host), 14);
  assert.match(await host.innerText(".players"), /Çağrı[\s\S]*İpek/);
  console.log("Twins: both boards hidden, mismatch, match, reload OK");
  await host.goto(base + "?game=chess");
  if (process.env.ALT) await host.check("#backup");
  await act(host, "host");
  const chessCode = (await host.textContent("code")).replaceAll("-", "");
  await guest.goto(base + "?lang=en");
  await guest.fill("#key", base + "#join=" + chessCode);
  await guest.click("form button");
  await guest.waitForSelector(".online");
  const play = async (p, from, to) => {
    await p.click("[data-sq=" + from + "]:enabled");
    await p.click("[data-sq=" + to + "].legal, [data-sq=" + to + "].capture");
  };
  assert.equal(
    await guest.locator("[data-sq]").first().getAttribute("data-sq"),
    "h1",
  );
  await play(host, "e2", "e4");
  await guest.waitForSelector("[data-sq=e4]:has(.w[data-kind=p])");
  await act(guest, "undo");
  await act(host, "accept");
  await guest.waitForSelector("[data-sq=e2]:has(.w[data-kind=p])");
  await play(host, "f2", "f3");
  await play(guest, "e7", "e5");
  await guest.reload();
  await guest.waitForSelector(".online");
  await play(host, "g2", "g4");
  await play(guest, "d8", "h4");
  await host.waitForSelector(".again");
  await guest.waitForSelector(".again");
  assert.match(await guest.innerText("#turn"), /won/);
  assert.match(await host.innerText(".history"), /Qh4#/);
  for (const p of [host, guest])
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await act(host, "again");
  await act(guest, "again");
  await guest.waitForSelector("[data-sq=e2]:enabled");
  assert.equal(
    await guest.locator("[data-sq]").first().getAttribute("data-sq"),
    "a8",
  );
  console.log("Chess: invite, takeback, reload, checkmate, swapped seats OK");
  await guest.goto("about:blank");
  await host.goto("about:blank");
  await host.goto(base);
  await act(host, "pick2");
  if (process.env.ALT) await host.check("#backup");
  await act(host, "host");
  const key = (await host.textContent("code")).replaceAll("-", "");
  await guest.goto(base + "?lang=en#join=" + key);
  await guest.waitForFunction(
    () => document.querySelector("#key")?.value.length > 0,
  );
  await guest.click("form button");
  await cell(host, 1);
  await cell(guest, 23);
  await host.waitForSelector('[data-cell="23"].p2');
  console.log("Island and invite OK");
  guest.once("dialog", (d) => d.accept());
  await act(guest, "leave");
  await host.waitForFunction(() =>
    document.querySelector(".connection")?.textContent.includes("ayrıldı"),
  );
  await host.goto(base + "?game=chess&lang=tr");
  await host.fill("#nickname", "Mehmet");
  await host.fill("#second", "Sezen");
  await act(host, "local");
  assert.match(await host.innerText(".players"), /Mehmet[\s\S]*Sezen/);
  for (const mv of [
    "a2a4",
    "h7h5",
    "a4a5",
    "h5h4",
    "a5a6",
    "h4h3",
    "a6b7",
    "h3g2",
    "b7a8",
  ])
    await play(host, mv.slice(0, 2), mv.slice(2));
  await host.click("[data-promote=n]");
  assert.match(await host.innerText(".history"), /=N/);
  await act(host, "takeback");
  assert(await host.isVisible("[data-sq=b7]:has(.w[data-kind=p])"));
  const file = host.waitForEvent("download");
  await act(host, "pgn");
  assert.match(readFileSync(await (await file).path(), "utf8"), /White "Mehmet"[\s\S]*Black "Sezen"/);
  assert.equal((await file).suggestedFilename(), "duet-1.pgn");
  console.log("Leave notification, offline chess, promotion and PGN OK");
} finally {
  for (const c of sessions)
    for (const p of c.pages())
      console.log(
        await p
          .locator(".connection")
          .first()
          .textContent({ timeout: 500 })
          .catch(() => "-"),
      );
  await browser.close();
  server?.close();
}
