import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream"] });
const errs = [];
for (const scheme of ["dark", "light"]) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, colorScheme: scheme });
  const p = await ctx.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", e => errs.push(scheme + " pageerror: " + e.message));
  p.on("console", m => { if (m.type() === "error" && !/favicon|404/.test(m.text())) errs.push(scheme + " console: " + m.text().slice(0, 160)); });
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2000);
  const step = async (name, f) => { try { await p.evaluate(() => { for (let i = 0; i < 4 && !document.querySelector("#sheet").hidden; i++) window.onBack(); }); await f(); await p.waitForTimeout(250); } catch (e) { errs.push(`${scheme} step ${name}: ${e.message.split("\n")[0]}`); } };
  const back = () => p.evaluate(() => window.onBack());
  await step("index", async () => { await p.click('#where'); await p.click('[data-t="juz"]'); await p.click('[data-t="surah"]'); await p.click('[data-page="50"]'); });
  await step("search", async () => { await p.click("#search-top"); for (const q of ["الرحمن", "٣٠٠", "جزء ٥", "البقرة ٢٨٢", "xyz"]) { await p.fill("#q", q); await p.waitForTimeout(250); } await back(); });
  await step("heat toggle", async () => { await p.click("#heat"); await p.click("#heat"); });
  await step("veil", async () => { await p.click("#veil"); await p.click("#veil"); });
  await step("bookmark", async () => { await p.click("#bm"); await p.click("#bm"); });
  await step("features", async () => { await p.click('#dock [data-open="features"]'); });
  for (const f of ["bookmarks", "downloads"]) {
    await step("feature " + f, async () => { await p.click('#dock [data-open="features"]').catch(()=>{}); await p.click(`[data-f="${f}"]`); await p.waitForTimeout(300); if (f === "downloads") { await p.click('[data-rec="Husary_128kbps"]'); await back(); } await back(); });
  }
  for (const f of ["hifz", "map", "progress", "review"]) {
    await step("hub " + f, async () => { await p.click('[data-open="hifzhub"]'); await p.click(`[data-f="${f}"]`); await p.waitForTimeout(300); await back(); });
  }
  await step("hifz setup+edit+delete", async () => {
    await p.click('[data-open="hifzhub"]'); await p.click('[data-f="hifz"]'); await p.selectOption("#su", "78"); await p.click('[data-k="dir"] [data-v="-1"]'); await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save");
    await p.click("#hz-edit"); await p.click('[data-st="near:1"]'); await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save");
    await p.click('[data-tick^="near"]').catch(()=>{}); await p.click('[data-rep^="1:"]'); await p.click("#rem-sw");
    await p.click("#hz-map"); await back(); await p.click("#hz-edit"); await p.click("#hz-del"); await p.click("#hz-del"); await back(); await back();
  });
  await step("settings", async () => {
    await p.click('[data-open="settings"]');
    for (const sw of ["follow", "vibrate", "showMistakes"]) { await p.click(`[data-sw="${sw}"]`); await p.click(`[data-sw="${sw}"]`); }
    await p.click('[data-fs="1"]'); await p.click('[data-fs="-1"]'); await p.click('[data-goal="5"]'); await p.click('[data-seg="repeat"] [data-v="3"]'); await p.click('[data-seg="tier"] [data-v="auto"]'); await back();
  });
  await step("ayah+tafsir", async () => { await p.locator(".w").first().click(); await p.click('[data-tf="muyassar"]'); await p.click('[data-tf="saadi"]'); await p.waitForTimeout(1500); await back(); });
  await step("player", async () => { await p.locator(".w").nth(3).click(); await p.click("#a-play"); await p.waitForTimeout(1500); await p.click("#pl-rep"); await p.click("#pl-next"); await p.click("#pl-toggle"); await p.click("#pl-close"); });
  await step("mic start/stop", async () => { await p.click("#mic"); await p.waitForTimeout(9000); await p.click("#mic"); await p.waitForTimeout(3000); await back(); });
  await step("swipe pages", async () => { for (let i = 0; i < 5; i++) await p.evaluate((i) => document.querySelector("#pager").scrollBy({ left: -360 }), i); });
  await p.screenshot({ path: `smoke-${scheme}.png` });
  await ctx.close();
}
console.log(errs.length ? errs.join("\n") : "NO ERRORS");
await b.close();
