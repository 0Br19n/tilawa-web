// The app's own ear (7.69: src/ear.ts, src/trail.ts, ui/live.ts `onGap`…): words or ayahs left out are told by it a second
// or so after the reader goes on, and the follow stops there, seconds before the engine sees it; the engine's late word on it
// adds nothing; the return is heard by it too. In every way of reading.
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
const G = (h, from, to, t = 5e5) => h.ev({ type: "gap", from: W(from), to: W(to), timeMs: t, margin: 9, sounds: 6 });
const B = (h, to, at, t = 52e4) => h.ev({ type: "back", to: W(to), at: W(at), timeMs: t });
const E = async (h, ks, well = true, step = 30) => { for (const k of ks) { await h.ev({ type: "ear", at: W(k), well, timeMs: 5e5 }); if (step) await h.p.waitForTimeout(step); } };
const cnt = (h) => h.p.evaluate(() => document.getElementById("live-count").textContent);
const begin = async (m) => {
  const h = await open(m.wird ? { "tasmee.hifz": hifz } : {}, m.set ?? {});
  if (m.wird) { await h.c('[data-open="hifzhub"]', 500); await h.c('[data-f="hifz"]', 500); await h.c("#hz-go", 300); } else await h.p.click("#mic");
  await h.live(); await h.p.waitForTimeout(500); return h;
};

const MODES = [{ n: "عادي" }, { n: "مخفي", set: { veil: true } }, { n: "بلا مصحف", set: { veil: true, blind: true } }, { n: "ورد", wird: true }];
for (const m of MODES) {
  const T = `[${m.n}] `;
  { // two ayahs left out (2:7, 2:8 of page 3; the reading goes on with 2:9)
    const h = await begin(m), k = await K(h), at = (a, w) => k.indexOf(`2:${a}:${w}`), i = at(7, 1) - 1, j = at(9, 1);
    await h.read(k.slice(0, i + 1)); await E(h, k.slice(i - 3, i + 1));
    await G(h, k[i], k[j]); await h.p.waitForTimeout(250);
    const a = await heldNow(h); ok(a.held && /خطأ · أكمل من/.test(a.txt), T + "two ayahs left out: it stops as the ear tells it: " + a.txt);
    ok((await cnt(h)) === "١ خطأ", T + "one mistake: " + await cnt(h));
    // the engine, still where it was, reports the words it waits for: no return
    await h.ev({ type: "position", state: "locked", timeMs: 5001e2, observed: [{ word: W(k[i + 1]), span: { start: W(k[0]), end: W(k[i + 1]) } }] }); await h.p.waitForTimeout(150);
    await h.ev({ type: "position", state: "locked", timeMs: 5004e2, observed: [{ word: W(k[i + 2]), span: { start: W(k[0]), end: W(k[i + 2]) } }] }); await h.p.waitForTimeout(150);
    ok((await heldNow(h)).held && !(await said(h, k.slice(i + 1, i + 3))).length, T + "the engine goes on saying it is here: still stopped, nothing shown");
    // it sees the reading where it went on: no return either
    for (let q = 0; q < 6; q++) { await h.ev({ type: "position", state: "locked", timeMs: 501e3 + q * 400, observed: [{ word: W(k[j + 1 + q]), span: { start: W(k[j]), end: W(k[j + 1 + q]) } }] }); await h.p.waitForTimeout(60); }
    ok((await heldNow(h)).held && !(await said(h, k.slice(i + 1, j + 7))).length, T + "it finds the reading further on, six words of it: still stopped");
    // and says what it makes of it, on this word or that: the same mistake
    await S(h, "a", k[i + 2], { errorClass: "wrong_word", state: "confirmed", timeMs: 5005e2 }); await S(h, "b", k[i + 1], { errorClass: "skipped_passage" }); await S(h, "b", k[i + 1], { errorClass: "skipped_passage", state: "confirmed" }); await S(h, "c", k[j], { errorClass: "omitted_word", state: "confirmed" }); await h.p.waitForTimeout(200);
    ok((await cnt(h)) === "١ خطأ", T + "what the engine says of it later adds nothing: " + await cnt(h));
    // the reader goes back, and the ear hears him there while the engine is still elsewhere
    await E(h, [k[i + 1], k[i + 2]]); await B(h, k[i + 1], k[i + 2]); await h.p.waitForTimeout(250);
    ok(!(await heldNow(h)).held, T + "the reader is back at it: it goes on at once: " + (await heldNow(h)).txt);
    await E(h, k.slice(i + 3, i + 7)); await h.p.waitForTimeout(3200);
    const s = await said(h, k.slice(i + 1, i + 7)); ok(s.length >= 5, T + "…and his words are followed by the ear until the engine is back: " + s.length + "/6");
    // the engine's place, still far on, two words of it: not a new stop
    await E(h, [k[i + 7]]); for (const q of [8, 9, 10]) { await h.ev({ type: "position", state: "locked", timeMs: 53e4 + q * 400, observed: [{ word: W(k[j + q]), span: { start: W(k[j]), end: W(k[j + q]) } }] }); await h.p.waitForTimeout(60); }
    ok(!(await heldNow(h)).held, T + "the engine still says it is further on: no second stop");
    await h.p.waitForTimeout(2700); await h.read(k.slice(i + 8, i + 14), 900, 60, k[i + 4]); ok(!(await heldNow(h)).held, T + "the engine back with the reading: goes on");
    const mm = await end(h); ok(mm.join() === `skipped_passage@${k[i + 1]}`, T + "one mistake saved: " + mm.join()); await h.close();
  }
  { // one word left out, and he only reads on
    const h = await begin(m), k = await K(h);
    await h.read(k.slice(0, 11)); await E(h, k.slice(8, 11)); await G(h, k[10], k[12]); await h.p.waitForTimeout(250);
    ok((await heldNow(h)).held, T + "a word left out: it stops");
    await h.read(k.slice(12, 14), 200, 60, k[0]); ok((await heldNow(h)).held, T + "…he reads on two words: still");
    await h.read(k.slice(14, 19), 900, 60, k[0]); ok(!(await heldNow(h)).held, T + "…and reads on all the same: it goes along");
    const mm = await end(h); ok(mm.join() === `omitted_word@${k[11]}`, T + "counted as a word left out: " + mm.join()); await h.close();
  }
  { // the engine takes a passage for left out, and the ear heard it read
    const h = await begin(m), k = await K(h);
    await h.read(k.slice(0, 10)); await E(h, k.slice(5, 22)); await h.read(k.slice(20, 23), 60, 30, k[0]); await S(h, "x", k[10], { errorClass: "skipped_passage" }); await h.read(k.slice(23, 25), 300, 30, k[0]);
    ok(!(await heldNow(h)).held, T + "ten words the engine did not report, and says were left out; the ear heard them: no stop: " + (await heldNow(h)).txt);
    await h.close();
  }
}
{ // a spell in which the engine made nothing out, and then says the ayah was left out
  const h = await begin({}), k = await K(h), i = 11;
  await h.read(k.slice(0, 12)); await h.ev({ type: "unheard", from: W(k[11]), to: W(k[16]), timeMs: 5e5 }); await h.read(k.slice(16, 18), 60, 30, k[0]); await S(h, "u", k[12], { errorClass: "skipped_passage" }); await S(h, "u", k[12], { errorClass: "skipped_passage", state: "confirmed" }); await h.read(k.slice(18, 24), 300, 30, k[0]);
  ok(!(await cnt(h)), "a stretch the engine heard nothing of: not said to be left out: " + await cnt(h)); await h.close();
}
{ // «ليس خطأً» while stopped, and nothing in the first two words, nor while التلقين or a page begun over
  const h = await begin({}), k = await K(h);
  await h.read(k.slice(0, 2)); await G(h, k[1], k[9]); await h.p.waitForTimeout(200); ok(!(await heldNow(h)).held, "the first words of a take: no stop");
  await h.read(k.slice(2, 12)); await G(h, k[11], k[13]); await h.p.waitForTimeout(200); ok((await heldNow(h)).held, "then it stops");
  const bx = await h.p.locator(`#pager .w[data-k="${k[12]}"]`).first().boundingBox(); await h.p.mouse.move(bx.x + bx.width / 2, bx.y + bx.height / 2); await h.p.mouse.down(); await h.p.waitForTimeout(800); await h.p.mouse.up(); await h.p.waitForTimeout(400);
  ok(!(await heldNow(h)).held && !(await cnt(h)), "held: «ليس خطأً»: the stop goes and nothing is counted: " + await cnt(h));
  await h.read(k.slice(13, 20), 300, 30, k[13]); await G(h, k[11], k[13]); await h.p.waitForTimeout(200); ok(!(await heldNow(h)).held, "…and that word does not stop it again"); await h.close();
}
{ // the wird's page read a second time: what was stopped at the first time is watched anew
  const h = await begin({ wird: true }), k = await K(h);
  await h.read(k.slice(0, 11)); await G(h, k[10], k[12]); await h.p.waitForTimeout(200); const a = (await heldNow(h)).held; await B(h, k[11], k[12]); await h.p.waitForTimeout(200);
  await h.read(k.slice(12), 2200, 12, k[11]); await h.p.waitForTimeout(6200);
  await h.read(k.slice(0, 11), 200, 30, k[0]); await h.read(k.slice(12, 14), 60, 30, k[0]); await S(h, "w", k[11], { timeMs: 9e5 }); await h.p.waitForTimeout(300);
  ok(a && (await heldNow(h)).held, "[ورد] the page's second time: the engine's word on that same place counts again: " + (await heldNow(h)).txt); await h.close();
}
{ // التنقّل
  const h = await begin({ set: { jump: "follow" } }), k = await K(h);
  await h.read(k.slice(0, 11)); await G(h, k[10], k[12]); await h.p.waitForTimeout(250);
  ok(!(await heldNow(h)).held && /كلمة ناقصة/.test(await h.toast()), "[تنقّل] a word left out: told, no stop");
  await h.read(k.slice(12, 16)); await G(h, k[15], k[40]); await h.p.waitForTimeout(250); ok(!(await heldNow(h)).held, "[تنقّل] a longer stretch: nothing");
  const mm = await end(h); ok(mm.join() === `omitted_word@${k[11]}`, "[تنقّل] " + mm.join()); await h.close();
}
{ // الأخطاء off
  const h = await begin({ set: { plain: true } }), k = await K(h);
  await h.read(k.slice(0, 11)); await G(h, k[10], k[30]); await h.p.waitForTimeout(250); ok(!(await heldNow(h)).held && !(await cnt(h)), "[بلا أخطاء] nothing"); await h.close();
}
{ // a quiz
  const h = await open({ "tasmee.hifz": { enabled: true, start: 540, dir: 1, perDay: 1, reps: 1, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", test: { new: false, near: "quiz", far: "off", maxNew: 1, maxNear: -1, maxFar: 5, qnNear: 3, qlenNear: 1 }, day: { key, newPages: [540], reps: {}, nearDone: [531, 532, 533], farPages: [], farDone: [] } } });
  await h.c('[data-open="hifzhub"]', 500); await h.c('[data-f="hifz"]', 500); await h.c('[data-quiz="near"]', 300); await h.live(); await h.p.waitForTimeout(600);
  const q = await h.p.evaluate(() => window.quizNow().keys);
  await h.read(q.slice(0, 4)); await G(h, q[3], q[6]); await h.p.waitForTimeout(300);
  ok(!(await heldNow(h)).held && /الأخطاء ٢/.test(await h.cue()), "[اختبار] two words left out: each a mistake, no stop: " + (await h.cue()).slice(-60));
  await h.read(q.slice(6, 9), 300, 30, q[0]); ok(/الأخطاء ٢/.test(await h.cue()), "[اختبار] and not counted again as the engine passes them");
  await G(h, q[8], q[16]); await h.p.waitForTimeout(300); ok((await heldNow(h)).held && /حيث وقفت/.test((await heldNow(h)).txt) && /الأخطاء ٣/.test(await h.cue()), "[اختبار] seven words: it stops, one mistake, the place not named: " + (await heldNow(h)).txt);
  await B(h, q[9], q[10]); await h.p.waitForTimeout(300); ok(!(await heldNow(h)).held, "[اختبار] back at it: goes on"); await h.close();
}
await b.close();
console.log(errs.length ? "page errors: " + errs.slice(0, 3).join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
