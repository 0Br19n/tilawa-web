// Random taps over the whole app (SEED, STEPS): any page error, error-log line or console error is reported with the
// last taps before it. node monkey.mjs
import { chromium } from "playwright-core";
const SEED = Number(process.env.SEED || 1), STEPS = Number(process.env.STEPS || 400), PORT = process.env.PORT || 8766;
let s = SEED; const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, colorScheme: rnd() < 0.5 ? "dark" : "light" });
const p = await ctx.newPage(); p.setDefaultTimeout(3000);
const trail = []; const found = new Map();
const note = (kind, m) => { const k = kind + " " + m.slice(0, 160); if (!found.has(k)) found.set(k, trail.slice(-8).join(" > ")); };
p.on("pageerror", (e) => note("pageerror", e.message + " @ " + (e.stack || "").split("\n").slice(1, 3).join(" < ")));
p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|favicon|net::ERR/.test(m.text())) note("console", m.text()); });
p.on("dialog", (d) => { note("dialog", d.message()); d.dismiss().catch(() => {}); });
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1)?.dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  // no file pickers, shares or downloads
  HTMLInputElement.prototype.click = function () {}; navigator.share = undefined; window.open = () => null;
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.v4", "true");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 5, dir: 1, perDay: 1, reps: 2, near: 3, far: 5, memorized: [1, 2, 3, 4, 600, 601, 602, 603, 604], cursor: 5, lastRev: {}, method: "page", day: { key, newPages: [5], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
  const ses = []; for (let i = 0; i < 12; i++) ses.push({ id: String(1e12 + i), start: Date.now() - i * 864e5, ms: 6e5, mode: i % 2 ? "hifz" : "free", ayahs: [8 + i, 9 + i, 10 + i], mistakes: [{ s: 2, a: 1 + i, w: 2, cls: "wrong" }] });
  localStorage.setItem("tasmee.sessions", JSON.stringify(ses));
});
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
for (let i = 0; i < STEPS; i++) {
  const r = rnd();
  try {
    if (r < 0.05) { trail.push("back"); await p.evaluate(() => { if (history.length > 2) history.back(); }); }
    else if (r < 0.09) { trail.push("esc"); await p.keyboard.press("Escape"); }
    else if (r < 0.16) { // engine says the reader is somewhere near the page
      const pg = await p.evaluate(() => { const a = document.querySelector(".slide.cur .w, .w"); return a?.dataset.k; });
      if (pg) { const [s0, a0, w0] = pg.split(":").map(Number); const k = Math.floor(rnd() * 6);
        trail.push(`inj ${s0}:${a0 + (k >> 1)}:${w0 + k}`);
        await p.evaluate((e) => window.inj(e), { type: rnd() < 0.8 ? "position" : "mistake", state: "locked", timeMs: (t += 400), observed: [{ word: W(s0, a0 + (k >> 1), w0 + k), span: { start: W(s0, a0, w0), end: W(s0, a0 + (k >> 1), w0 + k) } }], location: W(s0, a0, w0 + k), kind: "wrong" }); }
    } else if (r < 0.19) { const w = await p.$$(".slide .w"); if (w.length) { const e = w[Math.floor(rnd() * w.length)]; trail.push("word"); await e.click({ timeout: 1500, delay: rnd() < 0.3 ? 700 : 0 }).catch(() => {}); } }
    else if (r < 0.2) { const x = 30 + rnd() * 330, y = 120 + rnd() * 600; trail.push(`tap ${x | 0},${y | 0}`); await p.mouse.click(x, y); }
    else if (r < 0.22) { trail.push("swipe"); await p.mouse.move(300, 400); await p.mouse.down(); await p.mouse.move(60, 410, { steps: 5 }); await p.mouse.up(); }
    else {
      const els = await p.$$("button:visible, [data-f]:visible, [data-open]:visible, .seg button:visible, .chip:visible, .row:visible, #sheet-body [data-k]:visible, #sheet-body a:visible, #ask button:visible, #sheet-body input:visible, [data-page]:visible, label.sw:visible");
      if (!els.length) continue;
      const el = els[Math.floor(rnd() * els.length)];
      const name = await el.evaluate((e) => (e.id ? "#" + e.id : "") + (e.dataset && Object.keys(e.dataset).length ? JSON.stringify(e.dataset).slice(0, 40) : "") + " " + (e.textContent || "").trim().slice(0, 18));
      if (/حذف كل|امسح كل|مسح البيانات|احذف بياناتي/.test(name)) continue;
      trail.push(name.replace(/\s+/g, " "));
      if (rnd() < 0.08) await el.click({ delay: 700, timeout: 2000 }); else await el.click({ timeout: 2000 });
    }
  } catch (e) { /* hidden or moved: not a finding */ }
  await p.waitForTimeout(40 + rnd() * 120);
  if (!p.url().startsWith(`http://127.0.0.1:${PORT}`)) { trail.push("left the app: " + p.url()); note("left", p.url()); await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2000); }
}
const log = await p.evaluate(() => localStorage.getItem("tasmee.errlog"));
if (log) for (const l of JSON.parse(log)) note("errlog", l);
for (const [k, tr] of found) console.log("FOUND", k, "\n      after:", tr);
console.log(`seed ${SEED}: ${found.size} findings`);
await b.close();
