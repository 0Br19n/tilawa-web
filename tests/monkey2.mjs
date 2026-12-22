// A harder random test (12-22, the owner: «مراجعة شاملة… ولا غلط»): random taps, holds, swipes, typing, the back key,
// the engine's events while a take runs (positions and mistakes at random words), the app hidden and shown, reloaded,
// and the clock moved a day on. After each step: no page error, and nothing shown that reads «undefined», «NaN»,
// «null» or «[object». The seed sets the mode the run starts in.
//   node monkey2.mjs <seed> <steps>
import { chromium } from "playwright-core";
const SEED = +(process.argv[2] || 1), STEPS = +(process.argv[3] || 400);
let r = SEED * 7919 + 13; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
const pick = (a) => a[Math.floor(rnd() * a.length)];
const MODE = ["plain", "veil", "blind", "heat", "wirds2", "empty"][SEED % 6];
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const ctx = await b.newContext({ viewport: { width: 360, height: 740 } });
const p = await ctx.newPage(); p.setDefaultTimeout(3000);
const errs = new Map(); let lastTrail = "";
const note = (m) => { const k = m.slice(0, 200); if (!errs.has(k)) { errs.set(k, lastTrail); console.log("ERR:", k, "\n     after:", lastTrail); } };
p.on("pageerror", (e) => note("pageerror: " + e.message + " @ " + String(e.stack || "").split("\n").slice(1, 3).join(" | ").replace(/http:\/\/127.0.0.1:\d+\/assets\//g, "")));
p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR|the server responded/.test(m.text())) note("console: " + m.text()); });
const n = 16000 * 2, wav = Buffer.alloc(44 + n * 2); wav.write("RIFF", 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write("WAVEfmt ", 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22); wav.writeUInt32LE(16000, 24); wav.writeUInt32LE(32000, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write("data", 36); wav.writeUInt32LE(n * 2, 40);
await p.route("**/everyayah.com/**", (rt) => (SEED % 2 ? rt.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }) : rt.abort()));
await p.addInitScript(([MODE, FUZZ, SEED, ONLY]) => {
  window.__junk = FUZZ === "junk"; // (values left unreadable on purpose: not a finding)
  // the clock: moved on by __shift (kept over a reload)
  const RD = Date; let off = +(sessionStorage.getItem("off") || 0);
  window.__shift = (ms) => { off += ms; sessionStorage.setItem("off", String(off)); };
  // eslint-disable-next-line no-global-assign
  Date = class extends RD { constructor(...a) { if (a.length) super(...a); else super(RD.now() + off); } static now() { return RD.now() + off; } };
  const Wk = window.Worker; window.__w = [];
  window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1)?.dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1");
  if (MODE === "empty") return;
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const st = { showSummary: MODE !== "plain" };
  if (MODE === "veil") st.veil = true;
  if (MODE === "blind") { st.veil = true; st.blind = true; }
  if (MODE === "heat") { st.heat = true; st.recordTakes = true; }
  localStorage.setItem("tasmee.settings", JSON.stringify(st));
  localStorage.setItem("tasmee.page", MODE === "wirds2" ? "5" : "582");
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 582, dir: 1, perDay: 1, reps: 2, near: 2, far: 2, memorized: Array.from({ length: 20 }, (_, i) => 562 + i), cursor: 583, lastRev: {}, method: MODE === "heat" ? "link" : "page", talqin: MODE === "veil", day: { key, newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } }));
  localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key, pages: [5, 6], reps: {} } }));
  localStorage.setItem("tasmee.khatm", JSON.stringify({ enabled: true, perDay: 2, pos: 41, dayKey: key, dayStart: 41, done: 0, startedAt: Date.now() }));
  if (MODE === "wirds2") {
    localStorage.setItem("tasmee.thabits", JSON.stringify({ list: [{ id: "2", name: "ثانٍ", enabled: true, perDay: 1, reps: 2, src: "range", from: 100, to: 104, at: 0, rounds: 0, day: { key, pages: [100], reps: {} } }] }));
    localStorage.setItem("tasmee.khatms", JSON.stringify({ list: [{ id: "2", name: "ختمة ثانية", enabled: true, perDay: 3, pos: 300, dayKey: key, dayStart: 300, done: 1, startedAt: Date.now() }] }));
  }
  const ss = []; let t = Date.now() - 30 * 86400000; const ws = {};
  for (let i = 0; i < 40; i++) { const from = 5673 + (i % 60); const ms = []; for (let j = 0; j < 3; j++) { const s = 67, a = 1 + ((i + j) % 28), w = 1 + (j % 3); ms.push({ s, a, w, cls: j % 2 ? "wrong_word" : "skipped_word", text: "كلمة", t: 1000 * j }); ws[`${s}:${a}:${w}`] = 2; } ss.push({ id: String(t), start: t, ms: 300000, mode: "free", kind: i % 3 ? "hifz" : "free", ayahs: Array.from({ length: 10 }, (_, k) => from + k), mistakes: ms }); t += 86400000 / 2; }
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss)); localStorage.setItem("tasmee.wscore", JSON.stringify(ws));
  if (!FUZZ) return;
  // a long-used phone's other keys, then every stored value spoiled in the way asked for
  localStorage.setItem("tasmee.similar", JSON.stringify({ "100-200": { a: 100, b: 200, n: 2, t: Date.now() }, "5700-5800": { a: 5700, b: 5800, n: 1, t: Date.now() } }));
  localStorage.setItem("tasmee.recent", JSON.stringify(["الرحمن", "صفحة ٥"]));
  localStorage.setItem("tasmee.bookmarks", JSON.stringify([5, 300, 6000]));
  localStorage.setItem("tasmee.covered", JSON.stringify(Array.from({ length: 300 }, (_, i) => 5600 + i)));
  localStorage.setItem("tasmee.reminders", JSON.stringify([{ on: true, time: "05:30", kind: "hifz" }, { on: false, time: "20:00", kind: "thabit" }]));
  localStorage.setItem("tasmee.wlog", JSON.stringify([{ t: Date.now() - 5000, x: "قرأت صفحة ٥٨٢", ok: true }, { t: Date.now() - 86400000, x: "اختبار المراجعة: لم تجتز", ok: false, by: "hand" }]));
  localStorage.setItem("tasmee.wdays", JSON.stringify({ [key]: { n: 1, f: 0, r: 2 }, "2026-12-20": { n: 1, f: 1, r: 1 } }));
  localStorage.setItem("tasmee.streak0", JSON.stringify({ day: key, n: 3 }));
  localStorage.setItem("tasmee.quizrun", JSON.stringify({ [`hifz:far:${key}`]: { i: 1, errs: ["2:5:1"], parts: [{ keys: ["2:5:1", "2:5:2"], page: 2 }, { keys: ["2:6:1"], page: 3 }] } }));
  localStorage.setItem("tasmee.talqin", JSON.stringify({ each: 3, whole: 1 }));
  localStorage.setItem("tasmee.fit", JSON.stringify({ v: "x", m: { a: 1 } }));
  let r = SEED * 104729 + 7; const rnd = () => (r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff;
  const XSS = '"><img src=x onerror="window.__xss=1"><b a="';
  const NUMS = [-1, 0, 1e9, 3.7, null, "12", XSS, 605, 6237, -604, 1e21, [], {}];
  const deep = (v, f) => (Array.isArray(v) ? v.map((x) => deep(x, f)) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deep(x, f)])) : f(v));
  for (const k of Object.keys(localStorage)) {
    if (!k.startsWith("tasmee.") || k === "tasmee.v4" || k === "tasmee.tour" || k === "tasmee.askedMadina") continue;
    if (ONLY && k !== "tasmee." + ONLY) continue;
    const raw = localStorage.getItem(k); let v; try { v = JSON.parse(raw); } catch { v = raw; }
    let out;
    if (FUZZ === "junk") out = ["{garbage", "", "undefined", "[1,2", "\u0000", "{\"a\":"][Math.floor(rnd() * 6)];
    else if (FUZZ === "type") out = JSON.stringify([5, "str", null, [], {}, true, [null], { a: null }, [[]], "5", -1][Math.floor(rnd() * 11)]);
    else if (FUZZ === "xss") out = JSON.stringify(deep(v, (x) => (typeof x === "string" ? XSS : x)));
    else if (FUZZ === "xssall") out = JSON.stringify(deep(v, (x) => (typeof x === "boolean" ? x : XSS)));
    else if (FUZZ === "num") out = JSON.stringify(deep(v, (x) => (typeof x === "number" && rnd() < 0.6 ? NUMS[Math.floor(rnd() * NUMS.length)] : x)));
    else if (FUZZ === "leaf") out = JSON.stringify(deep(v, (x) => (rnd() < 0.3 ? [null, [], {}, "", -3, true, XSS, 1e12][Math.floor(rnd() * 8)] : x)));
    else if (FUZZ === "keys") out = JSON.stringify(deep(v, (x) => x), (kk, x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).filter(() => rnd() > 0.3)) : x));
    else out = raw;
    try { localStorage.setItem(k, out); } catch {}
  }
}, [MODE, process.env.FUZZ || "", SEED, process.env.ONLY || ""]);
const URL0 = `http://127.0.0.1:${process.env.PORT || 8766}/`;
await p.goto(URL0); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }).catch(() => note("the splash never left")); await p.waitForTimeout(1500);
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
const trail = []; let tMs = 1000, cid = 0; const openIds = [];
if (process.env.FUZZ || process.env.TOUR) {
  // every sheet opened once, in order (a spoiled value must not keep any of them from opening)
  const c = async (sel, wait = 350) => { lastTrail = "tour: " + sel; const ok = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel).catch(() => false); await p.waitForTimeout(wait); if (await p.evaluate(() => { const v = window.__xss; window.__xss = 0; return v; }).catch(() => 0)) note("script ran from a stored value (XSS) at " + sel + " · sheet «" + (await p.evaluate(() => document.getElementById("sheet-title")?.textContent).catch(() => "")) + "»"); return ok; };
  if (await p.evaluate(() => { const v = window.__xss; window.__xss = 0; return v; }).catch(() => 0)) note("script ran from a stored value (XSS) at opening");
  const x = () => c("#sheet-x", 250), hub = () => c('[data-open="hifzhub"]');
  for (const f of ["hifz", "thabit", "khatm", "addwird", "talqin", "quiz", "map", "history", "review"]) { await hub(); await c(`#sheet [data-f="${f}"]`); if (f === "history") { await c("#sheet-body .list .row, #sheet-body [data-id]"); await c('#hs-tabs [data-v="wird"]'); await c("#sheet-body [data-day]"); await c("#sheet-body [data-take]"); await c("#sheet-back"); await c("#sheet-back"); } if (f === "review") for (const v of ["today", "similar", "weak"]) await c(`#rv-tab [data-v="${v}"]`); if (f === "hifz") { await c("#hz-log, [data-log]"); await c("#sheet-back"); await c("#hz-edit, [data-edit]"); } await x(); }
  await hub(); for (const g of ["hifz", "thabit", "khatm"]) { await c(`#sheet [data-go="${g}"]`, 900); if (await p.evaluate(() => document.body.classList.contains("live"))) { await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 60000 }).catch(() => {}); await c("#mic", 1500); } await x(); await c("#wird-x", 500); await p.evaluate(() => document.querySelector("#ask [data-a=yes]")?.click()); await hub(); }
  await x();
  await c("#set-top"); for (const sel of ["#look-open", "#sheet-back", "#dl-open", "#sheet-back", "#mode-open", "#sheet-back", "#tour", "#sheet-back"]) await c(sel); await x();
  await c("#where"); for (const t of ["juz", "bm", "surah"]) await c(`[data-t="${t}"]`); await x();
  await c("#search-top"); await p.evaluate(() => { const q = document.getElementById("q"); if (q) { q.value = ""; q.dispatchEvent(new Event("input")); } }); await p.waitForTimeout(400); await x();
  await c('[data-open="listen"]'); await x(); await c("#veil"); await c("#veil"); await c("#veil");
  await c("#mic", 300); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 60000 }).catch(() => {});
  { const keys = (await p.evaluate(() => (window.pageKeys ? window.pageKeys(Number(localStorage.getItem("tasmee.page")) || 1) : [])).catch(() => [])).slice(0, 14); for (const k of keys) { await p.evaluate((e) => window.inj(e), { type: "position", v: 1, timeMs: (tMs += 300), state: "locked", expected: null, observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) }, confidence: 1, cost: 0, per: 0 }] }).catch(() => {}); await p.waitForTimeout(40); } }
  await p.waitForTimeout(4200); await c("#mic", 2500); await x();
}
const TEXTS = ["ورد", "<b>x</b>", "\"><img src=x onerror=window.__xss=1>", "١٢٣", "0", "999999", "-5", "أ".repeat(120), "😀", "  ", "3.7", "٥٠"];
const CLS = ["wrong_word", "omitted_word", "added_word", "skipped_passage", "short_vowel", "vowel_length", "consonant_sad_sin"];
let stuckLoading = 0;
for (let i = 0; i < STEPS; i++) {
  const x = rnd(); let did = "";
  const isLive = await p.evaluate(() => document.getElementById("mic")?.classList.contains("live") ?? false).catch(() => false);
  try {
    if (x < 0.10 && isLive) {
      // the engine: a position at a random word of the page shown (or of a far one), or a mistake's event
      const keys = await p.evaluate((far) => { const pg = Number(localStorage.getItem("tasmee.page") || 1); return window.pageKeys ? window.pageKeys(far ? 1 + Math.floor(Math.random() * 604) : pg) : []; }, rnd() < 0.08);
      if (keys.length) {
        const k = pick(keys), k0 = keys[Math.floor(rnd() * (keys.indexOf(k) + 1))];
        if (rnd() < 0.7) { const stt = pick(["locked", "locked", "locked", "locked", "ambiguous", "acquiring", "lost"]); await p.evaluate((e) => window.inj(e), { type: "position", v: 1, timeMs: (tMs += 300), state: stt, expected: null, observed: stt === "lost" || stt === "acquiring" ? [] : [{ word: W(k), span: { start: W(k0), end: W(k) }, confidence: rnd(), cost: 0, per: 0 }], ...(rnd() < 0.05 ? { hold: "start" } : {}) }); did = "ev:pos:" + stt + ":" + k; }
        else { const again = openIds.length && rnd() < 0.5; const id = again ? openIds.splice(Math.floor(rnd() * openIds.length), 1)[0] : { id: "c" + ++cid, k, cls: pick(CLS) }; const stt = again ? pick(["confirmed", "resolved", "uncertain", "confirmed"]) : "suspected"; if (!again) openIds.push(id); await p.evaluate((e) => window.inj(e), { type: "checker", v: 1, id: id.id, timeMs: (tMs += 100), state: stt, errorClass: id.cls, location: W(id.k), expected: "كلمة", observed: "كلمه", confidence: rnd(), ...(stt === "suspected" && rnd() < 0.3 ? { due: true } : {}) }); did = "ev:chk:" + stt + ":" + id.cls + ":" + id.k; }
      }
    } else if (x < 0.14) { await p.evaluate(() => window.onBack?.()); did = "back"; }
    else if (x < 0.18) { const dir = rnd() < 0.5 ? -1 : 1; await p.evaluate((d) => { const el = document.getElementById("pager"); el.scrollBy({ left: d * el.clientWidth, behavior: "instant" }); }, dir); did = "flip" + dir; }
    else if (x < 0.21) {
      const ok = await p.evaluate((t) => { const els = [...document.querySelectorAll("input:not([type=range]):not([type=file]):not([type=checkbox]), textarea")].filter((e) => e.offsetParent); if (!els.length) return false; const e = els[Math.floor(Math.random() * els.length)]; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set; if (e.tagName === "INPUT" && set) set.call(e, t); else e.value = t; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); return true; }, pick(TEXTS));
      did = ok ? "type" : "";
    } else if (x < 0.225) {
      const hide = rnd() < 0.5;
      await p.evaluate((h) => { Object.defineProperty(document, "hidden", { configurable: true, get: () => h }); Object.defineProperty(document, "visibilityState", { configurable: true, get: () => (h ? "hidden" : "visible") }); document.dispatchEvent(new Event("visibilitychange")); if (h) window.onAppHide?.(); }, hide); did = hide ? "hide" : "show";
    } else if (x < 0.235) { await p.evaluate(() => window.__shift(86400000 * (1 + Math.floor(Math.random() * 3)))); did = "day+"; }
    else if (x < 0.243) { await p.reload(); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }).catch(() => note("after a reload the splash never left")); await p.waitForTimeout(1200); openIds.length = 0; did = "reload"; }
    else if (x < 0.25) { const a = pick(["toggle", "next", "prev", "stop"]); await p.evaluate((a) => window.onPlayerAction?.(a), a); did = "player:" + a; }
    else {
      const els = await p.evaluate(() => [...document.querySelectorAll("button, [role=switch], select, .w, [data-f], [data-open], input[type=range], summary, .bw, [data-k], [data-page], [data-go]")].filter((e) => { const r = e.getBoundingClientRect(); if (!(r.width > 4 && r.height > 4 && r.top >= 0 && r.bottom <= innerHeight && r.left >= 0 && r.right <= innerWidth)) return false; const t = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return t && (t === e || e.contains(t) || t.contains(e)); }).map((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, d: (e.id ? "#" + e.id : "") + (e.className && typeof e.className === "string" ? "." + e.className.split(" ")[0] : "") + ":" + (e.getAttribute("aria-label") || e.textContent || "").trim().replace(/\s+/g, " ").slice(0, 18) }; }));
      if (!els.length) { did = "NOTHING"; await p.keyboard.press("Escape"); }
      else {
        // (the words of the page are many: one tap in four goes to one, the rest to the controls)
        const ctl = els.filter((e) => !/^\.w:|^\.bw/.test(e.d)); const e = ctl.length && rnd() < 0.8 ? pick(ctl) : pick(els);
        if (/تحميل المصحف كاملاً|نزّل|مشاركة|شارك|انسخ|مسح السجل والعلامات|استرجاع نسخة|حفظ نسخة/.test(e.d) && rnd() < 0.9) continue;
        did = e.d;
        if (rnd() < 0.07) { await p.mouse.move(e.x, e.y); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up(); did = "HOLD " + did; } else await p.mouse.click(e.x, e.y);
      }
    }
  } catch (e) { if (!/Target closed|Execution context was destroyed|navigation/.test(String(e.message))) note("step threw: " + String(e.message).split("\n")[0]); }
  if (did) { trail.push(did); if (trail.length > 14) trail.shift(); lastTrail = trail.slice(-8).join(" > "); }
  await p.waitForTimeout(rnd() < 0.08 ? 900 : 130);
  // what must hold after every step
  const bad = await p.evaluate(() => {
    const out = [];
    const vis = [...document.querySelectorAll("#sheet:not([hidden]) #sheet-body, #sheet:not([hidden]) #sheet-title, #toast, #cue, #ask, #live-chip, #wird-bar, #player, #blind, #dock, #top, .exres, #tour-ov")].filter((e) => e.offsetParent || e.id === "toast");
    for (const e of vis) { const t = e.innerText || ""; const m = t.match(/.{0,24}(undefined|NaN|\[object|\bnull\b|Infinity|Invalid Date).{0,24}/); if (m) out.push("shown «" + m[0].replace(/\s+/g, " ") + "» in #" + (e.id || e.className)); }
    if (window.__xss) out.push("script ran from typed text (XSS)");
    if (!document.getElementById("mic") || !document.getElementById("pager")) out.push("the page lost its mic or pager");
    for (const k of Object.keys(localStorage)) { if (!k.startsWith("tasmee.")) continue; const v = localStorage.getItem(k); if (/^[\[{]/.test(v)) try { JSON.parse(v); } catch { if (!window.__junk) out.push("stored " + k + " is not JSON"); } if (/"undefined"|NaN|:null\b.*"day"/.test("") ) out.push(""); }
    const mic = document.getElementById("mic");
    return { out, loading: mic?.classList.contains("loading") ?? false };
  }).catch(() => ({ out: [], loading: false }));
  for (const m of bad.out) note(m);
  stuckLoading = bad.loading ? stuckLoading + 1 : 0;
  if (stuckLoading === 120) note("the mic stayed «loading» for 120 steps");
}
const st = await p.evaluate(() => ({ live: document.getElementById("mic").classList.contains("live"), loading: document.getElementById("mic").classList.contains("loading"), sheet: document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent, ask: !!document.getElementById("ask"), body: document.body.className })).catch(() => ({}));
console.log("seed", SEED, MODE, "steps", STEPS, "errors:", errs.size, "| end:", JSON.stringify(st));
await b.close();
process.exit(errs.size ? 1 : 0);
