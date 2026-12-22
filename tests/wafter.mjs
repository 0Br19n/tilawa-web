import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 360, height: 740 } });
p.on("pageerror", (e) => console.log("pageerror", e.message));
await p.addInitScript(() => {
  window.__rem = [];
  window.Shell = { keepOn() {}, listening() {}, listening2() {}, night: () => true, theme() {}, themeColor() {}, setReminders: (j) => window.__rem.push(j), takeOpen: () => "", takeDone: () => "", fullState: () => "none" };
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 582, dir: 1, perDay: 1, reps: 2, near: 2, far: 2, memorized: Array.from({ length: 20 }, (_, i) => 562 + i), cursor: 583, lastRev: {}, method: "page", day: { key, newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } }));
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key, pages: [5, 6], reps: {} } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 2, pos: 41, dayKey: key, dayStart: 41, done: 0, startedAt: Date.now() }));
});
await p.goto(`http://127.0.0.1:${process.env.PORT || 8769}/`); await p.waitForFunction(() => !document.getElementById("splash")); await p.waitForTimeout(2500);
const snap = () => p.evaluate(() => ({ wlog: JSON.parse(localStorage.getItem("tasmee.wlog") ?? "[]").map((e) => e.x), wdays: localStorage.getItem("tasmee.wdays"), hifz: localStorage.getItem("tasmee.hifz"), thabit: localStorage.getItem("tasmee.thabit"), khatm: localStorage.getItem("tasmee.khatm") }));
const a = await snap();
await p.evaluate(() => window.onAppHide()); await p.waitForTimeout(300);
await p.evaluate(() => window.onAppHide()); await p.waitForTimeout(300);
const c = await snap();
console.log("log before:", JSON.stringify(a.wlog)); console.log("log after leaving twice:", JSON.stringify(c.wlog));
console.log("wdays same:", a.wdays === c.wdays, "| hifz same:", a.hifz === c.hifz, "| thabit same:", a.thabit === c.thabit, "| khatm same:", a.khatm === c.khatm);
if (a.wdays !== c.wdays) { console.log(" before:", (a.wdays ?? "").slice(0, 400)); console.log(" after :", (c.wdays ?? "").slice(0, 400)); }
const rows = await p.evaluate(() => JSON.parse(window.__rem.at(-1)).rows.map((r) => r.t + ":" + r.n + (r.r ? "→" + JSON.stringify(r.r) : "")));
console.log("rows:", rows.join(" | "));
await b.close();
