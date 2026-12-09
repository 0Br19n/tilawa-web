// every screen of the app, for a look at the interface: /tmp/ui/<flow>-<nn>-<name>.png
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let n = 0;
async function open(flow, scheme, seed) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1.5, colorScheme: scheme, hasTouch: true });
  const p = await ctx.newPage(); p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => console.log("pageerror:", e.message));
  await p.addInitScript(([seedSrc, dark]) => {
    window.Shell = { night: () => dark, theme() {}, setReminders() {}, takeOpen: () => "", takeDone: () => "", saveBackup() {}, openBackup() {}, autoBackup() {} };
    const W = window.Worker; window.__w = [];
    window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.askedMadina", "1");
    new Function(seedSrc)();
  }, [`(${seed.toString()})()`, scheme === "dark"]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2800);
  p.flow = flow;
  return p;
}
const snap = async (p, name) => { await p.waitForTimeout(450); await p.screenshot({ path: `/tmp/ui/${p.flow}-${String(++n).padStart(2, "0")}-${name}.png` }); };
// the sheet as it opens, then scrolled to its end in screenfuls
const sheet = async (p, name, max = 4) => {
  await snap(p, name);
  for (let k = 2; k <= max; k++) {
    const more = await p.evaluate(() => { const s = document.getElementById("sheet-body"); if (!s || s.scrollTop + s.clientHeight >= s.scrollHeight - 8) return false; s.scrollTop += s.clientHeight - 60; return true; });
    if (!more) break;
    await snap(p, name + k);
  }
};
const step = async (label, f) => { try { await f(); } catch (e) { console.log("SKIP", label, String(e.message).split("\n")[0].slice(0, 110)); } };
const hub = async (p) => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(250); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); };
const close = async (p) => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); };
const seed = () => {
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = []; for (let x = 553; x <= 604; x++) mem.push(x);
  localStorage.setItem("tasmee.tour", "1");
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 552, lastRev: {}, method: "page", gate: true, test: { new: true, near: "quiz", far: "tasmee", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [552], reps: { 552: 2 }, nearDone: [557, 558], farPages: [562, 563, 564, 565, 566, 567, 568, 569, 570, 571], farDone: [562, 563, 564] } }));
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 3, reps: 3, test: true, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 3, rounds: 1, day: { key, pages: [582, 583, 584], reps: { 582: 3, 583: 1 } } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, days: 30, pos: 128, dayKey: key, dayStart: 121, done: 2, startedAt: Date.now() - 6 * 86400000 }));
  const now = Date.now(), ss = [];
  for (let k = 0; k < 9; k++) ss.push({ id: "s" + k, start: now - k * 86400000 - 3600000, ms: 900000, mode: "free", ayahs: [5700 + k], mistakes: [] });
  ss.push({ id: "e1", start: now - 7200000, ms: 600000, mode: "free", ayahs: [5684], mistakes: [{ s: 78, a: 12, w: 2, cls: "omitted_word", text: "فَوْقَكُمْ" }, { s: 81, a: 5, w: 1, cls: "wrong_word", text: "وَإِذَا" }] });
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss));
  localStorage.setItem("tasmee.wscore", JSON.stringify({ "78:12:2": 2, "81:5:1": 1, "67:3:10": 3, "68:9:1": 1 }));
  localStorage.setItem("tasmee.reminders", JSON.stringify([{ on: true, h: 5, m: 30, days: [0, 1, 2, 3, 4, 5, 6], kind: "hifz" }, { on: true, h: 20, m: 0, days: [0, 1, 2, 3, 4], kind: "khatm" }]));
  localStorage.setItem("tasmee.bookmarks", JSON.stringify([{ page: 3, t: now }, { page: 293, t: now }]));
  localStorage.setItem("tasmee.page", "3");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: true }));
};
const which = process.argv[2] || "all";
if (which === "all" || which === "a") {
  const p = await open("a", "dark", seed);
  await snap(p, "main");
  await step("veil", async () => { await p.click("#veil"); await snap(p, "veil"); await p.click("#veil"); await snap(p, "blind"); await p.click("#veil"); await p.waitForTimeout(300); });
  await step("index", async () => { await p.click('[data-open="index"]'); await sheet(p, "index", 2); await close(p); });
  await step("search", async () => { await p.click("#search-top"); await p.waitForTimeout(400); await snap(p, "search"); await p.keyboard.type("الرحمن"); await p.waitForTimeout(900); await snap(p, "search-q"); await close(p); });
  await step("ayah", async () => { await p.evaluate(() => { const w = document.querySelector("#pager .w, #pager [data-k]"); }); await p.mouse.move(180, 300); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForTimeout(500); await sheet(p, "ayah", 2); await close(p); });
  await step("hub", async () => { await hub(p); await sheet(p, "hub", 2); });
  await step("hifz", async () => { await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); await sheet(p, "hifz", 3); });
  await step("hifz-edit", async () => { await p.evaluate(() => document.getElementById("sheet-body").scrollTop = 0); await p.click("#hz-edit"); await p.waitForTimeout(400); await sheet(p, "hifzset", 5); });
  await step("thabit", async () => { await hub(p); await p.click('[data-f="thabit"]'); await p.waitForTimeout(400); await sheet(p, "thabit", 3); await p.click("#th-edit"); await p.waitForTimeout(400); await sheet(p, "thabitset", 3); });
  await step("khatm", async () => { await hub(p); await p.click('[data-f="khatm"]'); await p.waitForTimeout(400); await sheet(p, "khatm", 2); await p.click("#kh-edit"); await p.waitForTimeout(400); await sheet(p, "khatmset", 2); });
  for (const [f, nm, mx] of [["map", "mem", 3], ["history", "history", 3], ["review", "review", 2], ["rem", "rem", 2]]) await step(nm, async () => { await hub(p); await p.click(`[data-f="${f}"]`); await p.waitForTimeout(500); await sheet(p, nm, mx); });
  await step("features", async () => { await close(p); await p.click('[data-open="features"]'); await p.waitForTimeout(400); await snap(p, "features"); await p.click('[data-f="downloads"]'); await p.waitForTimeout(900); await sheet(p, "downloads", 3); await p.click("#sheet-back"); await p.waitForTimeout(300); await p.click('[data-f="bookmarks"]'); await p.waitForTimeout(400); await snap(p, "bookmarks"); });
  await step("settings", async () => { await close(p); await p.click('[data-open="settings"]'); await p.waitForTimeout(400); await p.evaluate(() => document.querySelectorAll("#sheet-body details").forEach((d) => (d.open = true))); await sheet(p, "settings", 7); await close(p); });
  await step("listen", async () => { await p.click('[data-open="features"]'); await p.waitForTimeout(300); await p.click('[data-f="listen"]'); await p.waitForTimeout(1500); await snap(p, "player"); await p.click("#pl-close").catch(() => {}); });
  await p.context().close();
}
if (which === "all" || which === "b") {
  const p = await open("b", "dark", () => {});
  await step("tour", async () => { await p.waitForTimeout(1200); for (let k = 0; k < 7; k++) { await snap(p, "tour" + (k + 1)); const nx = await p.$("#tour-next"); if (!nx) break; const last = /ابدأ|تم|فهمت/.test(await nx.textContent()); await nx.click(); await p.waitForTimeout(350); if (last || !(await p.$("#tour-ov"))) break; } });
  await p.waitForTimeout(1500); await snap(p, "after-tour");
  await step("dismiss", async () => { await p.evaluate(() => { document.querySelector('#ask [data-a="no"]')?.click(); document.getElementById("sheet-x")?.click(); }); await p.waitForTimeout(400); });
  await step("hub-empty", async () => { await hub(p); await snap(p, "hub-empty"); await p.click('[data-f="addwird"]'); await p.waitForTimeout(400); await snap(p, "addwird"); });
  await step("wizard", async () => { await p.click('[data-f="hifz"]'); await p.waitForTimeout(500); for (let k = 1; k <= 5; k++) { await sheet(p, "wz" + k, 2); const nx = await p.$("#wz-next"); if (!nx || k === 4) break; await nx.click(); await p.waitForTimeout(350); } });
  await step("thabit-new", async () => { await hub(p); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="thabit"]'); await p.waitForTimeout(500); await sheet(p, "thabit-new", 3); });
  await step("khatm-new", async () => { await hub(p); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="khatm"]'); await p.waitForTimeout(500); await sheet(p, "khatm-new", 2); });
  await step("quiz-none", async () => { await hub(p); await p.click('[data-f="quiz"]'); await p.waitForTimeout(900); await snap(p, "quiz-none"); });
  await p.context().close();
}
if (which === "e") {
  const p = await open("e", "dark", () => { localStorage.setItem("tasmee.tour", "1"); });
  await step("hub-empty", async () => { await hub(p); await snap(p, "hub-empty"); await p.click('[data-f="addwird"]'); await p.waitForTimeout(400); await snap(p, "addwird"); });
  await step("wizard", async () => { await p.click('[data-f="hifz"]'); await p.waitForTimeout(500); for (let k = 1; k <= 5; k++) { await sheet(p, "wz" + k, 2); const nx = await p.$("#wz-next"); if (!nx || k === 4) break; await nx.click(); await p.waitForTimeout(350); } });
  await step("thabit-new", async () => { await hub(p); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="thabit"]'); await p.waitForTimeout(500); await sheet(p, "thabit-new", 3); });
  await step("khatm-new", async () => { await hub(p); await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="khatm"]'); await p.waitForTimeout(500); await sheet(p, "khatm-new", 2); });
  await step("quiz-none", async () => { await hub(p); await p.click('[data-f="quiz"]'); await p.waitForTimeout(900); await snap(p, "quiz-none"); await close(p); });
  await step("mem-empty", async () => { await hub(p); await p.click('[data-f="map"]'); await p.waitForTimeout(500); await snap(p, "mem-empty"); });
  await step("history-empty", async () => { await hub(p); await p.click('[data-f="history"]'); await p.waitForTimeout(500); await snap(p, "history-empty"); await hub(p); await p.click('[data-f="review"]'); await p.waitForTimeout(500); await snap(p, "review-empty"); });
  await p.context().close();
}
if (which === "all" || which === "c") {
  const p = await open("c", "light", () => { localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "light" })); });
  await p.evaluate(seed.toString() + "; 0").catch(() => {});
  await p.evaluate(`(${seed.toString()})(); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "light", showSummary: true }))`); await p.reload(); await p.waitForTimeout(2500);
  await snap(p, "main-light");
  await step("veil-l", async () => { await p.click("#veil"); await snap(p, "veil-light"); await p.click("#veil"); await p.click("#veil"); });
  await step("hub-l", async () => { await hub(p); await snap(p, "hub-light"); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); await snap(p, "hifz-light"); });
  await step("settings-l", async () => { await close(p); await p.click('[data-open="settings"]'); await p.waitForTimeout(400); await snap(p, "settings-light"); });
  await p.context().close();
}
if (which === "all" || which === "d") { // a take with mistakes, its live look and its result
  const p = await open("d", "dark", () => { localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ veil: true, showSummary: true })); });
  const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
  const pos = (s, a, w) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(2, 6, 1), end: W(s, a, w) } }] });
  const chk = (cls, s, a, w) => p.evaluate((e) => window.inj(e), { type: "checker", id: `c-${s}-${a}-${w}`, state: "confirmed", errorClass: cls, location: W(s, a, w), timeMs: (t += 100) });
  await step("live", async () => {
    await p.click("#mic"); await p.waitForFunction(() => /ابدأ التلاوة|يبحث|فقد/.test(document.getElementById("live-txt").textContent), null, { timeout: 60000 });
    await snap(p, "live-start");
    const len = { 6: 10, 7: 14, 8: 11, 9: 9 };
    for (let a = 6; a <= 9; a++) for (let w = 1; w <= len[a]; w++) { await pos(2, a, w); if (a === 7 && w === 9) { await chk("wrong_word", 2, 7, 6); await p.waitForTimeout(500); await snap(p, "live-mistake"); } if (a === 8 && w === 8) await chk("omitted_word", 2, 8, 5); }
    await p.waitForTimeout(3500); await snap(p, "live");
    await p.click("#hint"); await snap(p, "live-hint");
    await p.click("#mic"); await p.waitForTimeout(2500); await sheet(p, "result", 2);
  });
  await p.context().close();
}
await b.close();
console.log("shots:", n);
