// the pictures of the app for the site and the README: /tmp/shot-<name>.png (585x1266)
import { chromium } from "playwright-core";
import { execFileSync } from "child_process";
import fs from "fs";
const PORT = process.env.PORT || 8766;
const only = process.argv.slice(2);
const want = (n) => !only.length || only.includes(n);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const fontCache = "/tmp/qpcfonts"; fs.mkdirSync(fontCache, { recursive: true });
async function open(scheme, seed, arg) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: scheme });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => console.log("pageerror:", e.message));
  // the printed mushafs' page fonts come from their own host: fetched here once and handed to the page
  await p.route("https://verses.quran.foundation/**", async (r) => {
    const u = r.request().url(), f = fontCache + "/" + u.replace(/[^a-z0-9.]+/gi, "_");
    if (!fs.existsSync(f)) execFileSync("curl", ["-s", "--max-time", "30", "-o", f, u]);
    await r.fulfill({ body: fs.readFileSync(f), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } });
  });
  await p.addInitScript(([seedSrc, arg, dark]) => {
    window.Shell = { night: () => dark, theme() {}, setReminders() {}, takeOpen: () => "", saveBackup() {}, openBackup() {} }; // (as inside the Android app)
    const W = window.Worker; window.__w = [];
    window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
    new Function("arg", seedSrc)(arg);
  }, [`(${seed.toString()})(arg)`, arg ?? null, scheme === "dark"]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(3000);
  return p;
}
const snap = async (p, n) => { await p.waitForTimeout(700); await p.screenshot({ path: `/tmp/shot-${n}.png` }); console.log("shot", n); };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w });
let t = 1000;
const pos = (p, s, a, w, from) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...from), end: W(s, a, w) } }] });
const chk = (p, cls, s, a, w) => p.evaluate((e) => window.inj(e), { type: "checker", id: `c-${s}-${a}-${w}`, state: "confirmed", errorClass: cls, location: W(s, a, w), timeMs: (t += 100) });
const startMic = async (p) => { await p.click("#mic"); await p.waitForFunction(() => /ابدأ التلاوة|يبحث|فقد/.test(document.getElementById("live-txt").textContent), null, { timeout: 60000 }); };
// reads 2:6 .. up to a word of 2:9 on page 3, with two mistakes on the way
const recite = async (p, upto) => {
  const len = { 6: 10, 7: 14, 8: 11, 9: 9, 10: 12 };
  for (let a = 6; a <= upto[0]; a++) for (let w = 1; w <= (a === upto[0] ? upto[1] : len[a]); w++) { await pos(p, 2, a, w, [2, 6, 1]); if (a === 7 && w === 9) await chk(p, "wrong_word", 2, 7, 6); if (a === 8 && w === 8) await chk(p, "omitted_word", 2, 8, 5); }
  await p.waitForTimeout(300);
};
const planSeed = () => {
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = [1, 2, 3, 4, 5, 293, 294, 295]; for (let i = 604; i >= 582; i--) mem.push(i); for (let i = 562; i <= 576; i++) mem.push(i);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 562, startBy: "surah", startSurah: 67, dir: -1, perDay: 1, reps: 10, near: 5, far: 10, farBy: "days", farDays: 7, memorized: mem, cursor: 577, lastRev: {}, day: { key, newPages: [577], reps: { 577: 6 }, nearDone: [576, 575], farPages: [583, 590, 597, 1, 293, 294], farDone: [583, 590] } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, pos: 252, dayKey: key, dayStart: 240, done: 12, startedAt: Date.now() - 20 * 86400000 }));
  const now = Date.now(), ss = [];
  for (let k = 0; k < 9; k++) ss.push({ id: "s" + k, start: now - k * 86400000 - 3600000, ms: 900000, mode: "free", ayahs: [5700 + k], mistakes: [] });
  ss.push({ id: "e1", start: now - 7200000, ms: 600000, mode: "free", ayahs: [5684], mistakes: [{ s: 78, a: 12, w: 2, cls: "omitted_word", text: "فَوْقَكُمْ" }, { s: 81, a: 5, w: 1, cls: "wrong_word", text: "وَإِذَا" }] });
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss));
  localStorage.setItem("tasmee.wscore", JSON.stringify({ "78:12:2": 2, "81:5:1": 1, "67:3:10": 3, "68:9:1": 1 }));
  localStorage.setItem("tasmee.reminders", JSON.stringify([{ on: true, h: 5, m: 30, days: [0, 1, 2, 3, 4, 5, 6], kind: "hifz" }, { on: true, h: 20, m: 0, days: [0, 1, 2, 3, 4], kind: "khatm" }, { on: true, h: 16, m: 30, days: [5, 6], kind: "quiz" }]));
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
};
const hub = async (p) => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(450); };

if (want("live") || want("result")) {
  const p = await open("dark", () => { localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ veil: true, showSummary: true })); localStorage.setItem("tasmee.sessions", JSON.stringify([{ id: "1", start: Date.now() - 3600000, ms: 600000, mode: "free", ayahs: [8, 9], mistakes: [{ s: 2, a: 2, w: 3, text: "رَيْبَ", cls: "wrong_word" }] }])); });
  await startMic(p); await recite(p, [9, 4]);
  if (want("live")) { await p.waitForTimeout(3600); await snap(p, "live"); } // (the two mistake notes have gone by then)
  await recite(p, [10, 12]); if (want("result")) await p.waitForTimeout(58000);
  await p.click("#mic"); await p.waitForTimeout(3000);
  if (want("result")) await snap(p, "result");
  await p.context().close();
}
if (want("madina") || want("full")) {
  const p = await open("light", () => { localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "light", mushaf: "madina" })); });
  await p.waitForTimeout(3500);
  if (want("madina")) await snap(p, "madina");
  await p.mouse.click(195, 700); await p.waitForTimeout(900);
  if (want("full")) await snap(p, "full");
  await p.context().close();
}
if (want("tajweed")) {
  const p = await open("dark", () => { localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "dark", mushaf: "tajweed" })); });
  await p.waitForTimeout(3500); await snap(p, "tajweed"); await p.context().close();
}
if (["awrad", "hifz", "khatm", "map", "reminders", "quiz"].some(want)) {
  const p = await open("dark", planSeed);
  await hub(p); if (want("awrad")) await snap(p, "awrad");
  if (want("hifz")) { await p.click('[data-f="hifz"]'); await snap(p, "hifz"); await hub(p); }
  if (want("khatm")) { await p.click('[data-f="khatm"]'); await snap(p, "khatm"); await hub(p); }
  if (want("map")) { await p.click('[data-f="map"]'); await p.waitForTimeout(300); await p.evaluate(() => document.getElementById("map")?.scrollIntoView({ block: "end" })); await snap(p, "map"); await hub(p); }
  if (want("reminders")) { await p.click('[data-f="rem"]'); await snap(p, "reminders"); await hub(p); }
  if (want("quiz")) { await p.click('[data-f="quiz"]'); await p.waitForFunction(() => /ابدأ التلاوة|يبحث/.test(document.getElementById("live-txt").textContent), null, { timeout: 60000 }).catch(() => {}); await snap(p, "quiz"); }
  await p.context().close();
}
if (want("plan")) {
  const p = await open("dark", () => {});
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(450); await p.click('[data-f="hifz"]'); await p.waitForTimeout(500);
  await p.selectOption("#su", "4"); await p.waitForTimeout(200);
  await p.click("#wz-next"); await p.waitForTimeout(250); await p.click('#bmode [data-v="all"]'); await p.waitForTimeout(200);
  await p.click("#wz-next"); await p.waitForTimeout(250); await p.click("#wz-next"); await p.waitForTimeout(300);
  await p.click('#farby [data-v="days"]');
  await snap(p, "plan"); await p.context().close();
}
await b.close();
