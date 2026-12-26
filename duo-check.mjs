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
      if (!/^\/duo\/(?:[a-z.]+)?$/.test(file)) {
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
const browser = await chromium.launch({ channel: "chrome" });
const sessions = [];
async function page(width) {
  const c = await browser.newContext({ viewport: { width, height: 930 } });
  sessions.push(c);
  const p = await c.newPage();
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
  await act(host, "host");
  const code = await host.textContent("code");
  await guest.fill("#key", code);
  await guest.click("form button");
  await Promise.all([
    host.waitForSelector(".online"),
    guest.waitForSelector(".online"),
  ]);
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
  await cell(guest, 0);
  await host.waitForFunction(
    () => document.querySelector(".pairs button")?.textContent !== "?",
  );
  console.log("Rematch and pair reveal OK");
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
