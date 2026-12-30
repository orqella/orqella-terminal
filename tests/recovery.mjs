import assert from "node:assert/strict";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const kit = process.env.ORQELLA_SHELL_KIT;
test("Surface Host restores terminal tabs without creating replacement shells", {
  skip: !kit && "requires ORQELLA_SHELL_KIT", timeout: 60000,
}, async t => {
  const { machine } = await import(join(kit, "conformance/fleet.mjs"));
  const { destinationPath } = await import(join(kit, "destinations.js"));
  const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || "playwright");
  const hub = await machine(t, { machineId: "desk" });
  const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  await hub.unlock(page, "/__orqella/recovery");
  const api = hub.origin + "/api/v1", headers = { "X-Orqella": "1" };
  const installed = await page.request.post(api + "/modules/install", {
    headers, data: { path: fileURLToPath(new URL("../", import.meta.url)) },
  });
  assert.equal(installed.status(), 200);
  const inventory = await (await page.request.get(api + "/nodes/local/modules")).json();
  const module = inventory.find(item => item.id === "terminal");
  const grant = await page.request.post(api + "/nodes/local/modules/terminal/permissions/reviewed", {
    headers, data: { permission_revision: module.permission_revision,
      permissions: ["backend", "storage"], sandbox_acknowledged: true },
  });
  assert.equal(grant.status(), 200);
  assert.ok(!(await grant.json()).sidecar_error);
  const rpc = async (path, method = "GET", body) => {
    const response = await page.request.post(api + "/modules/terminal/rpc", {
      headers, data: { method: "backend.request", params: { path, method, body } },
    });
    const result = await response.json();
    assert.equal(result.ok, true, JSON.stringify(result));
    return result.result;
  };
  const one = (await rpc("/api/sessions", "POST", { title: "One", cwd: hub.home, shell: "/bin/sh" })).session;
  const two = (await rpc("/api/sessions", "POST", { title: "Two", cwd: hub.home, shell: "/bin/sh" })).session;
  let creates = 0;
  page.on("request", request => {
    if (!request.url().endsWith("/terminal/rpc") || request.method() !== "POST") return;
    const { method, params } = request.postDataJSON();
    if (method === "backend.request" && params.method === "POST" && params.path === "/api/sessions") creates++;
  });
  await page.goto(hub.origin + destinationPath({
    version: 1, hub: "desk", kind: "module", node: "local", machine: "desk", module: "terminal",
  }));
  await page.getByRole("tab", { name: / · Two$/ }).click();
  await page.waitForFunction(async id => {
    const { openRecoveryStore } = await import("/__orqella/view-assets/recovery-store.js");
    const store = openRecoveryStore();
    try { return (await store.list()).some(row => row.state.active === id); }
    finally { await store.close(); }
  }, two.id);
  await page.reload();
  await page.locator('[role="tab"][aria-selected="true"]').waitFor();
  // PTYs may set their title through OSC; attachment identity is the session ID.
  await page.waitForFunction(async id => {
    const { openRecoveryStore } = await import("/__orqella/view-assets/recovery-store.js");
    const store = openRecoveryStore();
    try { return (await store.list()).some(row => row.root === history.state.orqellaView && row.state.active === id); }
    finally { await store.close(); }
  }, two.id);
  assert.equal(await page.getByRole("tab").count(), 2);
  assert.equal(creates, 0);
  assert.deepEqual((await rpc("/api/sessions")).sessions.map(session => session.id).sort(), [one.id, two.id].sort());
  await rpc(`/api/sessions/${one.id}`, "DELETE");
  await rpc(`/api/sessions/${two.id}`, "DELETE");
  await page.reload();
  await page.frameLocator("main > iframe").locator("#emptyState").waitFor();
  assert.equal(creates, 0);
  assert.deepEqual((await rpc("/api/sessions")).sessions, []);
  assert.deepEqual(errors, []);
});
