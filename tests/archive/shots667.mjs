// the new screens, on a small phone, to look at
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await (await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 })).newPage(); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  window.Shell = { night: () => true, theme() {}, setReminders() {}, takeOpen: () => "" };
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 540, dir: 1, perDay: 1, reps: 3, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", test: { new: true, near: "quiz", far: "off", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 3, qlenNear: 1 }, day: { key, newPages: [540], reps: { 540: 1 }, nearDone: [531, 532, 533], farPages: [], farDone: [] } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, days: 30, pos: 41, dayKey: key, dayStart: 41, done: 0, startedAt: Date.now() }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
const S = (n) => p.screenshot({ path: `/tmp/shots667/${n}.png` });
const close = async () => { await p.evaluate(() => { document.getElementById("ask")?.querySelector('[data-a="no"]')?.click(); document.getElementById("sheet-x")?.click(); }); await p.waitForTimeout(300); };
const hub = async (f) => { await close(); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click(`[data-f="${f}"]`); await p.waitForTimeout(500); };
await hub("hifz"); await S("1-hifz");
await p.click("#hz-newdone"); await p.waitForTimeout(300); await S("2-confirm");
await hub("khatm"); await S("3-khatm");
await p.click("#kh-edit"); await p.waitForTimeout(400); await S("4-khatm-setup");
await close(); await p.click('[data-open="settings"]'); await p.waitForTimeout(400);
await p.evaluate(() => { const d = document.querySelector("[data-wl]").closest("details"); d.open = true; d.scrollIntoView({ block: "start" }); }); await p.waitForTimeout(300); await S("5-widget-settings");
await hub("hifz"); await p.click('[data-quiz="near"]'); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(700); await S("6-quiz");
await p.click("#mic"); await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live")); await p.waitForTimeout(5200);
await close(); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="quiz"]'); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(4000); await S("7-quizme");
console.log(errs.join("|") || "no errors"); await b.close();
