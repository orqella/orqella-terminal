import test from "node:test";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

test("rotation, pause, reconnect and close keep the same shell without replay", async t => {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 700 } });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  await page.addInitScript(() => {
    const session = { id: "one", title: "Example", status: "running" };
    window.writes = [];
    window.sockets = [];
    window.orqella = {
      ready(fn) { fn({node:{name:"Studio"}}); },
      onContext(fn) { window.pause = paused => fn({node:{name:"Studio"}, paused}); },
      async call(method, args) {
        if (method !== "backend.request") return {};
        if (args.method !== "GET") writes.push(args.method);
        return { ws_token:"mock", sessions:[session] };
      },
    };
    window.WebSocket = class {
      static OPEN = 1;
      constructor() {
        sockets.push(this);
        setTimeout(() => {
          this.readyState = 1;
          this.onopen();
          this.onmessage({data: JSON.stringify({type:"ready",session})});
        }, 30);
      }
      send(raw) { const p = JSON.parse(raw); if (p.type === "input") writes.push(p.data); }
      close() { this.readyState = 3; this.onclose(); }
    };
  });
  await page.goto(new URL("../ui/index.html", import.meta.url).href);
  const ready = n => page.waitForFunction(n => sockets.length === n && sockets.at(-1).readyState === 1, n);
  await ready(1);
  assert.match(await page.locator("#machine").innerText(), /Studio.*detaches.*Restart/);
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("a");
  await page.setViewportSize({ width: 700, height: 360 });
  await page.evaluate(() => pause(true));
  await page.keyboard.type("b");
  await page.evaluate(() => pause(false));
  await ready(2);
  await page.keyboard.type("c");
  await page.evaluate(() => sockets.at(-1).close());
  await ready(3);
  await page.click("[data-close-tab]");
  assert.match(await page.locator("#closeText").innerText(), /Stop Example on Studio.*detach/);
  await page.click("#closeCancel");
  assert.deepEqual(await page.evaluate(() => writes), ["a","c"]);
  assert.deepEqual(errors, []);
});
