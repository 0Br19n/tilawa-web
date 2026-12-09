import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: "dark" }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1)?.dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: true }));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.textContent.trim().replace(/\s+/g, " ")).join(" | "), sel);
const hub = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); };
// 1. mark scattered memorized pages in the map with no memorization plan
await hub(); await p.click('[data-f="map"]'); await p.waitForTimeout(400); await p.click("#mp-open");
await p.click("#mp-pick [data-map]"); await p.waitForTimeout(200);
for (const pg of [2, 3, 50]) await p.click(`#sheet [data-p="${pg}"]`).catch(async () => { await p.evaluate((pg) => { const c = [...document.querySelectorAll("#sheet .map [data-page]")].find((e) => e.dataset.page == pg), row = c?.closest(".jrow"); if (row && !row.classList.contains("open")) row.querySelector(".jn").click(); c?.click(); }, pg); });
await p.waitForTimeout(300);
await p.click("#mp-edit"); await p.waitForTimeout(250); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(300); // «حفظ التعديل», then the confirmation
const mem = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz") || "{}").memorized);
ok(JSON.stringify([...mem].sort((a, b) => a - b)) === "[2,3,50]", "map without a plan: memorized " + JSON.stringify(mem));
// 2. the hub shows the card; set it up
await hub(); await p.click('[data-f="addwird"]'); await p.waitForTimeout(400);
ok(/ورد التثبيت/.test(await txt('[data-f="thabit"]')), "add-wird row: " + await txt('[data-f="thabit"]'));
await p.click('[data-f="thabit"]'); await p.waitForTimeout(400);
console.log("     setup:", (await txt("#th-mem")), "|", await txt("#th-sum"));
await p.click('[data-st="perDay:-1"]'); await p.click('[data-st="reps:-1"]'); await p.waitForTimeout(100); // 2 pages, 2 times
ok(/صفحتين/.test(await txt("#th-sum")), "summary updates: " + await txt("#th-sum"));
await p.screenshot({ path: "/tmp/th1.png" });
await p.click("#th-save"); await p.waitForTimeout(400);
ok(/صفحة ٢/.test(await txt("#sheet .nc-pg")) && /صفحة ٣/.test(await txt("#sheet .nc-pg")), "today: " + await txt("#sheet .nc-pg"));
await p.screenshot({ path: "/tmp/th2.png" });
// 3. recite page 2 to its end twice with the microphone (hand-sent engine events)
await p.click("#th-go");
await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(300);
const words = await p.evaluate(() => [...document.querySelectorAll("#pager .w")].map((e) => e.dataset.k).filter((k) => { const [s, a] = k.split(":").map(Number); return s === 2 && a >= 1 && a <= 5; }));
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
let t = 1000;
const readPage = async () => { const first = W(words[0]); for (const k of words) await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 300), observed: [{ word: W(k), span: { start: first, end: W(k) } }] }); await p.waitForTimeout(1500); };
console.log("     page words:", words.length, words[0], words.at(-1));
await readPage();
let r = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.thabit")).day.reps);
ok(r[2] === 1, "first reading of page 2 counted: " + JSON.stringify(r) + " | " + await txt("#toast .t"));
await p.waitForTimeout(7500); // (a real page takes longer than the 6 s after a restart in which the old last word is ignored)
await readPage();
r = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.thabit")).day.reps);
ok(r[2] === 2, "second reading: page 2 done " + JSON.stringify(r) + " | " + await txt("#toast .t"));
// page 3 comes next by itself (the page after), so the take goes on
await p.waitForTimeout(2500);
ok(await p.evaluate(() => document.getElementById("mic").classList.contains("live")), "the take goes on to page 3");
await p.click("#mic"); await p.waitForTimeout(2500);
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
// 4. the hub card reflects it
await hub(); ok(/قرأت ١ من ٢/.test(await txt('[data-f="thabit"]')), "hub: " + await txt('[data-f="thabit"]'));
// 5. the memorization plan: the new-pages stepper beyond two
await p.click('[data-f="addwird"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
for (let i = 0; i < 4; i++) { await p.click("#wz-next").catch(() => {}); await p.waitForTimeout(150); if (await p.locator("#o-per").isVisible()) break; }
for (let i = 0; i < 3; i++) await p.click('[data-st="perDay:1"]');
ok(/٤/.test(await txt("#o-per")) && !(await p.evaluate(() => document.querySelector('[data-k="perDay"] .on'))), "the stepper goes to 4 pages, no quick pick lit: " + await txt("#o-per"));
for (let i = 0; i < 4; i++) await p.click('[data-st="perDay:-1"]');
ok(/نصف/.test(await txt("#o-per")), "down to half a page: " + await txt("#o-per"));
await p.click('[data-st="perDay:1"]'); await p.click('[data-st="perDay:1"]'); await p.click('[data-st="perDay:1"]');
await p.locator("#o-per").scrollIntoViewIfNeeded(); await p.screenshot({ path: "/tmp/th3.png" });
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
