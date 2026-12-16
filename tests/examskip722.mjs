// 7.22: a quiz stays in its question, and every word passed over is a mistake of its own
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
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 540, dir: 1, perDay: 1, reps: 1, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", test: { new: false, near: "quiz", far: "off", maxNew: 1, maxNear: -1, maxFar: 5, qnNear: 3, qlenNear: 1 }, day: { key, newPages: [540], reps: {}, nearDone: [531, 532, 533], farPages: [], farDone: [] } }));
});
await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
// the quiz itself
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const recite = async (keys) => { for (const k of keys) { const [s, a, w] = k.split(":").map(Number); await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...keys[0].split(":").map(Number)), end: W(s, a, w) } }] }); } await p.waitForTimeout(700); };
const liveOn = () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const idle = () => p.waitForFunction(() => !document.getElementById("mic").classList.contains("live"), null, { timeout: 20000 });
const sheet = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
const SUR = /الرحمن|الرَّحمَن|القمر|القَمَر|الواقعة|الوَاقِعَة|آية [٠-٩]/;
await sheet(); await p.click('[data-quiz="near"]'); await liveOn(); await p.waitForTimeout(600);
const q = await p.evaluate(() => window.quizNow());
const marks = () => p.evaluate(() => [...document.querySelectorAll("#pager .w.skipped_passage, #pager .w.m")].map((e) => e.dataset.k));
const said = (k) => p.evaluate((k) => !!document.querySelector(`#pager .w.said[data-k="${k}"]`), k);
const pos = (k, from) => { const [s, a, w] = k.split(":").map(Number); return p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from.split(":").map(Number)), end: W(s, a, w) } }] }); };
console.log("question:", q.keys.length, "words", q.keys[0], "…", q.keys.at(-1));
// a like phrase somewhere else in the mushaf: not gone to
await pos("42:28:1", "42:28:1"); await pos("42:28:2", "42:28:1"); await pos("42:28:3", "42:28:1"); await p.waitForTimeout(400);
ok(!(await p.evaluate(() => /الشورى/.test(document.getElementById("live-txt").textContent))) && (await marks()).length === 0, "a place outside the question is not followed");
// the first three words, then on from the 10th: words 4–9 are six mistakes
for (const k of q.keys.slice(0, 3)) await pos(k, q.keys[0]);
await pos(q.keys[9], q.keys[9]); await pos(q.keys[10], q.keys[9]); await p.waitForTimeout(600);
let m = await marks();
ok(q.keys.slice(3, 9).every((k) => m.includes(k)) && m.length === 6 && await said(q.keys[10]), `six words passed over: each a mistake (${m.length}), and the reading goes on`);
const cue = (await p.textContent("#cue")).replace(/\s+/g, " ");
ok(/الأخطاء ٦/.test(cue), "counted in the question's line: " + cue.slice(-40));
ok(!(await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))), "not stopped and sent back");
// going back for two of them: mistakes no longer
await pos(q.keys[3], q.keys[3]); await pos(q.keys[4], q.keys[3]); await pos(q.keys[5], q.keys[3]); await p.waitForTimeout(500);
m = await marks();
ok(!m.includes(q.keys[3]) && !m.includes(q.keys[4]) && !m.includes(q.keys[5]) && m.length === 3, `read after all: mistakes no longer (${m.length} left)`);
// 7.26: one of a stretch passed over held: the whole stretch is a mistake no longer, out of the count, and stays in view
const left = await marks();
await p.evaluate((k) => window.dismissForTest?.(k), left[1]);
if ((await marks()).length === left.length) { // (no test hook: a real long press on the word, in the view recited in)
  const sel = (await p.evaluate(() => document.body.classList.contains("blind"))) ? `#bl-text [data-k="${left[1]}"]` : `#pager .w[data-k="${left[1]}"]`;
  await p.evaluate((q) => document.querySelector(q).dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), sel);
  await p.waitForTimeout(500);
}
m = await marks();
ok(m.length === 0 && /الأخطاء ٠/.test((await p.textContent("#cue")).replace(/\s+/g, " ")), `held one word of the stretch: all of it removed (${left.length} → ${m.length}), and the count is zero`);
ok(await p.evaluate((ks) => ks.every((k) => !!document.querySelector(`#bl-text [data-k="${k}"], #pager .w.said[data-k="${k}"]`)), left), "…and its words stay in view");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
