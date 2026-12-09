// the widget's rows as the app sends them, and a tap on each starting its part
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
async function open(go) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } }); const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((go) => {
    window.__rem = []; let open = go;
    window.Shell = { night: () => true, theme() {}, setReminders: (j) => window.__rem.push(JSON.parse(j)), takeOpen: () => { const o = open; open = ""; return o; } };
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 10, dir: 1, perDay: 1, reps: 3, near: 2, far: 3, memorized: [1, 2, 3, 4, 5, 6, 7, 8, 9], cursor: 11, lastRev: {}, method: "page", test: { new: true, near: "tasmee", far: "quiz", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [10], reps: { 10: 1 }, nearDone: [8, 9], farPages: [1, 2, 3], farDone: [] } }));
    localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 0, rounds: 0, day: { key, pages: [4, 5], reps: { 4: 1, 5: 1 } } }));
    localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, pos: 41, dayKey: key, dayStart: 30, done: 0, startedAt: Date.now() }));
  }, go);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3000);
  return p;
}
const p = await open("");
const j = await p.evaluate(() => window.__rem.at(-1));
for (const r of j.rows) console.log("  row:", JSON.stringify(r));
console.log("  next:", j.next.map((r) => `${r.t}: ${r.s}`).join(" | "));
const by = Object.fromEntries(j.rows.map((r) => [r.go, r]));
ok(j.rows.map((r) => r.t).join() === "الجديد,الجوار,المراجعة,التثبيت,الختمة", "five rows, in order");
ok(by["go:new"].a === "أكمل" && by["go:new"].n === "١/٣", "الجديد: one of three readings, «أكمل»");
ok(by["go:near"].a === "سمّع" && !by["go:near"].done, "الجوار read: its تسميع is next");
ok(by["go:far"].a === "اقرأ" && by["go:far"].n === "٠/٣", "المراجعة: not started, «اقرأ»");
ok(by["go:thabit"].done && by["go:thabit"].a === "", "التثبيت done");
ok(by["go:khatm"].a === "أكمل" && /من صفحة ٤١/.test(by["go:khatm"].s), "الختمة: from page 41: " + by["go:khatm"].s);
ok(j.next.length === 5 && j.next[0].s !== "", "tomorrow's rows are there too");
await p.context().close();
const cases = [["go:new", (s) => s.page === 10 && s.live && !s.blind, "الجديد: its reading starts on page 10"],
  ["go:near", (s) => s.live && s.blind && /تسميع صفحة ٨/.test(s.cue), "الجوار: its تسميع starts, the mushaf hidden"],
  ["go:far", (s) => s.live && s.page === 1, "المراجعة: its reading starts on page 1"],
  ["go:khatm", (s) => s.live && s.page === 41, "الختمة: from page 41"],
  ["thabit", (s) => !s.live && s.sheet === "ورد التثبيت", "a part already done opens its wird"]];
for (const [go, test, msg] of cases) {
  const q = await open(go);
  await q.waitForTimeout(1500);
  for (let i = 0; i < 40 && !(await q.evaluate(() => document.getElementById("mic").classList.contains("live"))) && go.startsWith("go:"); i++) await q.waitForTimeout(500);
  const s = await q.evaluate(() => ({ live: document.getElementById("mic").classList.contains("live"), page: JSON.parse(localStorage.getItem("tasmee.page") ?? "0"), blind: document.body.classList.contains("blind"), cue: document.getElementById("cue").textContent, sheet: document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent }));
  ok(test(s), msg + " · " + JSON.stringify(s).slice(0, 120));
  await q.context().close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
