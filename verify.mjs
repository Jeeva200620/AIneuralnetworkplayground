import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import assert from "node:assert/strict";
import { preview } from "vite";
const app = await preview({ preview: { host: "127.0.0.1", port: 4180 } });
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({
  viewport: { width: 1920, height: 1080 },
  hasTouch: true,
});
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => {
  if (m.type() === "error") errors.push(m.text());
});
const btn = (name) => page.getByRole("button", { name, exact: true });
const click = (name) => btn(name).click({ timeout: 4000 });
const metric = async (key) =>
  parseFloat(await page.locator('[data-metric="' + key + '"]').innerText());
const metrics = async () => ({
  epoch: await metric("Epoch"),
  loss: await metric("Loss"),
  accuracyPercent: await metric("Accuracy"),
});
const snap = async (name) =>
  page.screenshot({ path: "evidence/" + name + ".png", fullPage: true });
try {
  await page.goto(app.resolvedUrls.local[0]);
  await btn("Train").waitFor({ timeout: 6000 });
  await page.evaluate(() => document.fonts.ready);
  await snap("start");
  const wasm = readFileSync("dist/neuro.wasm");
  const results = {
    chrome: browser.version(),
    bytes: wasm.length,
    gzipBytes: gzipSync(wasm, { level: 9 }).length,
    errors,
  };
  for (const kind of ["Linear", "XOR"]) {
    await click(kind);
    const start = await metrics();
    await click("Step");
    assert.equal(await metric("Epoch"), 1);
    await click("Reset");
    assert.deepEqual(await metrics(), start);
    await click("Train");
    await page.waitForFunction(
      () =>
        Number(document.querySelector('[data-metric="Epoch"]').innerText) >=
        500,
      null,
      { timeout: 25000 },
    );
    await click("Pause");
    const end = await metrics();
    console.log(kind, start, end);
    assert.ok(end.loss < start.loss && end.accuracyPercent === 100);
    results[kind] = { rate: 0.05, points: 80, start, end };
    await snap(kind);
  }
  await click("Train");
  await click("Blue");
  const canvas = page.locator("canvas");
  await canvas.tap({ position: { x: 80, y: 60 } });
  await page
    .locator(".count")
    .filter({ hasText: "81 /" })
    .waitFor({ timeout: 3000 });
  await click("Pause");
  assert.ok((await metric("Epoch")) > 500);
  await click("Reset");
  assert.equal(await metric("Epoch"), 0);
  assert.match(await page.locator(".count").innerText(), /^81 /);
  const slider = page.getByRole("slider");
  for (const [key, v] of [
    ["Home", "0.001"],
    ["End", "0.100"],
  ]) {
    await slider.press(key);
    assert.equal(await page.locator("output").innerText(), v);
    await click("Step");
  }
  await click("Clear Canvas");
  assert.ok(
    (await btn("Train").isDisabled()) && (await btn("Step").isDisabled()),
  );
  await click("Red");
  await canvas.click();
  assert.match(await page.locator(".count").innerText(), /^1 /);
  await click("XOR");
  const rect = await canvas.boundingBox();
  for (let i = 0; i < 121; i++)
    await page.mouse.click(rect.x + 30 + i * 3, rect.y + 100 + (i % 5) * 10);
  assert.match(await page.locator(".count").innerText(), /^200 /);
  await click("Train");
  await page.waitForTimeout(300);
  await click("Pause");
  assert.ok((await metric("Epoch")) > 0);
  await click("Guide");
  await click("Close");
  await click("Linear");
  for (const width of [1366, 1024, 820, 390, 320]) {
    await page.setViewportSize({ width, height: width === 1366 ? 768 : 844 });
    await page.waitForTimeout(150);
    if (width === 390 || width === 1366) await snap("width-" + width);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      "overflow " + width,
    );
  }
  console.log(results);
  assert.deepEqual(errors, []);
  writeFileSync("evidence/browser.json", JSON.stringify(results, null, 2));
} finally {
  await browser.close();
  app.httpServer.close();
}
