import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/sil.wav`] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: "dark" });
const p = await ctx.newPage(); p.setDefaultTimeout(6000);
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = [1, 2, 3, 4, 5, 293, 294, 295]; for (let i = 604; i >= 582; i--) mem.push(i); for (let i = 562; i <= 576; i++) mem.push(i);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 562, startBy: "surah", startSurah: 67, dir: -1, perDay: 1, reps: 10, near: 5, far: 10, memorized: mem, cursor: 577, lastRev: {}, day: { key, newPages: [577], reps: { 577: 6 }, nearDone: [576, 575], farPages: [583, 590, 597, 1, 293], farDone: [583], }, reminder: { on: true, h: 20, m: 30 } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, pos: 252, dayKey: key, dayStart: 240, done: 2, startedAt: Date.now() - 20 * 86400000 }));
  const now = Date.now(), ss = [];
  for (let k = 0; k < 9; k++) ss.push({ id: "s" + k, start: now - k * 86400000 - 3600000, ms: 900000, mode: "free", ayahs: [], mistakes: [] });
  ss.push({ id: "e1", start: now - 7200000, ms: 600000, mode: "free", ayahs: [], mistakes: [{ s: 78, a: 12, w: 2, cls: "omitted_word", at: now }, { s: 81, a: 5, w: 1, cls: "wrong_word", at: now }] });
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss));
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3000);
const snap = async (n) => { await p.waitForTimeout(600); await p.screenshot({ path: `/tmp/shot-${n}.png` }); };
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await snap("hifz"); await b.close(); process.exit(0);
