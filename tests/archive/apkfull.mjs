// The APK's own web files, served as the Android app serves them, with a stand-in for the app's Java side: the full
// listening model is used only once downloaded, the download is watched to its end, and it can be removed again.
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(10000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
const models = []; p.on("request", (r) => { const m = /models\/(tilawa-v2-(full|lite)[^/]*)\/1\/model\.onnx/.exec(r.url()); if (m) models.push(m[2]); });
await p.addInitScript(() => {
  if (!sessionStorage.getItem("x")) { sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.modelCacheFreed", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ tier: "full", showSummary: false })); }
  let st = "none";
  window.__tiers = [];
  const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener("message", (e) => { if (e.data?.t === "ready") window.__tiers.push(e.data.tier); }); } };
  window.__calls = [];
  window.Shell = {
    fullState: () => st,
    fullDownload: () => { window.__calls.push("download"); st = "dl:0"; let n = 0; const t = setInterval(() => { n += 25; st = n >= 100 ? "ready" : "dl:" + n; if (n >= 100) clearInterval(t); }, 400); },
    fullRemove: () => { window.__calls.push("remove"); st = "none"; },
    setReminders: () => {}, takeOpen: () => "", night: () => true, theme: () => {},
  };
});
await p.goto("http://127.0.0.1:8777/"); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const body = () => p.evaluate(() => document.body.innerText);
const liveOn = () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 120000 });
const idle = () => p.waitForFunction(() => !document.getElementById("mic").classList.contains("live"), null, { timeout: 20000 });
// 1. «كامل» chosen, the model not on the phone: the light one listens
await p.click("#mic"); await liveOn(); await p.waitForTimeout(800);
ok(models.join() === "lite", "not downloaded: the light model is the one loaded: " + models.join());
await p.click("#mic"); await idle();
await p.click('[data-open="settings"]'); await p.waitForTimeout(400);
await p.evaluate(() => { document.querySelector("#sheet-body details.more").open = true; });
ok(/غير محمّل: يُستعمل الخفيف/.test(await p.textContent("#tier-note")), "the note says so: " + await p.textContent("#tier-note"));
ok((await p.locator("#full-rm").count()) === 0, "no «remove» button while it is not on the phone");
// 2. download it: asked, watched, and loaded once ready
await p.click('[data-seg="tier"] [data-v="full"]'); await p.waitForTimeout(300);
ok(/قرابة ٦٨ ميجا/.test(await p.textContent("#ask")), "asked before downloading, with its size");
await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(900);
ok(/جارٍ تحميل النموذج الكامل… [٠-٩]+٪/.test(await p.textContent("#tier-note")), "progress in the note: " + await p.textContent("#tier-note"));
await p.waitForFunction(() => /اكتمل تحميل النموذج الكامل/.test(document.body.innerText), null, { timeout: 15000 });
for (let i = 0; i < 120 && !models.includes("full"); i++) await p.waitForTimeout(500);
await p.waitForTimeout(4000); // (loaded and warmed up)
ok(models.includes("full"), "downloaded: the full model is loaded at once: " + models.join());
await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(300);
const before = models.length;
await p.click("#mic"); await liveOn(); await p.waitForTimeout(800);
ok(models.length === before && await p.evaluate(() => document.getElementById("mic").classList.contains("live")), "a take starts on it (no second load)");
await p.click("#mic"); await idle();
// 3. remove it: asked; the light model again, «تلقائي»
await p.click('[data-open="settings"]'); await p.waitForTimeout(400);
await p.evaluate(() => { document.querySelector("#sheet-body details.more").open = true; });
ok((await p.locator("#full-rm").count()) === 1, "on the phone: a button to remove it");
await p.click("#full-rm"); await p.waitForTimeout(300);
await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(1500);
const s = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")));
ok((await p.evaluate(() => window.__calls.join())) === "download,remove" && s.tier === "auto", "removed, and the choice is «تلقائي» again: " + s.tier);
await p.waitForTimeout(3000);
ok((await p.evaluate(() => window.__tiers.join())) === "lite,full,lite", "the engine loaded: " + await p.evaluate(() => window.__tiers.join()));
ok((await p.evaluate(async () => (await (await caches.open("tilawa-models")).keys()).length)) === 0, "in the app no copy of any model is kept in the browser's cache");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
