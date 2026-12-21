// the stop message and the recitation bar never show together; الأخطاء off («قراءة فقط» before 7.28) and «وضع القراءة»
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: "dark" }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "3");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showMistakes: false })); // an older version's quiet reading
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const pos = (s, a, w, from) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from), end: W(s, a, w) } }] });
const chk = (cls, s, a, w) => p.evaluate((e) => window.inj(e), { type: "checker", id: `c-${s}-${a}-${w}`, state: "confirmed", errorClass: cls, location: W(s, a, w), timeMs: (t += 100) });
const startMic = async () => { await p.click("#mic"); await p.waitForFunction(() => /ابدأ|يبحث/.test(document.getElementById("live-txt").textContent), null, { timeout: 60000 }); };
const vis = (sel) => p.evaluate((s) => { const e = document.querySelector(s); return !!e && !e.hidden && getComputedStyle(e).visibility !== "hidden" && e.getClientRects().length > 0; }, sel);
const st = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")));
const longPress = async () => { const r = await p.locator("#mic").boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + r.height / 2); await p.mouse.down(); await p.waitForTimeout(750); await p.mouse.up(); await p.waitForTimeout(200); };
const readTo = async (n) => { for (let w = 1; w <= 10; w++) await pos(2, 6, w, [2, 6, 1]); for (let w = 1; w <= n; w++) await pos(2, 7, w, [2, 6, 1]); };

// 0. an older quiet-reading setting («إظهار الأخطاء» off, then «قراءة فقط») is now الأخطاء off + التنقّل on, told once
ok(await p.evaluate(() => document.body.classList.contains("plain")) && (await st()).jump === "follow", "an older quiet-reading setting becomes الأخطاء off + التنقّل on");
await p.waitForTimeout(600);
ok(/وضع القراءة/.test(await p.evaluate(() => document.getElementById("toast").innerText)), "and is shown once where it lives now");
await p.evaluate(() => document.querySelectorAll("#toast .t").forEach((t) => t.remove()));
// 1. الأخطاء off + التنقّل on: a mistake and a far move change nothing
await startMic();
ok(/بلا أخطاء/.test(await p.evaluate(() => document.getElementById("live-txt").textContent)), "the bar says the take is without mistakes");
await readTo(8); await chk("wrong_word", 2, 7, 5); await p.waitForTimeout(200);
for (let w = 1; w <= 4; w++) await pos(36, 1 + (w > 1 ? 1 : 0), w > 1 ? w - 1 : 1, [36, 1, 1]); await p.waitForTimeout(300);
ok(!(await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))), "a move elsewhere does not stop the follow");
ok((await p.evaluate(() => document.querySelectorAll("#pager .w.m, #toast .t").length)) === 0, "no mistake marked, no message");
await p.waitForTimeout(4500); await p.click("#mic"); await p.waitForTimeout(2500);
ok(await p.evaluate(() => document.getElementById("sheet").hidden) && /انتهت القراءة/.test(await p.evaluate(() => document.getElementById("toast").innerText)), "it ends with a short line, no result sheet");
const se = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") || "[]").at(-1));
ok(se && se.mistakes.length === 0 && se.ayahs.length >= 2, `the reading is saved (for the khatm and the day's minutes) without mistakes: ${se?.ayahs.length} ayahs`);
await p.waitForTimeout(2800);
// 2. «وضع القراءة» switches back to the usual mode (the long press on the microphone is gone: stop728)
await p.click("#pron"); await p.waitForTimeout(300);
await p.click('#sheet [data-md="mistakes"]'); await p.click('#sheet [data-md="roam"]'); await p.waitForTimeout(150);
await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(300);
ok((await st()).plain === false && (await st()).jump === "hold" && !(await p.evaluate(() => document.body.classList.contains("plain"))), "«وضع القراءة»: الأخطاء on, التنقّل off");
// 3. تسميع: a far move stops; the message and the bar are never on screen together
await startMic(); await readTo(8);
for (const [a, w] of [[1, 1], [2, 1], [2, 2], [2, 3]]) await pos(36, a, w, [36, 1, 1]); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.getElementById("live-chip").classList.contains("held")), "a move elsewhere stops the follow");
ok((await vis("#toast .t.act")) && !(await vis("#live-chip")), "while the stop's message shows, the bar is hidden");
await p.screenshot({ path: "/tmp/ov1.png" });
await p.waitForTimeout(7400);
ok(!(await vis("#toast .t")) && (await vis("#live-chip")) && /^خطأ · أكمل من/.test(await p.evaluate(() => document.getElementById("live-txt").textContent)) && !(await p.evaluate(() => document.getElementById("go-here"))), "when it goes, the bar is back and says where to go on from (no «تابع من هنا» any more)");
await p.screenshot({ path: "/tmp/ov2.png" });
await p.click("#mic"); await p.waitForTimeout(2500);
ok(!(await p.evaluate(() => document.getElementById("sheet").hidden)), "تسميع ends with the result sheet");
await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(300);
// 4. the settings: one row that opens «وضع القراءة»
await p.click('[data-open="settings"]'); await p.waitForTimeout(400);
ok((await p.locator("#mode-open").count()) === 1 && (await p.locator('[data-sw="plain"]').count()) === 0 && (await p.locator('[data-sw="showMistakes"]').count()) === 0, "settings: a row for «وضع القراءة» in place of «قراءة فقط»");
await p.locator("#mode-open").scrollIntoViewIfNeeded(); await p.screenshot({ path: "/tmp/ov3.png" });
await p.click("#mode-open"); await p.waitForTimeout(300);
ok((await p.textContent("#sheet-title")) === "وضع القراءة", "and it opens it");
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
