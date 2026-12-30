import test from "node:test";
import assert from "node:assert/strict";
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");

async function openTerminal(t, { recovery = false, saved = null, sessions = null, readyCount = 1 } = {}) {
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 360, height: 700 }, hasTouch: true });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", err => errors.push(err.message));
  await page.addInitScript(({ recovery, saved, sessions }) => {
    const session = { id: "one", title: "Example", status: "running" };
    window.writes = [];
    window.sockets = [];
    window.checkpoints = [];
    if (recovery) Object.defineProperty(navigator, "clipboard", { value: {
      async readText() { throw Error("Unavailable"); },
    } });
    window.orqella = {
      ready(fn) { fn({node:{name:"Studio"}, ...(recovery && { view_state: 1 })}); },
      onContext(fn) { window.pause = paused => fn({node:{name:"Studio"}, paused}); },
      async viewState({ restore }) {
        if (!await restore(saved)) throw Error("Restore rejected");
        return { async save(value, options) { checkpoints.push(structuredClone({ value, options })); } };
      },
      async call(method, args) {
        if (method !== "backend.request") return {};
        if (args.method !== "GET") writes.push(args.method);
        return { ws_token:"mock", sessions:sessions || [session] };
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
  }, { recovery, saved, sessions });
  await page.goto(new URL("../ui/index.html", import.meta.url).href);
  const ready = n => page.waitForFunction(n => sockets.length === n && sockets.at(-1).readyState === 1, n);
  if (readyCount) await ready(readyCount);
  return { page, ready, errors };
}

test("mobile modifiers apply once to soft keyboard input, including combined Ctrl+Alt", async t => {
  const { page, errors } = await openTerminal(t);
  const key = name => page.locator("#keysPrimary").getByRole("button", { name, exact: true });
  const ctrl = key("Ctrl"), alt = key("Alt");
  await page.locator(".xterm-helper-textarea").focus();
  await ctrl.tap();
  assert.equal(await ctrl.getAttribute("aria-pressed"), "true");
  // Soft keyboards can commit text without a keydown or keypress.
  await page.keyboard.insertText("c");
  assert.deepEqual(await page.evaluate(() => writes), ["\x03"]);
  assert.equal(await ctrl.getAttribute("aria-pressed"), "false");
  await page.keyboard.insertText("c");
  await alt.tap();
  await page.keyboard.insertText("b");
  assert.equal(await alt.getAttribute("aria-pressed"), "false");
  await ctrl.tap();
  await alt.tap();
  await page.keyboard.insertText("D");
  await ctrl.tap();
  await page.keyboard.type("z");
  await alt.tap();
  await alt.tap();
  await page.keyboard.type("x");
  assert.deepEqual(await page.evaluate(() => writes), ["\x03", "c", "\x1bb", "\x1b\x04", "\x1a", "x"]);
  assert.deepEqual(errors, []);
});

test("renderer restoration reattaches only the saved terminal and never inserts a saved paste", async t => {
  const { page, errors } = await openTerminal(t, { recovery: true, saved: {
    sessions: [{ id: "one", created: "" }], active: "one",
    drafts: [{ session: "one", text: "unsent command", uncertain: true }],
  } });
  assert.deepEqual(await page.evaluate(() => writes), []);
  await page.locator("#menuButton").tap();
  await page.locator("#savedPastes").click();
  assert.match(await page.locator("#textSheetInput").inputValue(), /insertion unconfirmed.*\nunsent command/);
  assert.equal(await page.locator("#textSheetInput").getAttribute("readonly"), "");
  await page.locator("#textSheetOk").click();
  assert.deepEqual(await page.evaluate(() => writes), []);
  await page.locator("#menuButton").tap();
  await page.locator('[data-menu="paste"]').click();
  assert.equal(await page.locator("#textSheetInput").inputValue(), "unsent command");
  await page.locator("#textSheetInput").fill("new unsent text");
  await page.waitForFunction(() => checkpoints.at(-1)?.value.drafts[0]?.text === "new unsent text");
  await page.locator("#textSheetCancel").click();
  assert.deepEqual(await page.evaluate(() => writes), []);
  assert.deepEqual(errors, []);
});

test("ended or replaced saved terminals do not create a new shell during recovery", async t => {
  const { page, errors } = await openTerminal(t, { recovery: true, readyCount: 0, saved: {
    sessions: [{ id: "one", created: "original" }], active: "one", drafts: [],
  }, sessions: [{ id: "one", created_at: "replacement", title: "Different", status: "running" }] });
  await page.locator("#emptyState").waitFor();
  assert.deepEqual(await page.evaluate(() => ({ writes, sockets: sockets.length })), { writes: [], sockets: 0 });
  assert.deepEqual(errors, []);
});

test("modifiers work with the key bar and palette, and skip terminal replies and paste", async t => {
  const { page, errors } = await openTerminal(t);
  const key = name => page.locator("#keysPrimary").getByRole("button", { name, exact: true });
  const ctrl = key("Ctrl"), alt = key("Alt");
  await ctrl.tap();
  // Tapping the modifier with the keyboard closed should focus the terminal.
  assert.equal(await page.evaluate(() => document.activeElement.classList.contains("xterm-helper-textarea")), true);
  await page.evaluate(() => {
    const data = new TextEncoder().encode("\x1b[6n").buffer;
    sockets.at(-1).onmessage({ data });
  });
  await page.waitForFunction(() => writes.length === 1);
  assert.equal(await ctrl.getAttribute("aria-pressed"), "true");
  await page.keyboard.insertText("C");
  await alt.tap();
  await key("←").tap();
  await ctrl.tap();
  await page.locator("#menuButton").tap();
  await page.locator("#keyPalette").getByRole("button", {name: "Space", exact: true}).tap();
  await ctrl.tap();
  await page.locator(".xterm-helper-textarea").evaluate(input => {
    const clipboardData = new DataTransfer();
    clipboardData.setData("text/plain", "c");
    input.dispatchEvent(new ClipboardEvent("paste", { bubbles: true, cancelable: true, clipboardData }));
  });
  assert.equal(await ctrl.getAttribute("aria-pressed"), "false");
  await alt.tap();
  await page.keyboard.insertText("word");
  await page.keyboard.insertText("b");
  assert.deepEqual(await page.evaluate(() => writes), ["\x1b[1;1R", "\x03", "\x1b[1;3D", "\x00", "c", "word", "b"]);
  assert.deepEqual(errors, []);
});

test("rotation, pause, reconnect and close keep the same shell without replay", async t => {
  const { page, ready, errors } = await openTerminal(t);
  assert.match(await page.locator("#machine").innerText(), /Studio.*detaches.*Restart/);
  await page.locator(".xterm-helper-textarea").focus();
  await page.keyboard.type("a");
  await page.setViewportSize({ width: 700, height: 360 });
  await page.getByRole("button", { name: "Ctrl", exact: true }).tap();
  await page.evaluate(() => pause(true));
  await page.keyboard.type("b");
  await page.evaluate(() => pause(false));
  await ready(2);
  await page.keyboard.type("c");
  await page.getByRole("button", { name: "Alt", exact: true }).tap();
  await page.evaluate(() => sockets.at(-1).close());
  await ready(3);
  await page.keyboard.insertText("d");
  await page.click("[data-close-tab]");
  assert.match(await page.locator("#closeText").innerText(), /Stop Example on Studio.*detach/);
  await page.click("#closeCancel");
  assert.deepEqual(await page.evaluate(() => writes), ["a","c","d"]);
  assert.deepEqual(errors, []);
});
