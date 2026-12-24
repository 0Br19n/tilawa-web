// How long each thing in the app takes on a slow phone: for every action, the time from the tap to the screen being
// drawn and at rest, with the processor slowed (CDP).   node perf2.mjs <port> [throttle=6] [only]
import { chromium } from "playwright-core";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const [port = "8766", rateS = "6", only = ""] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required"] });
const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
const p = await ctx.newPage(); p.setDefaultTimeout(15000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const cdp = await ctx.newCDPSession(p);
const PG = process.env.FONTS ? "465" : "50";
if (process.env.FONTS) await p.route("https://verses.quran.foundation/**", async (r) => { const u = r.request().url(), f = "/tmp/qpcfonts/" + u.replace(/[^a-z0-9.]+/gi, "_"); if (!fs.existsSync(f)) return r.abort(); await r.fulfill({ body: fs.readFileSync(f), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); });
await p.addInitScript((PG) => {
  window.__long = []; try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__long.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ entryTypes: ["longtask"] }); } catch {}
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", PG); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, heat: true }));
  // a long-time user: 400 takes with mistakes, twelve juz memorized, a plan of three wirds
  const ss = []; let t = Date.now() - 200 * 86400000; const ws = {};
  for (let i = 0; i < 400; i++) {
    const from = 1 + ((i * 37) % 6000); const ms = [];
    for (let j = 0; j < 6; j++) { const s = 2 + ((i + j) % 30), a = 1 + ((i * 7 + j * 3) % 40), w = 1 + (j % 4); ms.push({ s, a, w, cls: j % 2 ? "wrong_word" : "skipped_word", text: "كلمة", t: 1000 * j }); ws[`${s}:${a}:${w}`] = (ws[`${s}:${a}:${w}`] ?? 0) + 1; }
    ss.push({ id: String(t), start: t, ms: 600000, mode: "free", kind: i % 3 ? "hifz" : "free", ayahs: Array.from({ length: 40 }, (_, k) => from + k), mistakes: ms }); t += 86400000 / 2;
  }
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss));
  localStorage.setItem("tasmee.wscore", JSON.stringify(ws));
  localStorage.setItem("tasmee.covered", JSON.stringify(Array.from({ length: 6000 }, (_, i) => i + 1)));
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = Array.from({ length: 240 }, (_, i) => 365 + i);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 364, dir: -1, perDay: 1, reps: 3, near: 2, far: 10, memorized: mem, cursor: 363, lastRev: {}, method: "page", day: { key, newPages: [364], reps: {}, nearDone: [], farPages: [562, 563, 564, 565, 566, 567, 568, 569, 570, 571], farDone: [] } }));
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key, pages: [5, 6], reps: {} } }));
}, PG);
await p.goto(`http://127.0.0.1:${port}/`); await p.waitForFunction(() => !document.getElementById("splash")); await p.waitForTimeout(6000);
await cdp.send("Emulation.setCPUThrottlingRate", { rate: +rateS });
// one action: the tap, then until two frames are drawn and no long task for 500 ms. ms = till at rest; blocked = long tasks' sum
const act = async (name, run) => {
  if (only && !name.includes(only)) return;
  await p.waitForTimeout(600);
  const t0 = await p.evaluate(() => { window.__long.length = 0; return performance.now(); });
  try { await run(); } catch (e) { console.log(name.padEnd(34), "SKIPPED " + String(e.message).split("\n")[0].slice(0, 80)); return; }
  const first = await p.evaluate((t0) => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(Math.round(performance.now() - t0))))), t0);
  let rest = 0; for (let i = 0; i < 40; i++) { await p.waitForTimeout(500); const l = await p.evaluate(() => window.__long.at(-1)); const now = await p.evaluate(() => performance.now()); rest = l ? l[0] + l[1] : t0; if (now - rest > 500) break; }
  const long = await p.evaluate(() => window.__long.slice());
  console.log(name.padEnd(34), "drawn " + String(first).padStart(5), "| blocked " + String(long.reduce((a, x) => a + x[1], 0)).padStart(5), "| worst " + String(Math.max(0, ...long.map((x) => x[1]))).padStart(5), "| n " + long.length);
};
const c = (sel) => p.evaluate((s) => { const e = document.querySelector(s); if (!e) throw new Error("no " + s); e.click(); }, sel);
const x = () => p.evaluate(() => document.getElementById("sheet-x").click());
const flip = () => p.evaluate(() => { const el = document.getElementById("pager"); el.scrollBy({ left: -el.clientWidth, behavior: "smooth" }); });
if (process.env.FONTS) console.log("glyph pages:", await p.evaluate(() => document.querySelectorAll(".slide .gl, .slide .qlines").length));
if (process.env.SHORT) { for (let i = 0; i < 4; i++) await act("turn a page " + i, flip); await act("tap the page (bars hide)", () => p.mouse.click(180, 300)); await act("tap the page (bars back)", () => p.mouse.click(180, 300)); await b.close(); process.exit(0); }
await act("turn a page", flip);
await act("turn a page (2)", flip);
await act("hide the ayahs", () => c("#veil"));
await act("turn a page, hidden", flip);
await act("show the ayahs", async () => { await c("#veil"); await p.waitForTimeout(300); if (await p.evaluate(() => document.body.classList.contains("veiled"))) await c("#veil"); });
await act("open الأوراد", () => c('[data-open="hifzhub"]'));
await act("  → المحفوظ", () => c('[data-f="map"]'));
await act("  ← back", () => c("#sheet-back"));
await act("  → السجل", () => c('[data-f="history"]'));
await act("  ← back", () => c("#sheet-back"));
await act("  → أخطائي", () => c('[data-f="review"]'));
await act("  ← back", () => c("#sheet-back"));
await act("  → اختبرني", () => c('[data-f="quiz"]'));
await act("  ← back", () => c("#sheet-back"));
await act("  → أكمل تلاوتي", () => c('[data-f="resume"]'));
await act("close", x);
await act("open الإعدادات", () => c("#set-top"));
await act("  → المظهر", () => c("#look-open"));
await act("  ← back", () => c("#sheet-back"));
await act("  font bigger", () => c('[data-fs="1"]'));
await act("  font smaller", () => c('[data-fs="-1"]'));
await act("  theme dark", () => c('#sheet-body [data-v="dark"]'));
await act("  theme light", () => c('#sheet-body [data-v="light"]'));
await act("  → التحميلات", () => c("#dl-open"));
await act("close", x);
await act("open الفهرس", () => c("#where"));
await act("  الأجزاء", () => c('[data-t="juz"]'));
await act("  go to a surah", async () => { await c('[data-t="surah"]'); await c('[data-page="282"]'); });
await act("open البحث", () => c("#search-top"));
await act("  type a word", () => p.fill("#sheet-body input", "الرحمن"));
await act("close", x);
await act("hold a word (ayah sheet)", async () => { const w = await p.evaluate(() => { const e = [...document.querySelectorAll(".slide .w")].find((e) => { const r = e.getBoundingClientRect(); return r.left > 60 && r.right < 300 && r.top > 200 && r.top < 500; }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; }); await p.mouse.move(w[0], w[1]); await p.mouse.down(); await p.waitForTimeout(900); await p.mouse.up(); });
await act("  → tafsir", () => c("#sheet-body [data-tafsir], #sheet-body #a-tafsir, #sheet-body [data-act=tafsir]"));
await act("close", x);
await act("tap the page (bars hide)", () => p.mouse.click(180, 300));
await act("tap the page (bars back)", () => p.mouse.click(180, 300));
await act("idle 5 s", () => p.waitForTimeout(5000));
console.log(errs.length ? "errors: " + errs.slice(0, 3).join(" | ") : "no page errors");
await b.close();
