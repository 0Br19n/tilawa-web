// screenshots for the site, from the 7.10 build (the ones that show the bar below and the wird sheets)
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
async function page(settings, extra) {
  const p = await (await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5 })).newPage(); p.setDefaultTimeout(9000);
  await p.addInitScript(([settings, extra]) => {
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.tjKey", "1");
    localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings }));
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    const mem = []; for (let x = 562; x <= 604; x++) mem.push(x); for (let x = 553; x <= 561; x++) mem.push(x);
    localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 552, lastRev: {}, method: "page", gate: true, test: { new: true, near: "quiz", far: "off", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [552], reps: { 552: 2 }, nearDone: extra === "quiz" ? [557, 558, 559, 560, 561] : [557, 558], farPages: [562, 563, 564, 565, 566, 567, 568, 569, 570, 571], farDone: [562, 563, 564] } }));
    localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 3, reps: 3, test: false, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 3, rounds: 1, day: { key, pages: [582, 583, 584], reps: { 582: 3, 583: 1 } } }));
    localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, days: 30, pos: 128, dayKey: key, dayStart: 121, done: 2, startedAt: Date.now() - 6 * 86400000 }));
  }, [settings, extra]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3000);
  return p;
}
const S = async (p, n) => { await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/site-shots/${n}.png` }); console.log("shot", n); };
const open = async (p, f) => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); if (f) { await p.click(`[data-f="${f}"]`); await p.waitForTimeout(500); } };
let p = await page({});
await open(p); await S(p, "awrad");
await open(p, "hifz"); await S(p, "hifz");
await open(p, "khatm"); await S(p, "khatm");
await p.close();
p = await page({}, "quiz");
await open(p, "hifz"); await p.click('[data-quiz="near"]'); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await S(p, "quiz");
await p.close();
p = await page({ mushaf: "tajweed", theme: "dark" });
await p.evaluate(() => localStorage.setItem("tasmee.page", "3")); await p.reload(); await p.waitForTimeout(6500); await S(p, "tajweed");
await p.close();
p = await page({ mushaf: "madina", theme: "light" });
await p.evaluate(() => localStorage.setItem("tasmee.page", "3")); await p.reload(); await p.waitForTimeout(6500); await S(p, "madina");
await b.close();
