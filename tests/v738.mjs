// 7.38 (the owner, 12-22: «نعم اريد جولة»): the second round of the full review, and tests for the 7.37 fixes that had none.
//  1. the plan's settings saved while a reading went on under the sheet: the reading is kept
//  2. ورد التثبيت stopped, then begun anew over other pages: the old day's pages do not come back
//  3. a backup file whose added wirds have made-up ids: nothing of it is written into the page
//  4. تلقين: over two surahs the engine is not tied to the first one; «أعده» begins it again at the stretch's start
//  5. «بلا مصحف»: the «⋯» of a stop goes when the engine takes the skip back
//  6. «+ دورة» of the review undone: the plan, the wird's log and its days are as they were
//  7. a take's recording: silent once the sheet is closed, and deleted with its take (not when «تراجع» brings it back)
//  8. the numerals and a backup are not changed over a running take
//  9. a page's font let go and loaded again: the page has the size a fresh start gives it
// 10. a page shown in the plain font for want of internet gets its own once it can be had
// 11. counted nouns: «٧ آيات», «١٠٥ صفحات», «آيتان»
// 12. ربط: a part not heard whole («أعده») is counted when it is read again (it never was)
// 13. half a page a day: the first reading of the half not heard whole says so, and the next one is counted
// 14. two ورد تثبيت: the card of the other pressed during the take, the page is counted for the one being read; and
//     the quiz of one left in its middle is not offered as the other's
// 16. a sheet being drawn down and the finger taken by the phone (touchcancel): back in its place
// 17. a quiz's result left when the phone closed the app: it is there, not the quiz again; approved after midnight it is
//     counted for the day it was taken on; and a false mistake in it is taken out of the take that recorded it
// 18. «أتممت» pressed on the widget, and the app next opened on another day: counted for the day it was pressed on
// 19. one «تراجع» at a time
// 20. a question whose words come in two places, after the same words (26:140 and 26:159): told apart
// 21. a take running when the phone stopped the app: what was read of it is in the log
// 23. a wird's take that goes on past midnight: the page is counted for the day it was begun on, then the new day
// 22. «راجعتها، ابدأ»: what was counted while the question was open is kept
// 15. «المحفوظ»: a page weak from its last recital stays so after being read from the mushaf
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
const mem = Array.from({ length: 20 }, (_, i) => 562 + i);
const plan = { enabled: true, start: 582, dir: 1, perDay: 1, reps: 2, near: 2, far: 2, memorized: mem, cursor: 583, lastRev: {}, method: "page", day: { key: "KEY", newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } };
// ---------- 1. the settings saved over the plan as it is now ----------
if (on(1)) {
  const h = await open({ "tasmee.hifz": plan });
  await h.c('[data-open="hifzhub"]'); await h.c('#sheet [data-f="hifz"], #sheet [data-go="hifz"]');
  if ((await h.title()) !== "ورد الحفظ") await h.p.evaluate(() => [...document.querySelectorAll("#sheet button")].find((x) => /ورد الحفظ/.test(x.textContent))?.click());
  await h.p.waitForTimeout(400);
  await h.c("#hz-edit, #hz-set, [data-hzset]");
  const t1 = await h.title(); ok(t1 === "إعدادات الخطة", "the plan's settings are open: " + t1);
  // (what a take under the sheet writes: a page of الجوار and one reading of the new page)
  await h.p.evaluate(() => { const p = JSON.parse(localStorage.getItem("tasmee.hifz")); p.day.nearDone = [581]; p.day.rrep = { 581: 1 }; p.day.reps = { 582: 1 }; p.lastRev[581] = "2026-12-22"; localStorage.setItem("tasmee.hifz", JSON.stringify(p)); });
  await h.c("#hz-save", 900);
  const d = await h.js("tasmee.hifz");
  ok(d.day.nearDone.includes(581) && d.day.reps[582] === 1, "what was read under the sheet is still counted after «حفظ التعديل»: " + JSON.stringify({ near: d.day.nearDone, reps: d.day.reps }));
  await h.close();
}
// ---------- 2. ورد التثبيت begun anew ----------
if (on(2)) {
  const h = await open({ "tasmee.hifz": { ...plan, enabled: false, day: null }, "tasmee.thabit": { enabled: false, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 2, rounds: 1, day: { key: "KEY", pages: [7, 8], reps: { 7: 1 } } } });
  await h.c('[data-open="hifzhub"]'); await h.c('#sheet [data-f="addwird"]', 500);
  await h.p.evaluate(() => [...document.querySelectorAll("#sheet button, #ask button")].find((x) => /التثبيت/.test(x.textContent))?.click()); await h.p.waitForTimeout(500);
  const t = await h.title();
  await h.c('#th-src [data-v="range"]', 150); await h.p.fill("#th-a", "50"); await h.p.fill("#th-b", "60"); await h.p.waitForTimeout(150);
  await h.c("#th-save", 800);
  const d = await h.js("tasmee.thabit");
  ok(d.enabled && d.day?.pages?.length >= 1 && d.from === 50 && d.day.pages.every((x) => x >= d.from && x <= d.to), `begun anew («${t}»): today's pages are of the pages chosen now: ` + JSON.stringify({ from: d.from, to: d.to, day: d.day }));
  await h.close();
}
// ---------- 3. made-up ids of the added wirds ----------
if (on(3)) {
  const h = await open();
  const X = '"><img src=x onerror="window.__xss=1"><b a="';
  const tb = { enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 0, rounds: 0, day: null, name: "س" };
  const kh = { enabled: true, pos: 1, days: 30, start: "2026-12-01", rounds: 0, day: null, name: "ك" };
  const data = { thabit: tb, thabits: { [X]: tb, 2: tb }, khatm: kh, khatms: { [X]: kh, 2: kh }, hifz: { enabled: false, memorized: [5, 6, 7] } };
  await h.p.evaluate((t) => { void window.onBackupFile(t); }, JSON.stringify({ app: "tasmee", v: 1, at: new Date().toISOString(), data })); await h.p.waitForTimeout(500);
  await h.c("#ask [data-a=yes], #ask .btn.primary", 2500); await h.p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await h.p.waitForTimeout(1300);
  await h.c('[data-open="hifzhub"]', 700);
  const s = await h.p.evaluate(() => ({ xss: !!window.__xss, img: document.querySelectorAll("#sheet img").length, go: [...document.querySelectorAll("#sheet [data-go], #sheet [data-f]")].map((x) => x.dataset.go ?? x.dataset.f).filter((x) => /thabit|khatm/.test(x)) }));
  ok(!s.xss && !s.img, "a wird whose id is a piece of a page: nothing of it is written into the page");
  ok(s.go.some((x) => /2/.test(x)) && !s.go.some((x) => /</.test(x)), "the wirds with real ids are there: " + s.go.join(" "));
  await h.close();
}
// ---------- 4. التلقين: two surahs, and «أعده» ----------
if (on(4)) {
  const h = await open({ "tasmee.talqin": { each: 1, whole: 1 } }, {}, { page: 604, secs: 1 });
  await h.c('#dock [data-open="listen"]', 600);
  // from the last ayah of الفلق to the first of الناس
  await h.p.selectOption("#ls-fs", "113"); await h.p.waitForTimeout(80); await h.p.selectOption("#ls-fa", "5"); await h.p.waitForTimeout(80);
  await h.p.selectOption("#ls-ts", "114"); await h.p.waitForTimeout(80); await h.p.selectOption("#ls-ta", "1"); await h.p.waitForTimeout(80);
  await h.c("#ls-tq", 500);
  const what = await h.p.textContent("#tq-what");
  await h.c("#tq-go"); await h.live();
  const f5 = await h.words(113, 5), n1 = await h.words(114, 1);
  ok(await h.until(/أعد بعد القارئ.*الفلق ٥/), "the first ayah, read by the reciter (" + what.trim() + "): " + (await h.cue()));
  await h.sent(); await h.p.waitForTimeout(1300); await h.read(f5);
  ok(await h.until(/أعد بعد القارئ.*الناس ١/), "then the first of the next surah: " + (await h.cue()));
  let r = (await h.sent()).filter((x) => x[0] === "restart");
  ok(r.length === 1 && r[0][1]?.surah === 114 && r[0][1].fromAyah === 1, "one ayah: the engine begins again in its own surah: " + JSON.stringify(r));
  await h.p.waitForTimeout(1300); await h.read(n1);
  ok(await h.until(/أعد بعد القارئ.*المقطع كاملا/, 15000), "then the passage as a whole, over two surahs: " + (await h.cue()));
  r = (await h.sent()).filter((x) => x[0] === "restart");
  ok(r.length === 1 && r[0][1] === null, "the passage goes on into the next surah: the engine is not tied to the first: " + JSON.stringify(r));
  // read in part only (its second ayah): «لم أسمعه كاملاً، أعده»
  await h.p.waitForTimeout(1300); await h.read(n1, 200);
  ok(/لم أسمعه كاملاً/.test(await h.toast()), "only its second ayah read: «لم أسمعه كاملاً، أعده»: " + (await h.toast()));
  await h.p.waitForTimeout(1700);
  r = (await h.sent()).filter((x) => x[0] === "restart");
  ok(r.length === 1 && r[0][1] === null && /أعد بعد القارئ/.test(await h.cue()), "…and the engine begins again for it: " + JSON.stringify(r));
  await h.p.waitForTimeout(1500); await h.read([...f5, ...n1]);
  await h.idle(); await h.p.waitForTimeout(300);
  ok(/أتممت التلقين/.test(await h.toast()), "read to its end: «أتممت التلقين»");
  await h.close();
}
// ---------- 5. «⋯» goes with the skip taken back ----------
if (on(5)) {
  const h = await open({}, { blind: true, veil: true }, { page: 3 });
  await h.p.click("#mic"); await h.live(); await h.p.waitForTimeout(300);
  const k = await h.p.evaluate(() => window.pageKeys(3));
  // a few words at the start, then further on before the place is settled: the follow goes along, and the engine, a
  // while after, says the words between were left out: it is stopped for that
  await h.read(k.slice(0, 4)); await h.read(k.slice(20, 32));
  const shown = () => h.p.evaluate(() => ({ dots: document.querySelectorAll(".bw.stop").length, held: document.getElementById("live-chip").classList.contains("held") }));
  const loc = W(k[4]), ev = (state) => h.ev({ type: "checker", v: 1, id: "x#1", timeMs: 9e4, state, errorClass: "skipped_passage", location: loc, expected: "x", confidence: 0.95, occurrence: 1 });
  const first = await shown();
  await ev("confirmed"); await h.p.waitForTimeout(400);
  const a = await shown();
  await ev("resolved"); await h.p.waitForTimeout(400);
  const z = await shown();
  ok(!first.held && a.held, "the engine says a passage was left out: the reading is stopped: " + JSON.stringify([first, a]));
  ok(!z.held && !z.dots, "it takes that back: the stop is over, with no «⋯» left: " + JSON.stringify(z));
  await h.p.click("#mic"); await h.idle(); await h.close();
}
// ---------- 6. «+ دورة» undone ----------
if (on(6)) {
  const h = await open({ "tasmee.hifz": { ...plan, nearReps: 2, revReps: 2 }, "tasmee.wlog": [{ t: Date.now() - 3600000, d: "2026-12-21", x: "قراءة الجوار · صفحة ٥٨١", ok: true }] });
  await h.c('[data-open="hifzhub"]'); await h.p.evaluate(() => [...document.querySelectorAll("#sheet button")].find((x) => /ورد الحفظ/.test(x.textContent))?.click()); await h.p.waitForTimeout(500);
  const all = async () => [await h.js("tasmee.hifz"), await h.js("tasmee.wlog"), await h.js("tasmee.wdays")];
  const before = await all();
  const did = await h.c('[data-round="1:near"]');
  const mid = await all();
  ok(did && JSON.stringify(mid[0].day) !== JSON.stringify(before[0].day), "one reading of the whole of الجوار is counted: " + JSON.stringify(mid[0].day.rrep));
  ok((mid[1] ?? []).length > before[1].length, "…and written in the wird's log: " + (mid[1] ?? []).length + " lines");
  await h.c(".toast .undo, .undo-t .undo, .undo", 500);
  const after = await all();
  ok(JSON.stringify(after[0].day.rrep ?? {}) === JSON.stringify(before[0].day.rrep ?? {}) && JSON.stringify(after[0].lastRev) === JSON.stringify(before[0].lastRev), "«تراجع»: the plan is as it was: " + JSON.stringify(after[0].day.rrep ?? {}));
  ok(JSON.stringify(after[1]) === JSON.stringify(before[1]), "…and the wird's log too: " + after[1].length + " line");
  await h.close();
}
// ---------- 7. a take's recording ----------
const putRec = (p, start, secs) => p.evaluate(async ([start, b64]) => {
  const blob = new Blob([Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))], { type: "audio/wav" });
  await new Promise((res, rej) => { const r = indexedDB.open("tasmee-rec", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes"); r.onerror = rej; r.onsuccess = () => { const q = r.result.transaction("takes", "readwrite").objectStore("takes").put(blob, start); q.onsuccess = () => { r.result.close(); res(); }; q.onerror = rej; }; });
}, [start, wavOf(secs).toString("base64")]);
const recs = (p) => p.evaluate(() => new Promise((res) => { const r = indexedDB.open("tasmee-rec", 1); r.onupgradeneeded = () => r.result.createObjectStore("takes"); r.onsuccess = () => { const q = r.result.transaction("takes").objectStore("takes").getAllKeys(); q.onsuccess = () => { r.result.close(); res(q.result); }; }; }));
if (on(7)) {
  const T = Date.now() - 3600000, ses = (i) => ({ id: "s" + i, start: T + i * 60000, ms: 50000, mode: "free", kind: "tasmee", ayahs: [8 + i], mistakes: [] });
  const h = await open({ "tasmee.sessions": [ses(0), ses(1), ses(2)] });
  for (const i of [0, 1, 2]) await putRec(h.p, T + i * 60000, 20);
  const log = async () => { await h.c('[data-open="hifzhub"]'); await h.c('#sheet [data-f="history"]', 500); };
  await log(); await h.c('[data-hs="s2"]', 700);
  await h.p.evaluate(() => { window.__a = document.querySelector("#sheet-body audio"); return window.__a?.play(); }); await h.p.waitForTimeout(500);
  const playing = await h.p.evaluate(() => !!window.__a && !window.__a.paused);
  await h.c("#sheet-x", 500);
  ok(playing && await h.p.evaluate(() => window.__a.paused), "a recording being heard: the sheet closed, it stops");
  await log(); await h.c('[data-hs="s2"]', 500); await h.c('[data-del="s2"]', 200); await h.c('[data-del="s2"]', 500);
  await h.c(".undo", 500); // («تراجع»)
  await h.c('[data-hs="s1"]', 500); await h.c('[data-del="s1"]', 200); await h.c('[data-del="s1"]', 500);
  await h.p.waitForTimeout(10500);
  const left = (await recs(h.p)).map((x) => Math.round((x - T) / 60000)).sort();
  ok(left.join() === "0,2" && (await h.js("tasmee.sessions")).length === 2, "a take deleted: its recording goes with it; the one brought back by «تراجع» keeps its own: " + left.join());
  await h.c("#sheet-x"); await h.c('[data-open="settings"]', 600); await h.c("#wipe", 400);
  ok(/وتسجيلاته/.test(await h.p.evaluate(() => document.getElementById("ask")?.textContent ?? "")), "«مسح السجل»: it says the recordings go too");
  await h.c("#ask [data-a=yes], #ask .btn.primary, #ask .btn.danger", 800);
  ok((await recs(h.p)).length === 0 && !(await h.js("tasmee.sessions"))?.length, "…and they do: " + (await recs(h.p)).length);
  await h.close();
}
// ---------- 8. nothing opens the app anew over a take ----------
if (on(8)) {
  const h = await open();
  await h.p.click("#mic"); await h.live(); await h.read((await h.p.evaluate(() => window.pageKeys(3))).slice(0, 20));
  await h.p.evaluate(() => { window.__same = 1; });
  await h.c('[data-open="settings"]', 600); await h.c('[data-seg="digits"] [data-v="en"]', 900);
  ok(await h.p.evaluate(() => window.__same === 1) && (await h.isLive()) && /أوقف التلاوة أولاً/.test(await h.toast()), "the numerals changed mid-take: said to stop the take first, and the take goes on");
  await h.p.evaluate((t) => { void window.onBackupFile(t); }, JSON.stringify({ app: "tasmee", v: 1, at: new Date().toISOString(), data: { bookmarks: [5] } })); await h.p.waitForTimeout(400);
  await h.c("#ask [data-a=yes], #ask .btn.primary", 1500);
  ok(await h.p.evaluate(() => window.__same === 1) && (await h.isLive()) && !(await h.js("tasmee.bookmarks"))?.length, "a backup brought back mid-take: the same");
  await h.c("#sheet-x"); await h.p.waitForTimeout(2500); await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(500);
  ok((await h.js("tasmee.sessions"))?.length === 1, "the take is in the log");
  await h.c('[data-open="settings"]', 600); await h.c('[data-seg="digits"] [data-v="en"]', 200); await h.p.waitForFunction(() => !window.__same, null, { timeout: 15000 }).catch(() => {});
  ok(await h.p.evaluate(() => !window.__same), "…and after it the numerals change as before");
  await h.close();
}
// ---------- 9. a font let go and loaded again ----------
const FD = "/tmp/qpcfonts/", ff = (n) => `${FD}https_verses.quran.foundation_fonts_quran_hafs_v2_woff2_p${n}.woff2`;
const have = fs.existsSync(ff(3)) ? fs.readdirSync(FD).filter((x) => /v2_woff2_p\d+\.woff2$/.test(x)).map((x) => +x.match(/p(\d+)\.woff2$/)[1]) : [];
const serve = (state = {}) => async (r) => { if (state.off) return r.abort(); const n = +r.request().url().match(/p(\d+)\.woff2/)[1]; if (state.slow) await new Promise((z) => setTimeout(z, state.slow)); await r.fulfill({ body: fs.readFileSync(have.includes(n) ? ff(n) : ff(have[n % have.length])), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); };
const pageAt = (p, n) => p.evaluate((n) => { const s = document.querySelector(`#pager .slide[data-p="${n}"]`), t = s?.querySelector(".txt"); return t ? { size: parseFloat(getComputedStyle(t).fontSize).toFixed(2), gl: !!s.querySelector(".page.gl"), ready: !!s.querySelector(".page.ready") } : null; }, n);
if (on(9)) {
  if (!have.length) console.log("skip: no page fonts here");
  else {
    const small = { width: 340, height: 640 };
    const f = await open({}, {}, { vp: small, fonts: serve() }); await f.p.waitForTimeout(1500);
    const fresh = await pageAt(f.p, 3); await f.close();
    const st = {}, h = await open({}, {}, { fonts: serve(st) }); await h.p.waitForTimeout(1200);
    const go = async (n) => { await h.p.evaluate((n) => { const el = document.getElementById("pager"), s = document.querySelector(`#pager .slide[data-p="${n}"]`); el.scrollTo({ left: s.offsetLeft - (el.clientWidth - s.offsetWidth) / 2 }); }, n); await h.p.waitForTimeout(260); };
    for (let n = 6; n <= 70; n += 3) await go(n);
    await h.p.setViewportSize(small); await h.p.waitForTimeout(900);
    st.slow = 500; // (its own font a moment late, as from a phone's disk)
    await go(3); await h.p.waitForTimeout(2500);
    const back = await pageAt(h.p, 3);
    ok(fresh?.gl && back?.gl && back.ready && Math.abs(fresh.size - back.size) < .35, "page 3 returned to after sixty others, in a room of another size: the same size as a fresh start gives it: " + JSON.stringify([fresh, back]));
    await h.close();
  }
}
// ---------- 10. the plain font only while the page's own cannot be had ----------
if (on(10)) {
  if (!have.length) console.log("skip: no page fonts here");
  else {
    const st = { off: true }, h = await open({}, {}, { fonts: serve(st) }); await h.p.waitForTimeout(800);
    const a = await pageAt(h.p, 3);
    st.off = false;
    await h.p.evaluate(() => { Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await h.p.waitForTimeout(1500);
    const z = await pageAt(h.p, 3);
    ok(a && !a.gl && z?.gl && z.ready, "no internet: the plain font; the app returned to with internet: the page's own: " + JSON.stringify([a, z]));
    await h.close();
  }
}
// ---------- 11. counted nouns ----------
if (on(11)) {
  const h = await open({ "tasmee.hifz": { enabled: false, memorized: Array.from({ length: 105 }, (_, i) => i + 1) } }, {}, { page: 604 });
  const bands = await h.p.evaluate(() => [...document.querySelectorAll('#pager .slide[data-p="604"] .sb-side')].map((x) => x.textContent));
  ok(bands.some((x) => /٤ آيات/.test(x)) && !bands.some((x) => /^[٣-٩] آية/.test(x)), "the surahs' headings: " + bands.join("، "));
  await h.c("#where", 500);
  const idx = await h.p.evaluate(() => [...document.querySelectorAll("#sheet-body small")].map((x) => x.textContent).filter((x) => /آي/.test(x)));
  ok(/٧ آيات/.test(idx[0]) && /٢٨٦ آية/.test(idx[1]) && idx.some((x) => /١١٠ آيات/.test(x)) && idx.some((x) => /١١١ آية/.test(x)), "the index: " + idx.slice(0, 2).join("، "));
  await h.close();
}
const hub = async (h, re) => { await h.c('[data-open="hifzhub"]'); if (re) { await h.p.evaluate((r) => [...document.querySelectorAll("#sheet button")].find((x) => new RegExp(r).test(x.textContent))?.click(), re); await h.p.waitForTimeout(450); } };
const start = async (h, g) => { await h.c('[data-open="hifzhub"]'); await h.c(`#sheet [data-go="${g}"]`); await h.live(); await h.p.waitForTimeout(500); };
// ---------- 12. ربط: «أعده» ----------
if (on(12)) {
  const h = await open({ "tasmee.hifz": { ...plan, near: 0, far: 0, method: "link", partReps: 2, joinReps: 0, reps: 1, day: { key: "KEY", newPages: [582], reps: {}, nearDone: [], farPages: [], farDone: [] } } });
  await start(h, "hifz");
  const part = await h.p.evaluate(() => [...new Set([...document.querySelectorAll('#pager .slide[data-p="582"] .w.in-part')].map((x) => x.dataset.k))]);
  ok(part.length > 6, "the first part to learn is coloured: " + part.length + " words");
  const at = async () => JSON.stringify((await h.js("tasmee.hifz")).day.drill?.[582] ?? { s: 0, n: 0 });
  const n = part.length, tail = part.slice(Math.ceil(n * .6));
  await h.ev({ type: "position", state: "locked", timeMs: 1e3, observed: [{ word: W(tail[0]), span: { start: W(tail[0]), end: W(tail[0]) } }] });
  await h.p.evaluate(() => 0); await h.read(tail, 300);
  const said = await h.p.evaluate((ks) => ks.filter((k) => document.querySelector(`#pager .w.said[data-k="${k}"]`)).length, part);
  const again = /أعده/.test(await h.toast());
  console.log("      heard of the part:", said + "/" + n, "·", await h.toast(), "·", await at());
  ok(again && (await at()) === '{"s":0,"n":0}', "its end reached with less than most of it heard: «أعده», and nothing counted");
  await h.p.waitForTimeout(7200); await h.read(part, 500);
  ok((await at()) === '{"s":0,"n":1}', "read again whole: counted: " + (await at()));
  await h.p.waitForTimeout(7200); await h.read(part, 500);
  ok(/"s":1/.test(await at()), "and once more: on to the next part: " + (await at()));
  await h.p.click("#mic"); await h.idle(); await h.close();
}
// ---------- 13. half a page ----------
if (on(13)) {
  const h = await open({ "tasmee.hifz": { ...plan, near: 0, far: 0, perDay: 0.5, reps: 1, day: { key: "KEY", newPages: [582], half: 1, reps: {}, nearDone: [], farPages: [], farDone: [] } } });
  await start(h, "hifz");
  const half = await h.p.evaluate(() => [...new Set([...document.querySelectorAll('#pager .slide[data-p="582"] .w.in-part')].map((x) => x.dataset.k))]);
  ok(half.length > 10, "today's half is coloured on the page: " + half.length + " words");
  const tail = half.slice(Math.ceil(half.length * .7));
  const reps = async () => (await h.js("tasmee.hifz")).day.reps[582] ?? 0;
  await h.read(tail, 400);
  ok(/لم أسمع النصف كاملاً/.test(await h.toast()) && (await reps()) === 0, `the end of the half (${half.length} words) reached with its last words only: said so, not counted: ` + (await h.toast()));
  await h.p.waitForTimeout(7200); await h.read(half, 700);
  ok((await reps()) === 1, "read again whole in the same take: counted: " + (await reps()));
  if (await h.isLive()) { await h.p.click("#mic"); } await h.idle(); await h.close();
}
// ---------- 14. two of ورد التثبيت ----------
if (on(14)) {
  const tb = (from, o = {}) => ({ enabled: true, perDay: 2, reps: 2, test: false, quiz: false, max: -1, src: "range", from, to: from + 5, at: 2, rounds: 0, day: { key: "KEY", pages: [from, from + 1], reps: {} }, ...o });
  const h = await open({ "tasmee.thabit": tb(5, { name: "الأول" }), "tasmee.thabits": { 2: tb(20, { name: "الثاني" }) } });
  await start(h, "thabit");
  await h.c('[data-open="hifzhub"]'); const pressed = await h.c('#sheet [data-go="thabit.2"]'); await h.c("#sheet-x");
  await h.read(await h.p.evaluate(() => window.pageKeys(5)), 600, 12);
  const a = await h.js("tasmee.thabit"), z = (await h.js("tasmee.thabits"))[2];
  ok(pressed && a.day.reps[5] === 1 && !Object.keys(z.day.reps).length, "the other wird's button pressed during the take: the page counts for the wird being read: " + JSON.stringify([a.day.reps, z.day.reps]));
  if (await h.isLive()) await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(400); await h.close();
  // the quizzes: the first one's left in its middle
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, q = (from, o) => tb(from, { reps: 1, quiz: true, day: { key: "KEY", pages: [from, from + 1], reps: { [from]: 1, [from + 1]: 1 } }, ...o });
  const g = await open({ "tasmee.thabit": q(5, { name: "الأول" }), "tasmee.thabits": { 2: q(20, { name: "الثاني" }) }, "tasmee.quizrun": { [`thabit:${key}`]: { i: 1, errs: [], parts: [{ keys: ["2:25:1", "2:25:2"], page: 5 }, { keys: ["2:26:1", "2:26:2"], page: 5 }] } } });
  await g.c('[data-open="hifzhub"]'); await g.c('#sheet [data-f="thabit.2"]', 500);
  ok(await g.c("#th-quiz", 700), "the second wird's quiz is there to begin");
  const ask = () => g.p.evaluate(() => document.getElementById("ask")?.textContent ?? "");
  const a2 = await ask(); ok(!/اختبار لم يكتمل/.test(a2), "…and the first one's unfinished quiz is not offered in it: «" + a2.slice(0, 60) + "»");
  await g.live().catch(() => {}); if (await g.isLive()) await g.p.click("#mic"); await g.idle(); await g.p.waitForTimeout(1200); await g.c("#ask [data-a=no]", 300); await g.c("#sheet-x", 300);
  await g.c('[data-open="hifzhub"]'); await g.c('#sheet [data-f="thabit"]', 500); await g.c("#th-quiz", 700);
  const a1 = await ask(); ok(/اختبار لم يكتمل/.test(a1), "the first one's own is offered in the first: «" + a1.slice(0, 60) + "»");
  await g.close();
}
// ---------- 15. a weak page read from the mushaf ----------
if (on(15)) {
  const T = Date.now(), ids = await (async () => { const h = await open(); const r = await h.p.evaluate(() => window.pageKeys(50).map((k) => k)); await h.close(); return r; })();
  const m = W(ids[3]);
  const h = await open({ "tasmee.hifz": { enabled: false, memorized: [50, 51] } }, {}, { page: 50 });
  // (the ayah's own number, from the page itself)
  const id = await h.p.evaluate(() => +document.querySelector('#pager .slide[data-p="50"] .ay').dataset.id);
  await h.p.evaluate(([id, m, T]) => localStorage.setItem("tasmee.sessions", JSON.stringify([
    { id: "1", start: T - 7200000, ms: 60000, mode: "free", kind: "tasmee", ayahs: [id], mistakes: [{ cls: "wrong_word", s: m.surah, a: m.ayah, w: m.word, text: "كلمة" }] },
    { id: "2", start: T - 3600000, ms: 60000, mode: "free", kind: "read", ayahs: [id], mistakes: [] }])), [id, m, T]);
  await h.c('[data-open="hifzhub"]'); await h.c('#sheet [data-f="map"]', 700);
  const cls = () => h.p.evaluate(() => [document.querySelector('#map [data-page="50"]')?.className, document.getElementById("mp-weak")?.textContent]);
  const a = await cls(); ok(a[0] === "c-weak" && a[1] === "١", "its last recital had a mistake; read from the mushaf since: still «فيها أخطاء»: " + a);
  await h.close();
}
// ---------- 16. a sheet being drawn down, and the phone takes the finger ----------
if (on(16)) {
  const h = await open();
  await h.c('[data-open="settings"]', 600);
  const t = await h.p.evaluate(async () => {
    const sh = document.getElementById("sheet"), head = document.querySelector("#sheet .sheet-head"), fire = (type, y, el = head) => { const t = new Touch({ identifier: 1, target: el, clientX: 100, clientY: y }); el.dispatchEvent(new TouchEvent(type, { bubbles: true, cancelable: true, touches: type === "touchend" || type === "touchcancel" ? [] : [t], changedTouches: [t] })); };
    fire("touchstart", 300); fire("touchmove", 380); const drawn = sh.style.transform; fire("touchcancel", 380);
    const after = sh.style.transform, body = document.getElementById("sheet-body");
    body.scrollTop = 200; const row = body.querySelector(".set"); fire("touchstart", 300, row); fire("touchmove", 450, row); const scrolled = sh.style.transform; fire("touchend", 450, row);
    return { drawn, after, scrolled, open: !sh.hidden };
  });
  ok(/80px/.test(t.drawn) && !t.after && !t.scrolled && t.open, "it goes back to its place, and the next scroll in it does not draw or close it: " + JSON.stringify(t));
  await h.close();
}
// ---------- 17. a quiz's result ----------
const qplan = { ...plan, near: 2, far: 0, gate: true, reps: 1, test: { new: false, near: "quiz", far: "off", maxNew: -1, maxNear: 0, maxFar: -1, qnNear: 2, qnFar: 0, qlenNear: 1, qlenFar: 2 }, day: { key: "KEY", newPages: [582], reps: { 582: 1 }, nearDone: [580, 581], rrep: { 580: 1, 581: 1 }, farPages: [], farDone: [] } };
if (on(17)) {
  const part = (pg, ks) => ({ keys: ks, page: pg });
  const pre = await open(); const k = await pre.p.evaluate(() => [window.pageKeys(580).slice(0, 12), window.pageKeys(581).slice(0, 12)]); await pre.close();
  const bad = k[0][5], w = W(bad), T = Date.now() - 600000;
  const h = await open({ "tasmee.hifz": qplan, "tasmee.quizrun": { "hifz:near:KEY": { i: 2, errs: [bad], parts: [part(580, k[0]), part(581, k[1])], takes: [{ keys: [bad], rec: [bad], sid: "s1", before: { [bad]: 0 } }, { keys: [], rec: [], sid: "s2" }] } },
    "tasmee.wscore": { [bad]: 1 }, "tasmee.sessions": [{ id: "s1", start: T, ms: 30000, mode: "free", kind: "hifz", ayahs: [5700], mistakes: [{ cls: "wrong_word", s: w.surah, a: w.ayah, w: w.word, text: "كلمة" }] }] }, {}, { shell: true });
  await hub(h, "ورد الحفظ"); const pressed = await h.c('[data-quiz="near"]', 800);
  const res = () => h.p.evaluate(() => document.getElementById("ask")?.textContent.replace(/\s+/g, " ") ?? "");
  const r1 = await res();
  ok(pressed && /انتهى اختبار الجوار/.test(r1) && /لم تجتز/.test(r1) && !(await h.isLive()), "the quiz was recited whole before the app was closed: its result is shown, not the quiz again: " + r1.slice(0, 60));
  await h.c(`#ask [data-x="${bad}"]`, 400);
  ok(/اجتزت ✓/.test(await res()) && !(await h.js("tasmee.sessions"))[0].mistakes.length && !(await h.js("tasmee.wscore"))?.[bad], "✕ on a mistake made before the app was closed: out of its take and of the weak words too");
  // midnight passes while the result is being looked at
  await h.p.evaluate(() => { window.__shift = 864e5; document.dispatchEvent(new Event("visibilitychange")); }); await h.p.waitForTimeout(300);
  await h.c("#ask [data-ok]", 900);
  const d = await h.js("tasmee.hifz");
  const today = await h.p.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; });
  ok(d.day.key === today && d.day.newPages.join() === "583" && !d.day.heldPages?.length, "approved after midnight: the day before had its quiz passed, so the new day's new page is given, not held: " + JSON.stringify([d.day.key, d.day.newPages, d.day.heldPages]));
  ok(!(d.day.quizOk ?? []).length, "…and the new day's own quiz is still to come: " + JSON.stringify(d.day.quizOk ?? []));
  const rem = await h.p.evaluate(() => window.__rem.at(-1).day); ok(rem === today, "the widget is told the new day: " + rem);
  await h.close();
}
// ---------- 18. the widget's «أتممت», the app next opened on another day ----------
if (on(18)) {
  const h = await open({ "tasmee.hifz": { ...plan, near: 2, far: 0, gate: true, reps: 1, nearReps: 1, day: { key: "YEST", newPages: [582], reps: { 582: 1 }, nearDone: [], farPages: [], farDone: [] } },
    "tasmee.thabit": { enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 6, rounds: 0, day: { key: "YEST", pages: [5, 6], reps: {} } },
    "tasmee.khatm": { enabled: true, perDay: 4, pos: 10, dayKey: "YEST", dayStart: 10, done: 0, startedAt: 1 } }, {}, { shell: true, done: "near@YEST,thabit@YEST,khatm@YEST" });
  const p = await h.js("tasmee.hifz"), t = await h.js("tasmee.thabit"), k = await h.js("tasmee.khatm");
  ok(p.day.newPages.join() === "583" && !p.day.heldPages?.length, "الجوار counted from the widget the day before: today's new page is given, not held for it: " + JSON.stringify([p.day.newPages, p.day.heldPages]));
  ok(t.day.pages.join() === "7,8", "ورد التثبيت: on to the next pages: " + t.day.pages);
  ok(k.pos === 14 && k.dayStart === 14, "ورد الختمة: four pages on, and today's begins after them: " + JSON.stringify([k.dayStart, k.pos]));
  const log = await h.js("tasmee.wlog"), yest = await h.p.evaluate(() => { const d = new Date(Date.now() - 864e5); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; });
  ok(log?.length === 3 && log.every((x) => x.d === yest), "written in the wird's log under that day: " + JSON.stringify(log?.map((x) => x.d)));
  await h.close();
}
// ---------- 19. one «تراجع» at a time ----------
if (on(19)) {
  const h = await open({ "tasmee.khatm": { enabled: true, perDay: 10, pos: 10, dayKey: "KEY", dayStart: 10, done: 0, startedAt: 1 } });
  await h.c('[data-open="hifzhub"]'); await h.c('#sheet [data-f="khatm"]', 500);
  await h.c("#kh-mark", 300); await h.c("#kh-mark", 300);
  const n = await h.p.evaluate(() => document.querySelectorAll("#toast .undo").length), was = (await h.js("tasmee.khatm")).pos;
  await h.c("#toast .undo", 400); const now = (await h.js("tasmee.khatm")).pos;
  ok(n === 1 && was === 12 && now === 11, "two pages marked read, one after the other: one «تراجع», and it takes back the last alone: " + JSON.stringify([n, was, now]));
  await h.close();
}
// ---------- 20. a question that fitted two places ----------
if (on(20)) {
  const pre = await open(); const pg = await pre.p.evaluate(() => { for (let n = 360; n < 380; n++) if (window.pageKeys(n).includes("26:140:1")) return n; }), ks = await pre.p.evaluate((n) => window.pageKeys(n).filter((k) => /^26:14[01]:/.test(k)), pg); await pre.close();
  const h = await open({ "tasmee.hifz": qplan, "tasmee.quizrun": { "hifz:near:KEY": { i: 1, errs: [], parts: [{ keys: ks, page: pg }, { keys: ks, page: pg }] } } });
  await hub(h, "ورد الحفظ"); await h.c('[data-quiz="near"]', 700); await h.c("#ask [data-a=no]", 300); await h.live(); await h.p.waitForTimeout(400);
  const c = await h.cue();
  ok(/بعد قوله/.test(c) && /۝/.test(c), "26:140 is asked for with what tells it from 26:159 (two ayahs before it): " + c.slice(0, 200));
  await h.p.click("#mic"); await h.idle(); await h.close();
}
// ---------- 21. a take running when the phone stops the app ----------
if (on(21)) {
  const h = await open();
  await h.p.click("#mic"); await h.live(); const k = await h.p.evaluate(() => window.pageKeys(3));
  await h.read(k.slice(0, 40)); await h.ev({ type: "checker", v: 1, id: "q#1", timeMs: 9e4, state: "confirmed", errorClass: "wrong_word", location: W(k[20]), expected: "x", confidence: 0.95, occurrence: 1 }); await h.p.waitForTimeout(3500);
  await h.p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await h.p.waitForTimeout(300);
  ok(!(await h.js("tasmee.sessions"))?.length && !!(await h.ls("tasmee.draft")), "the app left with the take running: not in the log yet, kept apart");
  await h.p.reload(); await h.p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await h.p.waitForTimeout(800);
  const s = await h.js("tasmee.sessions");
  ok(s?.length === 1 && s[0].ayahs.length >= 3 && s[0].mistakes.length === 1 && s[0].kind === "tasmee" && !(await h.ls("tasmee.draft")), "opened again: the take is in the log, with its mistake: " + JSON.stringify(s?.map((x) => [x.ayahs.length, x.mistakes.length, x.kind])));
  // left and come back to: one take, not two
  await h.p.click("#mic"); await h.live(); await h.read(k.slice(0, 40)); await h.p.waitForTimeout(3500);
  await h.p.evaluate(() => { Object.defineProperty(document, "hidden", { value: true, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await h.p.waitForTimeout(300);
  await h.p.evaluate(() => { Object.defineProperty(document, "hidden", { value: false, configurable: true }); document.dispatchEvent(new Event("visibilitychange")); }); await h.p.waitForTimeout(300);
  await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(600);
  ok((await h.js("tasmee.sessions")).length === 2 && !(await h.ls("tasmee.draft")), "left and gone on with, then ended: one more take in the log: " + (await h.js("tasmee.sessions")).length);
  await h.close();
}
// ---------- 22. «راجعتها، ابدأ» ----------
if (on(22)) {
  const h = await open({ "tasmee.hifz": { ...plan, near: 2, far: 0, reps: 1, test: { new: true, near: "off", far: "off", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key: "KEY", newPages: [582], reps: { 582: 1 }, nearDone: [], farPages: [], farDone: [], mustRead: [582] } } });
  await hub(h, "ورد الحفظ"); await h.c('[data-tasmee="582"]', 500);
  const q = await h.p.evaluate(() => document.getElementById("ask")?.textContent ?? "");
  await h.p.evaluate(() => { const p = JSON.parse(localStorage.getItem("tasmee.hifz")); p.day.nearDone = [581, 580]; p.day.rrep = { 580: 1, 581: 1 }; localStorage.setItem("tasmee.hifz", JSON.stringify(p)); });
  await h.c("#ask [data-a=yes]", 700);
  const d = (await h.js("tasmee.hifz")).day;
  ok(/راجعت الموضع/.test(q) && d.nearDone.length === 2 && !(d.mustRead ?? []).length, "what was counted while «راجعت الموضع؟» was open is kept: " + JSON.stringify([d.nearDone, d.mustRead]));
  await h.live().catch(() => {}); if (await h.isLive()) await h.p.click("#mic"); await h.idle(); await h.close();
}
// ---------- 23. a take over midnight ----------
if (on(23)) {
  const h = await open({ "tasmee.thabit": { enabled: true, perDay: 1, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 5, rounds: 0, day: { key: "KEY", pages: [5], reps: {} } }, "tasmee.hifz": { ...plan, enabled: false, day: null } }, {}, { shell: true });
  await start(h, "thabit");
  const k = await h.p.evaluate(() => window.pageKeys(5));
  await h.read(k.slice(0, 60), 200, 8);
  const d0 = await h.p.evaluate(() => { const d = new Date(), a = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; window.__shift = 864e5; const e = new Date(); return [a, `${e.getFullYear()}-${e.getMonth() + 1}-${e.getDate()}`]; });
  await h.read(k.slice(60), 700, 8);
  const mid = await h.js("tasmee.thabit"), log = await h.js("tasmee.sessions");
  ok(mid.day.key === d0[0] && mid.day.reps[5] === 1, "the page ended after midnight: counted for the day the take was begun on: " + JSON.stringify([mid.day.key, mid.day.reps]));
  if (await h.isLive()) await h.p.waitForTimeout(2200); if (await h.isLive()) await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(1200);
  const z = await h.js("tasmee.thabit");
  ok(z.day.key === d0[1] && z.day.pages.join() === "6" && !Object.keys(z.day.reps).length, "the take over: the new day, with its own page: " + JSON.stringify([z.day.key, z.day.pages, z.day.reps]));
  ok((await h.p.evaluate(() => window.__rem.at(-1).day)) === d0[1], "and the widget has it");
  await h.close();
}
// ---------- 24–26 (7.39): a word left out stops the follow; «أكمل من حيث توقفت» in الأوراد ----------
const chk = (h, id, state, cls, k) => h.ev({ type: "checker", v: 1, id, timeMs: 9e4, state, errorClass: cls, location: W(k), expected: "x", confidence: 0.9, occurrence: 1 });
const heldNow = (h) => h.p.evaluate(() => ({ held: document.getElementById("live-chip").classList.contains("held"), txt: document.getElementById("live-txt").textContent, cur: document.querySelector("#pager .w.cur")?.dataset.k ?? "" }));
const shownK = (h, ks) => h.p.evaluate((ks) => ks.filter((k) => document.querySelector(`#pager .w.said[data-k="${k}"]`)), ks);
// (as the engine does: its suspicion comes with the first word heard after the gap)
const leaveOut = async (h, k, id) => { await h.read(k.slice(0, 11)); await h.read(k.slice(12, 13), 60); await chk(h, id, "suspected", "omitted_word", k[11]); await h.p.waitForTimeout(250); };
if (on(24)) {
  const h = await open(); await h.p.click("#mic"); await h.live(); await h.p.waitForTimeout(300);
  const k = await h.p.evaluate(() => window.pageKeys(3));
  await leaveOut(h, k, "o#1");
  const a = await heldNow(h), s1 = await shownK(h, k.slice(11, 14));
  ok(!a.held && !s1.length, "a word left out, one word read after it: that word is not shown yet: " + JSON.stringify(s1));
  await h.read(k.slice(13, 14), 350, 30, k[12]);
  const z = await heldNow(h), s2 = await shownK(h, k.slice(11, 16));
  ok(z.held && /خطأ · أكمل من/.test(z.txt) && z.cur === k[10], "a second word after it: the follow stops before the word left out: " + JSON.stringify(z));
  ok(!s2.length, "…and nothing after it was shown (the owner: «ما يطلع حتى الآيات اللي بعدين»): " + JSON.stringify(s2));
  await h.read(k.slice(14, 17), 350, 30, k[12]); ok((await heldNow(h)).held && !(await shownK(h, k.slice(11, 17))).length, "reading on three words: still stopped, still nothing shown");
  await h.read(k.slice(11, 16), 400);
  const r = await heldNow(h); ok(!r.held && r.cur === k[15], "the word read: it goes on: " + JSON.stringify(r));
  await h.p.waitForTimeout(3500); await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(500);
  const m = (await h.js("tasmee.sessions"))[0].mistakes;
  ok(m.length === 1 && `${m[0].s}:${m[0].a}:${m[0].w}` === k[11] && m[0].cls === "omitted_word", "one mistake, of that word, «كلمة ناقصة»: " + JSON.stringify(m.map((x) => `${x.cls}@${x.s}:${x.a}:${x.w}`)));
  await h.close();
}
if (on(25)) {
  const h = await open(); await h.p.click("#mic"); await h.live(); await h.p.waitForTimeout(300);
  const k = await h.p.evaluate(() => window.pageKeys(3));
  await leaveOut(h, k, "o#2");
  await chk(h, "o#2", "resolved", "omitted_word", k[11]); await h.p.waitForTimeout(300);
  const s0 = await shownK(h, k.slice(11, 13));
  ok(!(await heldNow(h)).held && s0.includes(k[12]), "the engine takes its suspicion back before any stop: the word that waited is shown: " + JSON.stringify(s0));
  await h.read(k.slice(13, 16), 350, 30, k[12]);
  // (7.57, the owner: «المفروض يوقفك أصلاً، مو يمشي ويعلّم إنها خطأ»: a word the engine did not report, with no suspicion
  // from it either, stops the reading as a word left out does)
  await h.read(k.slice(17, 19), 300, 30, k[12]); await h.p.waitForTimeout(400);
  const w1 = await shownK(h, k.slice(16, 19)), hs = await heldNow(h);
  ok(hs.held && !w1.length, "a word the engine passed over with no suspicion: the reading stops at it, neither it nor those after it shown: " + JSON.stringify([w1, hs]));
  await h.read(k.slice(16, 20), 300, 30, k[15]); await h.p.waitForTimeout(300);
  ok(!(await heldNow(h)).held, "read, it goes on");
  // stopped, then taken back while the reading is further on
  await h.read(k.slice(21, 22), 60, 30, k[12]); await chk(h, "o#4", "suspected", "omitted_word", k[20]); await h.p.waitForTimeout(200); await h.read(k.slice(22, 23), 300, 30, k[12]);
  ok((await heldNow(h)).held, "another one: stopped");
  await h.read(k.slice(23, 25), 300, 30, k[12]);
  await chk(h, "o#4", "resolved", "omitted_word", k[20]); await h.p.waitForTimeout(300);
  const r = await heldNow(h); ok(!r.held && r.cur === k[24], "the engine takes it back while the reading is further on: the stop ends, at where the reading is: " + JSON.stringify(r));
  await h.p.waitForTimeout(3500); await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(500);
  // (7.56: a word the engine never reported is a mistake, also when it took back what it suspected of it: in 28 such
  // words of the made recordings, 28 stood at a word left out or changed, or beside it. The one it took back while the
  // follow was stopped, with the reading further on, counts for nothing)
  const m25 = (await h.js("tasmee.sessions"))[0].mistakes.map((x) => `${x.s}:${x.a}:${x.w}`);
  ok(m25.join() === [k[11], k[16]].join(), "the word never reported and the one it stopped at are mistakes, and the stop taken back is not: " + m25.join());
  const g = await open({}, { showMistakes: false }); await g.p.click("#mic"); await g.live(); await g.p.waitForTimeout(300);
  await leaveOut(g, k, "o#3"); await g.read(k.slice(13, 16), 350, 30, k[12]);
  ok(!(await heldNow(g)).held && (await shownK(g, k.slice(12, 16))).length === 4, "الأخطاء off: no stop, and the words show at once");
  await g.p.click("#mic"); await g.idle(); await g.close(); await h.close();
}
// ---------- 27 (7.40): stopped for a word left out, and the reading goes on all the same ----------
if (on(27)) {
  const h = await open({}, { veil: true }); await h.p.click("#mic"); await h.live(); await h.p.waitForTimeout(300);
  const k = await h.p.evaluate(() => window.pageKeys(3));
  await leaveOut(h, k, "o#5"); await h.read(k.slice(13, 14), 300, 30, k[12]);
  ok((await heldNow(h)).held, "(الآيات مخفية) stopped at the word left out");
  await h.read(k.slice(14, 17), 300, 30, k[12]); ok((await heldNow(h)).held, "three more words: still stopped");
  await h.read(k.slice(17, 19), 900, 30, k[12]);
  const r = await heldNow(h), sh = await shownK(h, k.slice(12, 19));
  ok(!r.held && r.cur === k[18] && sh.length === 7, "the reading goes on regardless: after four more words the follow goes along, and what was read shows: " + JSON.stringify(r));
  await h.p.waitForTimeout(3500); await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(500);
  const m = (await h.js("tasmee.sessions"))[0].mistakes;
  ok(m.length === 1 && `${m[0].s}:${m[0].a}:${m[0].w}` === k[11] && m[0].cls === "omitted_word", "…with the word counted as left out: " + JSON.stringify(m.map((x) => `${x.cls}@${x.s}:${x.a}:${x.w}`)));
  await h.close();
}
if (on(26)) {
  const T = Date.now() - 3600000;
  const e = await open({ "tasmee.hifz": plan }); await e.c('[data-open="hifzhub"]', 500);
  // (7.48, the owner: «مكان التلقين ذاك حط أكمل القراءة مثل ما كان قبل»: the card in «أدوات» again, and the small button gone)
  ok(await e.p.evaluate(() => !document.querySelector('#sheet .add-wird.res') && !!document.querySelector('#sheet .wtile[data-f="resume"]')), "الأوراد: «أكمل تلاوتي» is a card in «أدوات» again, not a small button");
  await e.close();
  const h = await open({ "tasmee.hifz": plan, "tasmee.sessions": [{ id: "1", start: T, ms: 60000, mode: "free", kind: "tasmee", ayahs: [2140, 2141, 2142], mistakes: [] }] });
  await h.c('[data-open="hifzhub"]', 500);
  const b0 = await h.p.evaluate(() => document.querySelector('#sheet .wtile[data-f="resume"]')?.textContent.replace(/\s+/g, " ").trim() ?? "");
  ok(/أكمل تلاوتي.*الكَهف|أكمل تلاوتي.*الكهف/.test(b0), "after a recitation: the card says where it goes on from: " + b0);
  await h.c('#sheet [data-f="resume"]', 900);
  const at = await h.p.evaluate(() => ({ sheet: !document.getElementById("sheet").hidden, page: +document.querySelector("#pager .slide.on, #pager .slide[aria-current]")?.dataset.p || 0 }));
  const pg = await h.p.evaluate(() => { for (let n = 280; n < 320; n++) if (window.pageKeys(n).some((k) => k.startsWith("18:3:"))) return n; return 0; });
  ok(!at.sheet, "pressed: the sheet closes on the mushaf at the next ayah (page " + pg + "): " + JSON.stringify(at));
  await h.close();
}
await b.close();
console.log(errs.length ? "page errors: " + errs.slice(0, 3).join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
