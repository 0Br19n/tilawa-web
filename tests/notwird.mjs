// ordinary reciting on today's new page does not run the wird; the wizard's back button goes one step; the strict rule
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 3, dir: 1, perDay: 1, reps: 3, near: 0, far: 0, memorized: [1, 2], cursor: 4, lastRev: {}, method: "link", day: { key, newPages: [3], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const pos = (s, a, w, from) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from), end: W(s, a, w) } }] });
const L = { 6: 10, 7: 14, 8: 11, 9: 9, 10: 12, 11: 9, 12: 6, 13: 20, 14: 16, 15: 8, 16: 13 };
// 1. the mic from the page itself, on today's new page (a «ربط» plan)
await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(400);
ok(await p.evaluate(() => document.getElementById("cue").hidden && !document.body.classList.contains("has-part")), "ordinary reciting: no coloured part and no cue");
for (const a of [6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16]) for (let w = 1; w <= L[a]; w++) await pos(2, a, w, [2, 6, 1]);
await p.waitForTimeout(800);
const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
ok(!pl.day.reps[3] && !pl.day.drill, "reading the new page through is not counted for the wird: " + JSON.stringify(pl.day.reps));
await p.click("#mic"); await p.waitForTimeout(1500); await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
// 2. from the wird: the part is coloured and the cue shows
await p.evaluate(() => document.getElementById("sheet-x")?.click());
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
await p.click("#hz-go"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(600);
ok(await p.evaluate(() => !document.getElementById("cue").hidden && document.body.classList.contains("has-part")), "from the wird: the part is coloured, cue: " + await p.textContent("#cue"));
for (const [a, n] of [[6, 10], [7, 5]]) for (let w = 1; w <= n; w++) await pos(2, a, w, [2, 6, 1]);
await p.waitForTimeout(500); await p.screenshot({ path: "/tmp/q3.png" });
await p.click("#mic"); await p.waitForTimeout(1500); await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
// 3. the wizard: back goes one step; the constraints step
await p.evaluate(() => { const x = JSON.parse(localStorage.getItem("tasmee.hifz")); x.enabled = false; localStorage.setItem("tasmee.hifz", JSON.stringify(x)); });
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
for (let i = 0; i < 3; i++) { await p.click("#wz-next"); await p.waitForTimeout(150); }
ok((await p.textContent("#wz-n")).includes("٤"), "on step 4: " + await p.textContent("#wz-n"));
await p.evaluate(() => window.onBack()); await p.waitForTimeout(200);
ok((await p.textContent("#wz-n")).includes("٣") && !(await p.locator("#sheet").isHidden()), "back: step 3, the sheet still open");
await p.click("#wz-next"); await p.click("#wz-next"); await p.waitForTimeout(200);
ok((await p.textContent("#wz-n")).includes("٥") && /القيود/.test(await p.textContent(".grp:not([hidden]) h3")), "step 5 is القيود");
await p.click('#o-hold [data-v="all"]'); await p.click("#o-tnew"); await p.click('#o-tnear [data-v="tasmee"]'); await p.click('#o-tfar [data-v="quiz"]'); await p.waitForTimeout(150);
ok(await p.evaluate(() => ["o-qfine-far", "o-mrow-new", "o-qfine-near", "o-qset-far"].every((i) => !document.getElementById(i).hidden) && document.getElementById("o-qset-near").hidden), "each has its own fine settings; the quiz ones show for المراجعة only");
await p.evaluate(() => { const d = document.getElementById("o-qfine-far"); d.open = true; d.scrollIntoView({ block: "center" }); }); await p.waitForTimeout(150);
ok((await p.textContent("#o-qn-far")) === "تلقائي" && (await p.textContent("#o-qlen-far")) === "نصف صفحة" && (await p.textContent("#o-tmax-far")) === "تلقائي", "defaults: تلقائي, نصف صفحة, limit تلقائي: " + await p.textContent("#o-tmax-far-note"));
await p.screenshot({ path: "/tmp/q4.png" });
await p.evaluate(() => document.getElementById("o-tnear").scrollIntoView({ block: "center" })); await p.screenshot({ path: "/tmp/q1.png", fullPage: false });

for (let i = 0; i < 5; i++) await p.evaluate(() => window.onBack());
await p.waitForTimeout(200);
ok(await p.locator("#sheet").isHidden() === false && (await p.textContent("#sheet-title")) !== "خطة حفظ جديدة" || await p.locator("#sheet").isHidden(), "back from step 1 leaves the wizard");
await p.click('[data-open="hifzhub"]').catch(() => {}); await p.waitForTimeout(300);
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
