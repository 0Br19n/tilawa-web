// like perf2.mjs, on a given port (PORT, default 8766), and a heavy sheet counts until its content is there
// (a screen loaded on first opening appears a moment after the tap): node perf3.mjs
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 } }); const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 }); // roughly a mid-range phone
await p.addInitScript(() => {
  window.__t = []; window.Shell = { night: () => true, theme() {}, setReminders: (j) => window.__t.push([performance.now(), j.length]), takeOpen: () => "" };
  if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = []; for (let x = 100; x <= 604; x++) mem.push(x); const lastRev = {}; for (const x of mem) lastRev[x] = key;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 20, memorized: mem, cursor: 99, lastRev, method: "page", gate: true, test: { new: true, near: "quiz", far: "tasmee", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [99], reps: { 99: 2 }, nearDone: [], farPages: [200,201,202,203,204,205,206,207,208,209,210,211,212,213,214,215,216,217,218,219], farDone: [] } }));
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 3, reps: 3, test: true, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 3, rounds: 1, day: { key, pages: [582, 583, 584], reps: { 582: 1 } } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 20, days: 30, pos: 128, dayKey: key, dayStart: 121, done: 2, startedAt: Date.now() }));
  const ss = []; for (let k = 0; k < 400; k++) ss.push({ id: "s" + k, start: Date.now() - k * 3600000, ms: 900000, mode: "free", ayahs: Array.from({ length: 40 }, (_, i) => 1000 + k + i), mistakes: [{ s: 2, a: 1 + (k % 200), w: 1, cls: "wrong_word", text: "x" }] });
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss));
});
const t0 = Date.now();
await p.goto(`http://127.0.0.1:${PORT}/`, { waitUntil: "load" });
await p.waitForFunction(() => { const s = document.getElementById("splash"); return !s || s.hidden || getComputedStyle(s).display === "none" || getComputedStyle(s).opacity === "0"; }, null, { timeout: 30000 }).catch(() => {});
const tReady = Date.now() - t0;
await p.waitForTimeout(Number(process.env.WAIT || 2500)); // (WAIT: let the app go idle first)
const nav = await p.evaluate(() => { const n = performance.getEntriesByType("navigation")[0]; return { dcl: Math.round(n.domContentLoadedEventEnd), load: Math.round(n.loadEventEnd), nodes: document.querySelectorAll("*").length, slides: document.querySelectorAll("#pager > *").length, lsBytes: Object.keys(localStorage).reduce((a, k) => a + localStorage.getItem(k).length, 0) }; });
// one sync, timed: a widget setting changed
const sync = await p.evaluate(async () => {
  document.querySelector('[data-open="settings"]').click(); await new Promise((r) => setTimeout(r, 400));
  document.querySelectorAll("#sheet-body details").forEach((d) => (d.open = true));
  const out = [];
  for (let k = 0; k < 6; k++) { const btn = document.querySelectorAll('[data-wl="alpha"] button')[k % 3]; const n = window.__t.length, a = performance.now(); btn.click(); const z = performance.now(); out.push(Math.round(z - a)); }
  return out;
});
// opening the heavy sheets
const sheets = await p.evaluate(async () => {
  // until the sheet's title is the one expected (and a frame is drawn)
  const time = async (f, title) => { const a = performance.now(); f(); const t0 = performance.now(); while (title && !document.getElementById("sheet-title").textContent.includes(title) && performance.now() - t0 < 5000) await new Promise((r) => setTimeout(r, 2)); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); return Math.round(performance.now() - a); };
  const res = {};
  document.getElementById("sheet-x").click(); await new Promise((r) => setTimeout(r, 300));
  res.hub = await time(() => document.querySelector('[data-open="hifzhub"]').click());
  res.hifz = await time(() => document.querySelector('[data-f="hifz"]').click());
  document.getElementById("sheet-back").click(); await new Promise((r) => setTimeout(r, 200));
  res.map = await time(() => document.querySelector('[data-f="map"]').click(), "المحفوظ");
  document.getElementById("sheet-back").click(); await new Promise((r) => setTimeout(r, 200));
  res.history = await time(() => document.querySelector('[data-f="history"]').click(), "السجل");
  return res;
});
console.log(JSON.stringify({ readyMs: tReady, nav, syncMsEach: sync, sheetsMs: sheets }));
await b.close();
