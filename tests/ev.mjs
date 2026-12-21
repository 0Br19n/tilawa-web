// generic harness: node ev.mjs <wav> <secs> <mode>   mode: free | wird:<page>[:half[:reps]] | resume:<ayahId>
import { chromium } from "playwright-core";
const [wav, secsS, mode = "free", extra = ""] = process.argv.slice(2);
const secs = +secsS;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/${wav}.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
p.on("console", m => { if (m.type() === "error") console.log("console.error:", m.text().slice(0, 200)); });
await p.addInitScript(([mode, extra, ls]) => {
  const W = window.Worker;
  window.__ev = [];
  window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener("message", (e) => { if (e.data && e.data.t === "ev") window.__ev.push(e.data.e); }); } };
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...(extra ? JSON.parse(extra) : {}) }));
  for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, v);
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const [kind, a, h, r] = mode.split(":");
  if (kind === "wird") { const pages = a.split("+").map(Number), page = pages[0]; localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: page, dir: 1, perDay: h ? 0.5 : pages.length, reps: +(r || 1), near: 0, far: 0, memorized: [], cursor: pages.at(-1) + 1, lastRev: {}, farPtr: 0, day: { key, newPages: pages, reps: {}, nearDone: [], farPages: [], farDone: [], ...(h ? { half: +h } : {}) } })); }
  if (kind === "resume") localStorage.setItem("tasmee.sessions", JSON.stringify([{ id: "1", start: Date.now() - 86400000, ms: 60000, mode: "free", ayahs: [+a - 1], mistakes: [] }]));
}, [mode, extra, JSON.parse(process.env.LS || "{}")]);
await p.goto(`http://127.0.0.1:${process.env.PORT || 8766}/`); await p.waitForTimeout(2500);
const toasts = []; await p.exposeFunction("logT", t => toasts.push(t));
await p.evaluate(() => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.textContent && window.logT(n.textContent)))).observe(document.getElementById("toast"), { childList: true }));
const kind = mode.split(":")[0];
if (kind === "wird") { await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); await p.click("#hz-go"); }
else if (kind === "resume") { await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="resume"]'); await p.waitForTimeout(700); await p.click("#mic"); }
else await p.click("#mic");
const tl = [];
for (let t = 0; t < secs * 2; t++) {
  await p.waitForTimeout(500);
  const st = await p.evaluate(() => (document.getElementById("live-chip").classList.contains("held") ? "H " : "  ") + document.getElementById("live-txt").textContent + " | cur=" + (document.querySelector("#pager .w.cur")?.dataset.k ?? "-"));
  if (tl.at(-1)?.st !== st) tl.push({ t: t / 2, st });
}
const held = await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"));
await p.click("#mic").catch(() => {}); await p.waitForTimeout(2500);
const ev = await p.evaluate(() => window.__ev);
const pos = ev.filter(e => e.type === "position").map(e => `${e.state[0]}${e.observed?.[0]?.word ? e.observed[0].word.surah + ":" + e.observed[0].word.ayah + ":" + e.observed[0].word.word : "-"}`);
const posC = pos.filter((x, i) => i === 0 || x !== pos[i - 1]);
const chk = ev.filter(e => e.type === "checker").map(e => `${e.state}/${e.errorClass}@${e.location.surah}:${e.location.ayah}:${e.location.word}`);
const marks = await p.evaluate(() => [...document.querySelectorAll("#pager .m")].map(e => e.dataset.k + "=" + [...e.classList].filter(c => !["w","m","said","cur","seg-end"].includes(c) && !/^h\d$/.test(c)).join(",")));
const plan = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz") || "null"));
const sess = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") || "[]").slice(-1)[0]);
if (process.env.RAW) { const fs = await import("node:fs"); fs.writeFileSync(process.env.RAW, JSON.stringify(ev)); }
console.log(`### ${wav} [${mode}] held=${held}`);
if (process.env.POS === "1") console.log(" positions:", posC.join(" "));
if (process.env.POS === "2") { const t0 = ev.find(e => e.type === "position")?.timeMs ?? 0; let last = ""; for (const e of ev.filter(e => e.type === "position")) { const o = e.observed?.[0]; const s = `${e.state[0]} ${o ? o.word.surah + ":" + o.word.ayah + ":" + o.word.word : "-"} from ${o?.span?.start ? o.span.start.surah + ":" + o.span.start.ayah + ":" + o.span.start.word : "-"}${e.hold ? " HOLD" : ""}${e.relocated ? " RELOC" : ""}`; if (s !== last) console.log("   " + ((e.timeMs - t0) / 1000).toFixed(1).padStart(5), s); last = s; } }
if (process.env.POS === "3") { const t0 = ev.find(e => e.type === "position")?.timeMs ?? 0; let lastO = "", lastS = "", prev = null, n = 0; for (const e of ev.filter(e => e.type === "position")) { const o = e.observed?.[0]; const w = o ? o.word.surah + ":" + o.word.ayah + ":" + o.word.word : "-"; const og = o?.span?.start ? o.span.start.surah + ":" + o.span.start.ayah + ":" + o.span.start.word : "-"; const line = `${((e.timeMs - t0) / 1000).toFixed(1).padStart(6)} ${e.state[0]} ${w} from ${og}${e.hold ? " HOLD" : ""}${e.relocated ? " RELOC" : ""}`; const key = e.state[0] + w; if (key === lastS) continue; lastS = key; if (og !== lastO || e.state !== "locked" || e.hold || e.relocated) { if (prev && n) console.log("   " + prev + (n > 1 ? `   (…${n} locked steps)` : "")); console.log("   " + line); n = 0; prev = null; lastO = og; } else { prev = line; n++; } } if (prev) console.log("   " + prev + `   (…${n})`); }
if (process.env.TL === "2") { let ph = null; for (const x of tl) { const h = x.st.startsWith("H"); if (h !== ph) console.log("   t=" + String(x.t).padStart(5), x.st); ph = h; } }
if (process.env.TL === "1") for (const x of tl) console.log("   t=" + String(x.t).padStart(5), x.st);
console.log(" checker:", chk.join("  ") || "(none)");
console.log(" marks:", marks.join(" ") || "(none)", "| toasts:", JSON.stringify(toasts));
if (plan?.day) console.log(" reps:", JSON.stringify(plan.day.reps));
if (sess && kind !== "resume") console.log(" saved mistakes:", (sess.mistakes || []).map(m => `${m.cls}@${m.s}:${m.a}:${m.w}`).join(" ") || "(none)", "| ayahs:", sess.ayahs?.length);
await b.close();
