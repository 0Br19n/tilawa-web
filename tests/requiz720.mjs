// 7.20: ورد التثبيت: its quiz, once passed, can be taken again as a trial; the pass stands
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 10, dir: 1, perDay: 1, reps: 1, near: 0, far: 0, memorized: [1, 2, 3, 4, 5, 6], lastRev: {}, day: { key, newPages: [10], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, pages: [2, 3], perDay: 2, reps: 1, quiz: true, quizN: 2, quizMax: 3, day: { key, pages: [2, 3], reps: { 2: 1, 3: 1 }, quizOk: true } }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
const th = () => p.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem("tasmee.thabit")).day));
console.log("thabit day:", await th());
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="thabit"]'); await p.waitForTimeout(500);
const before = await th();
ok(await p.evaluate(() => { const x = document.getElementById("th-requiz"); return !!x && /أعد/.test(x.textContent) && /اجتزته ✓/.test(x.closest(".set").textContent) && !document.getElementById("th-quiz"); }), "passed: the row has «أعد»");
await p.screenshot({ path: "/tmp/requiz_th.png" });
await p.click("#th-requiz");
await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(600);
const cue = (await p.textContent("#cue")).replace(/\s+/g, " ");
ok(/اختبار التثبيت · تجربة/.test(cue) && /السؤال ١ من ٢/.test(cue), "the trial runs: " + cue.slice(0, 60));
await p.click("#mic"); await p.waitForFunction(() => /أُوقف/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {}); await p.waitForTimeout(300);
ok(await th() === before && (await p.evaluate(() => localStorage.getItem("tasmee.quizrun"))) === null, "stopped: the day as it was, nothing kept of the trial");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
