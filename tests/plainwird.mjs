// الأخطاء off («قراءة فقط» before 7.28) inside the memorization wird: no stops or marks; a far move is not followed; a near skip counts as read; repetitions count
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  // (what «قراءة فقط» became in 7.28: الأخطاء off + التنقّل on; already told where it lives)
  localStorage.setItem("tasmee.settings", JSON.stringify({ plain: true, jump: "follow" })); localStorage.setItem("tasmee.modeV", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 3, dir: 1, perDay: 1, reps: 3, near: 0, far: 0, memorized: [1, 2], cursor: 4, lastRev: {}, day: { key, newPages: [3], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const pos = (s, a, w, from) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from), end: W(s, a, w) } }] });
const chk = (cls, s, a, w) => p.evaluate((e) => window.inj(e), { type: "checker", id: `c-${s}-${a}-${w}`, state: "confirmed", errorClass: cls, location: W(s, a, w), timeMs: (t += 100) });
const said = async () => new Set(await p.evaluate(() => [...document.querySelectorAll("#pager .w.said")].map((e) => e.dataset.k)));
const len = await p.evaluate(() => 0);
// page 3 = 2:6 .. 2:16
const L = { 6: 10, 7: 14, 8: 11, 9: 9, 10: 12, 11: 9, 12: 6, 13: 20, 14: 16, 15: 8, 16: 13 };
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
await p.click("#hz-go"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(300);
{ const tx = await p.evaluate(() => document.getElementById("live-txt").textContent); ok(/بلا أخطاء/.test(tx), "the wird take runs with الأخطاء off (what «قراءة فقط» became in 7.28): " + tx); }
for (const a of [6, 7]) for (let w = 1; w <= L[a]; w++) await pos(2, a, w, [2, 6, 1]);
await chk("wrong_word", 2, 7, 3);
// 1. a near skip forward: 2:8 and 2:9 not heard, the engine finds 2:10
for (let w = 1; w <= 4; w++) await pos(2, 10, w, [2, 10, 1]); await p.waitForTimeout(300);
let s = await said();
ok(s.has("2:8:5") && s.has("2:9:9") && s.has("2:10:4"), "a near skip: the words between count as read");
ok(!(await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))) && (await p.evaluate(() => document.querySelectorAll("#pager .w.m").length)) === 0 && !(await p.evaluate(() => document.querySelector("#toast .t.act"))), "no stop, no mark, no message");
// 2. a far move: Ya-Sin, two words and more
for (const [a, w] of [[1, 1], [2, 1], [2, 2], [2, 3], [3, 1]]) await pos(36, a, w, [36, 1, 1]); await p.waitForTimeout(400);
ok(await p.evaluate(() => (window.mushafPage ?? +document.querySelector("#pager .slide.cur .w, #pager .w")?.dataset.k.split(":")[0])) && !(await said()).has("36:2:1"), "a far move: not followed, nothing there marked as read");
ok(/البَقَرَة|البقرة/.test(await p.evaluate(() => document.getElementById("live-txt").textContent)), "the bar still shows البقرة: " + await p.evaluate(() => document.getElementById("live-txt").textContent));
// 3. back in the page and on to its end: the page counts as a repetition
for (const a of [10, 11, 12, 13, 14, 15, 16]) for (let w = (a === 10 ? 5 : 1); w <= L[a]; w++) await pos(2, a, w, [2, 10, 5]);
await p.waitForTimeout(800);
const reps = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")).day.reps[3]);
ok(reps === 1, `the page counts as a repetition (${reps})`);
console.log("toasts:", await p.evaluate(() => document.getElementById("toast").innerText.replace(/\s+/g, " ")));
await p.waitForTimeout(4500); // (a take shorter than 4 s is not kept)
await p.click("#mic"); await p.waitForTimeout(2500);
const se = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") || "[]").at(-1));
ok(se && se.mistakes.length === 0, "saved without mistakes: " + JSON.stringify(se)?.slice(0, 160) + " sessions=" + await p.evaluate(() => localStorage.getItem("tasmee.sessions")?.length));
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
