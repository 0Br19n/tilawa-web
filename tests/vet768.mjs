// The trial of 12-30 (engine 3.1.0): what the app does with a suspicion the engine's verifier has not spoken of (`soft`), one
// it agreed to, and one the engine takes back after that (`kept`): src/gate.ts, ui/learn.ts, ui/live.ts. In every way of
// reading: the page in view, hidden, «بلا مصحف», in a wird, with «التنقّل».
import { chromium } from "playwright-core";
import fs from "node:fs";
const PORT = process.env.PORT || 8766;
const PARTS = process.env.PART ? process.env.PART.split(",") : null, on = (n) => !PARTS || PARTS.includes(String(n));
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
const wavOf = (secs) => { const n = 16000 * secs, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40); return h; };
const SILENT = ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`];
const b = await chromium.launch({ executablePath: process.env.CH, args: SILENT });
async function open(seed = {}, settings = {}, o = {}) {
  const ctx = await b.newContext({ viewport: o.vp ?? { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.route("**/everyayah.com/**", (r) => r.fulfill({ status: 200, contentType: "audio/wav", body: wavOf(o.secs ?? 2), headers: { "access-control-allow-origin": "*" } }));
  if (o.fonts) await p.route("https://verses.quran.foundation/**", o.fonts);
  await p.addInitScript(([seed, settings, page, o]) => {
    // (a clock that can be moved on: past midnight; and the phone's shell, with what was pressed on the widget)
    const D0 = Date; window.__shift = 0; window.Date = class extends D0 { constructor(...a) { super(...(a.length ? a : [D0.now() + window.__shift])); } static now() { return D0.now() + window.__shift; } };
    const y0 = new D0(D0.now() - 864e5), yest = `${y0.getFullYear()}-${y0.getMonth() + 1}-${y0.getDate()}`;
    if (o.shell) { let done = sessionStorage.getItem("x") ? "" : (o.done ?? "").replaceAll("YEST", yest); window.__rem = []; window.Shell = { keepOn() {}, listening() {}, night: () => true, theme() {}, themeColor() {}, setReminders: (j) => window.__rem.push(JSON.parse(j)), takeDone: () => { const d = done; done = ""; return d; } }; }
    const Wk = window.Worker; window.__w = []; window.__sent = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); const pm = this.postMessage.bind(this); this.postMessage = (m, ...x) => { if (m && (m.t === "restart" || m.t === "start")) window.__sent.push([m.t, m.passage ?? null]); return pm(m, ...x); }; } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings }));
    for (const k of ["v4"]) localStorage.setItem("tasmee." + k, "true"); for (const k of ["tour", "modeV", "askedMadina", "tjKey"]) localStorage.setItem("tasmee." + k, "1");
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v).replaceAll("KEY", key).replaceAll("YEST", yest));
  }, [seed, settings, o.page ?? 3, { shell: !!o.shell, done: o.done }]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await p.waitForTimeout(1300);
  let t = 1000;
  const h = { p, close: () => ctx.close(),
    c: async (sel, w = 400) => { const did = await p.evaluate((s) => { const e = document.querySelector(s); if (!e) return false; e.click(); return true; }, sel); await p.waitForTimeout(w); return did; },
    live: () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }),
    isLive: () => p.evaluate(() => document.getElementById("mic").classList.contains("live")),
    idle: () => p.waitForFunction(() => !document.body.classList.contains("live"), null, { timeout: 20000 }),
    read: async (keys, wait = 350, step = 30, from = keys[0]) => { for (const k of keys) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(from), end: W(k) } }] }); if (step) await p.waitForTimeout(step); } await p.waitForTimeout(wait); },
    ev: (e) => p.evaluate((e) => window.inj(e), e),
    cue: () => p.evaluate(() => (document.getElementById("cue").hidden ? "" : document.getElementById("cue").textContent.replace(/[\u064B-\u0652\u0670]/g, "").replace(/\s+/g, " ").trim())),
    until: async (re, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(await h.cue())) return true; await p.waitForTimeout(100); } return false; },
    sent: () => p.evaluate(() => window.__sent.splice(0)),
    words: (s, a) => p.evaluate(([s, a]) => { const out = []; for (let pg = 1; pg <= 604; pg++) { const k = window.pageKeys(pg).filter((k) => k.startsWith(`${s}:${a}:`)); if (k.length) out.push(...k); else if (out.length) break; } return out; }, [s, a]),
    toast: () => p.evaluate(() => [...document.querySelectorAll("#toast .t")].map((x) => x.textContent).join(" | ")),
    ls: (k) => p.evaluate((k) => localStorage.getItem(k), k), js: async (k) => JSON.parse((await h.ls(k)) ?? "null"),
    title: () => p.evaluate(() => (document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent)) };
  return h;
}
const chk = (h, id, state, cls, k) => h.ev({ type: "checker", v: 1, id, timeMs: 9e4, state, errorClass: cls, location: W(k), expected: "x", confidence: 0.9, occurrence: 1 });
const heldNow = (h) => h.p.evaluate(() => ({ held: document.getElementById("live-chip").classList.contains("held"), txt: document.getElementById("live-txt").textContent, cur: document.querySelector("#pager .w.cur")?.dataset.k ?? "" }));
const shownK = (h, ks) => h.p.evaluate((ks) => ks.filter((k) => document.querySelector(`#pager .w.said[data-k="${k}"]`)), ks);

const K = async (h) => h.p.evaluate(() => window.pageKeys(3));
const S = (h, id, k, x = {}) => h.ev({ type: "checker", v: 1, id, timeMs: 9e4, state: "suspected", errorClass: "omitted_word", location: W(k), expected: "x", confidence: 0.9, occurrence: 1, ...x });
const end = async (h) => { await h.p.waitForTimeout(3000); if (await h.isLive()) await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(500); return ((await h.js("tasmee.sessions")) ?? [])[0]?.mistakes.map((m) => `${m.cls}@${m.s}:${m.a}:${m.w}`) ?? []; };
const said = (h, ks) => h.p.evaluate((ks) => ks.filter((k) => window.__said ? window.__said(k) : document.querySelector(`#pager .w.said[data-k="${k}"]`)), ks);
const key = (() => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; })();
const hifz = { enabled: true, start: 3, dir: 1, perDay: 1, reps: 2, near: 0, far: 0, memorized: [1, 2], cursor: 4, lastRev: {}, method: "page", test: { new: false, near: "off", far: "off", maxNew: 1, maxNear: 0, maxFar: 5, qnNear: 2, qlenNear: 1 }, day: { key, newPages: [3], reps: {}, nearDone: [], farPages: [], farDone: [] } };
const begin = async (m) => {
  const h = await open(m.wird ? { "tasmee.hifz": hifz } : {}, m.set ?? {});
  if (m.wird) { await h.c('[data-open="hifzhub"]', 500); await h.c('[data-f="hifz"]', 500); await h.c("#hz-go", 300); } else await h.p.click("#mic");
  await h.live(); await h.p.waitForTimeout(500); return h;
};
const MODES = [{ n: "عادي" }, { n: "مخفي", set: { veil: true } }, { n: "بلا مصحف", set: { veil: true, blind: true } }, { n: "ورد", wird: true }];
for (const m of MODES) {
  const T = `[${m.n}] `;
  { // not spoken of yet, then no
    const h = await begin(m), k = await K(h);
    await h.read(k.slice(0, 11)); await h.read(k.slice(12, 13), 60); await S(h, "a", k[11], { soft: true }); await h.read(k.slice(13, 16), 300, 30, k[12]);
    const a = await heldNow(h), s1 = await said(h, k.slice(12, 16));
    ok(!a.held && !s1.length, T + "the verifier has not spoken: no stop, and what comes after the word waits: " + JSON.stringify([a.held, s1]));
    await S(h, "a", k[11], { state: "uncertain" }); await h.p.waitForTimeout(900);
    const s2 = await said(h, k.slice(12, 16));
    ok(!(await heldNow(h)).held && s2.length >= 3, T + "it says no: the words show, no stop: " + s2.length);
    await h.read(k.slice(16, 19), 600, 30, k[12]); ok(!(await heldNow(h)).held, T + "…and the reading goes on");
    const mm = await end(h); ok(!mm.length, T + "nothing counted: " + mm.join()); await h.close();
  }
  { // it agrees: the stop; and the engine taking it back later, with the reading further on, does not undo it
    const h = await begin(m), k = await K(h);
    await h.read(k.slice(0, 11)); await h.read(k.slice(12, 14), 60); await S(h, "b", k[11], { soft: true }); await h.p.waitForTimeout(400);
    ok(!(await heldNow(h)).held, T + "two words past it and not spoken of: no stop yet");
    await S(h, "b", k[11]); await h.p.waitForTimeout(300);
    const a = await heldNow(h); ok(a.held && /خطأ · أكمل من/.test(a.txt) && !(await said(h, k.slice(12, 14))).length, T + "the verifier agrees: the follow stops there, nothing after it shown: " + a.txt);
    await h.read(k.slice(14, 16), 250, 30, k[12]);
    await S(h, "b", k[11], { state: "resolved", kept: true }); await h.p.waitForTimeout(300);
    ok((await heldNow(h)).held, T + "the engine takes it back while the reading had only gone on: the stop stays");
    await h.read(k.slice(11, 17), 900);
    ok(!(await heldNow(h)).held, T + "the word read: it goes on");
    const mm = await end(h); ok(mm.join() === `omitted_word@${k[11]}`, T + "one mistake, «كلمة ناقصة»: " + mm.join()); await h.close();
  }
  { // agreed and taken back before the second word: still to come
    const h = await begin(m), k = await K(h);
    await h.read(k.slice(0, 11)); await h.read(k.slice(12, 13), 60); await S(h, "c", k[11], { soft: true }); await S(h, "c", k[11]); await S(h, "c", k[11], { state: "resolved", kept: true }); await h.p.waitForTimeout(200);
    await h.read(k.slice(13, 15), 350, 30, k[12]);
    ok((await heldNow(h)).held, T + "agreed to, taken back at once, and the reading only goes on: it stops all the same");
    await h.close();
  }
  { // the reader goes back for it himself
    const h = await begin(m), k = await K(h);
    await h.read(k.slice(0, 11)); await h.read(k.slice(12, 13), 60); await S(h, "d", k[11], { soft: true }); await S(h, "d", k[11]);
    await h.read(k.slice(9, 13), 200, 30, k[9]); await S(h, "d", k[11], { state: "resolved", kept: true }); await h.read(k.slice(13, 18), 900, 30, k[9]);
    ok(!(await heldNow(h)).held, T + "the reader went back for the word himself: no stop");
    const mm = await end(h); ok(!mm.length, T + "…and nothing counted: " + mm.join()); await h.close();
  }
  { // a wrong word told at once, and put right before the next
    const h = await begin(m), k = await K(h);
    await h.read(k.slice(0, 12)); await S(h, "e", k[10], { errorClass: "wrong_word", soft: true }); await S(h, "e", k[10], { errorClass: "wrong_word" }); await S(h, "e", k[10], { errorClass: "wrong_word", state: "confirmed" }); await h.p.waitForTimeout(200);
    await S(h, "f", k[7], { errorClass: "wrong_word", state: "confirmed" }); await h.p.waitForTimeout(100); await S(h, "f", k[7], { errorClass: "wrong_word", state: "resolved", kept: true }); await h.p.waitForTimeout(200);
    await h.read(k.slice(12, 16), 500, 30, k[0]); ok(!(await heldNow(h)).held, T + "a wrong word: told, no stop");
    const mm = await end(h); ok(mm.join() === `wrong_word@${k[10]}`, T + "the one that stayed is counted, the one put right is not: " + mm.join()); await h.close();
  }
}
{ // التنقّل: nothing stops, so it is told there and then, and once
  const h = await begin({ set: { jump: "follow" } }), k = await K(h);
  await h.read(k.slice(0, 11)); await h.read(k.slice(12, 13), 60); await S(h, "g", k[11], { soft: true }); await S(h, "g", k[11]); await h.p.waitForTimeout(300);
  const t = await h.toast(); ok(!(await heldNow(h)).held && /كلمة ناقصة/.test(t), "[تنقّل] a word left out: told at once, no stop: " + t);
  await h.read(k.slice(13, 18), 2600, 30, k[12]); await S(h, "g", k[11], { state: "confirmed" }); await h.p.waitForTimeout(300);
  ok(!/كلمة ناقصة/.test(await h.toast()), "[تنقّل] the engine confirming it later: not told again");
  const mm = await end(h); ok(mm.join() === `omitted_word@${k[11]}`, "[تنقّل] counted once: " + mm.join()); await h.close();
}
{ // الأخطاء off
  const h = await begin({ set: { plain: true } }), k = await K(h);
  await h.read(k.slice(0, 11)); await h.read(k.slice(12, 13), 60); await S(h, "h", k[11], { soft: true }); await S(h, "h", k[11]); await h.read(k.slice(13, 17), 500, 30, k[12]);
  ok(!(await heldNow(h)).held && (await said(h, k.slice(12, 17))).length === 5, "[بلا أخطاء] no stop, the words show"); await h.close();
}
await b.close();
console.log(errs.length ? "page errors: " + errs.slice(0, 3).join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
