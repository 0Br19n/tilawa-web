// 7.22: a quiz stays in its question. 7.28: words passed over stop it at the first of them (one mistake, not shown)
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
// 7.28 (the owner, 12-18): the first three words, then on from the 10th. The quiz no longer goes along and marks the
// six words passed over: it stops at the fourth, which is one mistake and is not given away, until it is read.
const held = () => p.evaluate(() => document.getElementById("live-chip").classList.contains("held"));
const stopAt = () => p.evaluate(() => document.querySelector("#pager .w.stop")?.dataset.k ?? (document.querySelector("#bl-text .bw.stop") ? "(in the running text)" : ""));
for (const k of q.keys.slice(0, 3)) await pos(k, q.keys[0]);
await pos(q.keys[9], q.keys[9]); await pos(q.keys[10], q.keys[9]); await p.waitForTimeout(600);
let m = await marks();
ok(await held() && /^خطأ · أكمل من حيث وقفت/.test(await p.textContent("#live-txt")), "six words passed over: the quiz stops and says so, without naming the place: " + (await p.textContent("#live-txt")));
ok(m.length === 0 && !!(await stopAt()) && !(await said(q.keys[10])) && !(await said(q.keys[5])), `nothing of what was passed over is marked or shown; only the place of the stop (${await stopAt()})`);
let cue = (await p.textContent("#cue")).replace(/\s+/g, " ");
ok(/الأخطاء ١/.test(cue), "one mistake in the question's line: " + cue.slice(-40));
// reading on elsewhere changes nothing
await pos(q.keys[11], q.keys[9]); await pos(q.keys[12], q.keys[9]); await p.waitForTimeout(300);
ok(await held() && /الأخطاء ١/.test((await p.textContent("#cue")).replace(/\s+/g, " ")), "reading on from the wrong place: still stopped, still one mistake");
// back at the word waited for: goes on, the mistake of the place stays on it
await pos(q.keys[3], q.keys[3]); await pos(q.keys[4], q.keys[3]); await pos(q.keys[5], q.keys[3]); await p.waitForTimeout(500);
m = await marks();
ok(!(await held()) && m.length === 1 && m[0] === q.keys[3] && !(await stopAt()), `the word waited for is read: the quiz goes on, with the one mistake on that word (${m.join(" ")})`);
// (two words left out are still marked at once, each one, as before: 7.24)
await pos(q.keys[8], q.keys[3]); await p.waitForTimeout(400);
m = await marks();
ok(!(await held()) && m.includes(q.keys[6]) && m.includes(q.keys[7]) && m.length === 3, `two words left out: no stop, each a mistake (${m.length} in all)`);
// 7.26: a mistake held: removed, out of the count, its word stays in view
const left = await marks();
for (let i = 0; i < left.length; i++) {
  const k = (await marks())[0];
  if (!k) break; // (one of a stretch passed over takes the whole stretch with it)
  const sel = (await p.evaluate(() => document.body.classList.contains("blind"))) ? `#bl-text [data-k="${k}"]` : `#pager .w[data-k="${k}"]`;
  await p.evaluate((q) => document.querySelector(q)?.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true })), sel);
  await p.waitForTimeout(400);
}
m = await marks();
ok(m.length === 0 && /الأخطاء ٠/.test((await p.textContent("#cue")).replace(/\s+/g, " ")), `held: removed (${left.length} → ${m.length}), and the count is zero`);
ok(await p.evaluate((ks) => ks.every((k) => !!document.querySelector(`#bl-text [data-k="${k}"], #pager .w.said[data-k="${k}"]`)), left), "…and the words stay in view");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
