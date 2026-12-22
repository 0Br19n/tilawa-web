// random taps over the whole interface at a phone's size; reports page errors and stuck states
import { chromium } from "playwright-core";
const SEED = +(process.argv[2] || 1), STEPS = +(process.argv[3] || 400);
let r = SEED; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const p = await b.newPage({ viewport: { width: 360, height: 740 } }); p.setDefaultTimeout(3000);
const errs = new Map();
p.on("pageerror", (e) => errs.set(e.message.slice(0, 160), (errs.get(e.message.slice(0, 160)) ?? 0) + 1));
p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) errs.set("console: " + m.text().slice(0, 160), 1); });
await p.route("**/everyayah.com/**", (r) => r.abort());
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 582, dir: 1, perDay: 1, reps: 2, near: 2, far: 2, memorized: Array.from({ length: 20 }, (_, i) => 562 + i), cursor: 583, lastRev: {}, method: "page", day: { key, newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } }));
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key, pages: [5, 6], reps: {} } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 2, pos: 41, dayKey: key, dayStart: 41, done: 0, startedAt: Date.now() })); });
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(2500);
const trail = [];
for (let i = 0; i < STEPS; i++) {
  const els = await p.evaluate(() => [...document.querySelectorAll("button, [role=switch], select, .w, [data-f], [data-open], input[type=range]")].filter((e) => { const r = e.getBoundingClientRect(); if (!(r.width > 4 && r.height > 4 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth)) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (t === e || e.contains(t) || t.contains(e)); }).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, d: (e.id || e.dataset.f || e.dataset.open || e.className || e.tagName).toString().slice(0, 30) + ":" + (e.textContent || "").trim().slice(0, 14) }; }));
  if (!els.length) { trail.push("NOTHING TO TAP"); await p.keyboard.press("Escape"); continue; }
  const e = els[Math.floor(rnd() * els.length)];
  if (/تحميل|نزّل|مشاركة|انسخ/.test(e.d)) continue;
  trail.push(e.d); if (trail.length > 12) trail.shift();
  const before = errs.size;
  if (rnd() < 0.06) { await p.mouse.move(e.x, e.y); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up(); } else await p.mouse.click(e.x, e.y);
  await p.waitForTimeout(rnd() < 0.1 ? 900 : 140);
  if (errs.size > before) console.log("ERR after:", trail.slice(-5).join(" > "), "=>", [...errs.keys()].at(-1));
  if (rnd() < 0.04) await p.evaluate(() => window.onBack?.());
}
const st = await p.evaluate(() => ({ live: document.getElementById("mic").classList.contains("live"), loading: document.getElementById("mic").classList.contains("loading"), sheet: document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent, ask: !!document.getElementById("ask"), body: document.body.className, ls: Object.keys(localStorage).length }));
console.log("seed", SEED, "errors:", errs.size, JSON.stringify([...errs]), "| end state:", JSON.stringify(st));
await b.close();
