// 7.37 (the owner, 12-22: «مراجعة شاملة… ما في ولا غلط»): what the full review found and mended.
//  1. a wird begun while the take before it was still ending: the old take is saved (it was lost), its summary does not
//     open over the new one, and the new one begins once the old has ended
//  2. the wird's «التلقين قبل القراءة»: the microphone stopped while the reciter reads, or just before he starts: he falls
//     silent (he read on, his player hidden), and nothing is left hidden afterwards
//  3. the microphone at the engine's rate is turned off after three takes in a row that heard a voice and recognised
//     nothing, not after one
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
const wavOf = (secs) => { const n = 16000 * secs, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40); return h; };
async function open(b, seed, settings = {}, o = {}) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const asked = [];
  await p.route("**/everyayah.com/**", async (r) => { asked.push(Date.now()); if (o.slow) await new Promise((z) => setTimeout(z, o.slow)); await r.fulfill({ status: 200, contentType: "audio/wav", body: wavOf(o.secs ?? 6), headers: { "access-control-allow-origin": "*" } }).catch(() => {}); });
  await p.addInitScript(([seed, settings, o]) => {
    const Wk = window.Worker; window.__w = []; window.__rates = []; window.__note = [];
    // (the engine takes its time to end a take: the «end» it is sent is held back)
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); const pm = this.postMessage.bind(this); this.postMessage = (m, ...x) => { if (o.endLate && m && m.t === "end") return void setTimeout(() => pm(m, ...x), o.endLate); return pm(m, ...x); }; } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    const AC = window.AudioContext; window.AudioContext = class extends AC { constructor(q) { super(q); window.__rates.push(q?.sampleRate ?? 0); } };
    if (o.shell) window.Shell = { keepOn() {}, listening: (...a) => window.__note.push([Date.now(), a[2], a[3]]), listening2: (...a) => window.__note.push([Date.now(), a[3], a[4]]), night: () => true, theme() {}, themeColor() {}, setReminders() {}, takeOpen: () => "", takeDone: () => "", fullState: () => "none" };
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify(settings)); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1"); localStorage.setItem("tasmee.askedMadina", "1");
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v).replaceAll('"KEY"', JSON.stringify(key)));
  }, [seed, settings, o]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await p.waitForTimeout(1500);
  let t = 1000;
  const h = { p, asked, close: () => ctx.close(),
    live: () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }),
    isLive: () => p.evaluate(() => document.getElementById("mic").classList.contains("live")),
    idle: () => p.waitForFunction(() => !document.body.classList.contains("live"), null, { timeout: 20000 }),
    read: async (keys) => { for (const k of keys) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) } }] }); await p.waitForTimeout(40); } },
    cue: () => p.evaluate(() => (document.getElementById("cue").hidden ? "" : document.getElementById("cue").textContent.replace(/\s+/g, " ").trim())),
    until: async (re, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(await h.cue())) return true; await p.waitForTimeout(100); } return false; },
    takes: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") ?? "[]").map((s) => ({ n: s.ayahs.length, kind: s.kind, first: s.ayahs[0] }))),
    ls: (k) => p.evaluate((k) => localStorage.getItem(k), k) };
  return h;
}
const SILENT = ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`];
const thabit = { enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key: "KEY", pages: [5, 6], reps: {} } };
// ---------- 1. a wird begun while the take before it is still ending ----------
if (!process.env.PART || process.env.PART.split(",").includes("1")) {
{
  const b = await chromium.launch({ executablePath: process.env.CH, args: SILENT });
  const h = await open(b, { "tasmee.thabit": thabit }, { showSummary: true }, { endLate: 2500 });
  await h.p.click("#mic"); await h.live();
  const keys = (await h.p.evaluate(() => window.pageKeys(3))).slice(0, 30);
  await h.read(keys);
  await h.p.waitForTimeout(4600); // (a take of more than four seconds is one kept in the log)
  await h.p.click("#mic"); await h.p.waitForTimeout(250);
  ok(!(await h.isLive()) && (await h.takes()).length === 0, "the take is ending: not saved yet (the engine has not answered)");
  // the wird's button, pressed at once
  await h.p.evaluate(() => document.querySelector('[data-open="hifzhub"]').click()); await h.p.waitForTimeout(350);
  await h.p.evaluate(() => document.querySelector('#sheet [data-go="thabit"]').click());
  await h.p.waitForTimeout(700);
  ok(!(await h.isLive()), "the wird's take has not begun while the other is still ending");
  await h.live(); await h.p.waitForTimeout(600);
  const tk = await h.takes();
  ok(tk.length === 1 && tk[0].n >= 3 && tk[0].first <= 30, "the take before it is in the log, with its own ayahs: " + JSON.stringify(tk));
  const st = await h.p.evaluate(() => ({ sheet: document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent, page: +localStorage.getItem("tasmee.page"), said: document.querySelectorAll("#pager .w.said").length, wird: document.body.classList.contains("wird") }));
  ok(st.sheet === "", "its summary did not open over the new take: «" + st.sheet + "»");
  ok(st.page === 5 && st.wird && st.said === 0, "the wird's take is the one running, on its page, nothing read yet: " + JSON.stringify(st));
  // …and the new take is its own: what is read in it is counted for it
  const k5 = (await h.p.evaluate(() => window.pageKeys(5))).slice(0, 12);
  await h.read(k5); await h.p.waitForTimeout(300);
  ok((await h.p.evaluate(() => document.querySelectorAll("#pager .w.said").length)) >= 12, "the new take follows the reading");
  await h.p.click("#mic"); await h.idle();
  await h.close(); await b.close();
}
}
// ---------- 2. the wird's تلقين: the reciter falls silent with the take ----------
const mem = Array.from({ length: 20 }, (_, i) => 562 + i);
const link = { enabled: true, start: 582, dir: 1, perDay: 1, reps: 3, near: 0, far: 0, memorized: mem, cursor: 583, lastRev: {}, method: "link", talqin: true, partReps: 2, joinReps: 1, day: { key: "KEY", newPages: [582], reps: {}, nearDone: [], farPages: [], farDone: [] } };
if (!process.env.PART || process.env.PART.split(",").includes("2")) {
for (const early of [false, true]) {
  const b = await chromium.launch({ executablePath: process.env.CH, args: SILENT });
  const h = await open(b, { "tasmee.hifz": link }, { showSummary: false }, { shell: true, secs: 8, slow: early ? 1500 : 0 });
  await h.p.evaluate(() => document.querySelector('[data-open="hifzhub"]').click()); await h.p.waitForTimeout(350);
  await h.p.evaluate(() => document.querySelector('#sheet [data-go="hifz"]').click());
  await h.live();
  ok(await h.until(/استمع للجزء الملوّن/), (early ? "(stopped before his voice begins) " : "") + "the first part is read by the reciter first: " + (await h.cue()));
  if (!early) { await h.p.waitForFunction(() => window.__note.some((x) => x[1] === true), null, { timeout: 8000 }).catch(() => {}); await h.p.waitForTimeout(1200); ok(await h.p.evaluate(() => document.body.classList.contains("talqin") && window.__note.at(-1)[1] === true), "the reciter is reading, his player hidden"); }
  const tStop = Date.now();
  await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(early ? 3500 : 1500);
  const s = await h.p.evaluate((t0) => ({ talqin: document.body.classList.contains("talqin"), after: window.__note.filter((x) => x[0] > t0 + 300).map((x) => x[1] + "/" + x[2]), last: window.__note.at(-1) ?? null }), tStop);
  ok(!s.talqin, "the microphone stopped: nothing is left hidden");
  ok(!s.after.slice(s.after.findIndex((x) => x.startsWith("false")) + 1).some((x) => x.startsWith("true")) && (!s.last || s.last[1] !== true || s.last[2] === false), "…and the reciter is silent, and stays so: " + JSON.stringify(s.after));
  // (the player is there again for an ordinary listening)
  await h.p.evaluate(() => document.querySelector('[data-open="listen"]')?.click()); await h.p.waitForTimeout(400);
  await h.close(); await b.close();
}
}
// ---------- 3. the microphone at the engine's rate: off after three deaf takes, not one ----------
if (!process.env.PART || process.env.PART.split(",").includes("3")) {
{
  const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/noisevoice.wav`] });
  const h = await open(b, {}, { showSummary: false });
  const seen = [];
  for (let i = 0; i < 3; i++) {
    await h.p.click("#mic"); await h.live(); await h.p.waitForTimeout(11500);
    await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(900);
    seen.push([await h.ls("tasmee.mic16bad"), await h.ls("tasmee.mic16off")]);
  }
  ok(JSON.stringify(seen) === JSON.stringify([["1", null], ["2", null], [null, "1"]]), "a voice heard and nothing recognised: counted once, twice, and at the third the rate is turned off: " + JSON.stringify(seen));
  await h.p.evaluate(() => { window.__rates.length = 0; });
  await h.p.click("#mic"); await h.live(); await h.p.waitForTimeout(500);
  ok(!(await h.p.evaluate(() => window.__rates.includes(16000))), "the take after that asks for the phone's own rate");
  await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(1500); // (until the take has ended: the microphone is not opened before)
  // a take that recognises words starts the count anew
  await h.p.evaluate(() => { localStorage.removeItem("tasmee.mic16off"); localStorage.setItem("tasmee.mic16bad", "2"); });
  await h.p.click("#mic"); await h.live();
  await h.read((await h.p.evaluate(() => window.pageKeys(3))).slice(0, 10)); await h.p.waitForTimeout(600);
  await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(900);
  ok((await h.ls("tasmee.mic16bad")) === null && (await h.ls("tasmee.mic16off")) === null, "a take that recognised words: the count starts anew");
  await h.close(); await b.close();
}
}
// ---------- 4. the widget's look ahead leaves no trace in the wird's log ----------
const hifz4 = { enabled: true, start: 582, dir: 1, perDay: 1, reps: 2, near: 2, far: 2, memorized: mem, cursor: 583, lastRev: {}, method: "page", day: { key: "KEY", newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } };
if (!process.env.PART || process.env.PART.split(",").includes("4")) {
{
  const b = await chromium.launch({ executablePath: process.env.CH, args: SILENT });
  const T0 = Date.now() - 3 * 3600000;
  // (a log as 7.36 left it: two real readings a minute and more apart, and between them what leaving the app wrote)
  const oldLog = [
    { t: T0, d: "KEY", x: "قراءة الجوار · صفحة ٥٨١", ok: true },
    { t: T0 + 100000, d: "KEY", x: "قراءة الجوار · صفحة ٥٨٠", ok: true },
    { t: T0 + 300000, d: "KEY", x: "قراءة المراجعة · صفحة ٥٦٢", ok: true }, { t: T0 + 300004, d: "KEY", x: "قراءة المراجعة · صفحة ٥٦٣", ok: true },
    { t: T0 + 400000, d: "KEY", x: "قراءة الجوار · صفحة ٥٨١", ok: true }, { t: T0 + 400002, d: "KEY", x: "قراءة الجوار · صفحة ٥٨٠", ok: true }, { t: T0 + 400005, d: "KEY", x: "قراءة المراجعة · صفحة ٥٦٢", ok: true },
    { t: T0 + 500000, d: "KEY", x: "قراءة الجديد · صفحة ٥٨٢: ١ من ٢", by: "hand" },
    { t: T0 + 500400, d: "KEY", x: "تسميع الجوار: اجتزته عند شيخ", ok: true, by: "sheikh" },
  ];
  const h = await open(b, { "tasmee.hifz": hifz4, "tasmee.thabit": thabit, "tasmee.wlog": oldLog }, { showSummary: false }, { shell: true });
  await h.p.evaluate(() => { window.__rem = []; window.Shell.setReminders = (j) => window.__rem.push(j); });
  const snap = () => h.p.evaluate(() => ({ log: JSON.parse(localStorage.getItem("tasmee.wlog") ?? "[]").map((e) => e.x), days: localStorage.getItem("tasmee.wdays"), hifz: localStorage.getItem("tasmee.hifz"), fix: localStorage.getItem("tasmee.wlogFix1") }));
  const a = await snap();
  ok(a.fix === "1" && a.log.length === 4 && a.log.join("|") === [oldLog[0].x, oldLog[1].x, oldLog[7].x, oldLog[8].x].join("|"), "the lines an older version left for pages never read are taken out, once; the real ones stay: " + a.log.length + " of " + oldLog.length);
  await h.p.evaluate(() => window.onAppHide()); await h.p.waitForTimeout(300);
  await h.p.evaluate(() => window.onAppHide()); await h.p.waitForTimeout(300);
  const c = await snap();
  ok(c.log.join("|") === a.log.join("|"), "the app left twice with الجوار and المراجعة unread: nothing is written in «سجل الورد»: " + (c.log.length - a.log.length) + " more");
  ok(c.days === a.days && c.hifz === a.hifz, "…and the day's record and the plan are as they were");
  const rows = await h.p.evaluate(() => JSON.parse(window.__rem.at(-1)).rows.map((r) => r.t + (r.r ? ":" + r.r.done : ":-")));
  ok(rows.filter((x) => x.endsWith(":true")).length >= 4, "the widget still knows each row as it will be after «أتممت»: " + rows.join(" "));
  // «أتممت» from the widget: one line, marked as done by hand
  await h.p.evaluate(() => { const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; let given = false; window.Shell.takeDone = () => (given ? "" : ((given = true), `far@${key}`)); window.onWidgetDone(); });
  await h.p.waitForTimeout(400);
  const e = await h.p.evaluate(() => ({ log: JSON.parse(localStorage.getItem("tasmee.wlog") ?? "[]").slice(-2).map((x) => x.x + (x.by ? " [" + x.by + "]" : "")), far: JSON.parse(localStorage.getItem("tasmee.hifz")).day.farDone.length }));
  ok(e.far === 2 && /حُسبت بزر «أتممت» من الودجت \[hand\]/.test(e.log.at(-1)) && !/قراءة المراجعة · صفحة/.test(e.log.join("|")), "«أتممت» from the widget counts the reading and writes one line: " + JSON.stringify(e.log));
  await h.close(); await b.close();
}
}
// ---------- 5. a wird is not begun over a take that is running ----------
if (!process.env.PART || process.env.PART.split(",").includes("5")) {
{
  const b = await chromium.launch({ executablePath: process.env.CH, args: SILENT });
  const h = await open(b, { "tasmee.thabit": thabit }, { showSummary: false });
  await h.p.click("#mic"); await h.live();
  await h.read((await h.p.evaluate(() => window.pageKeys(3))).slice(0, 12));
  await h.p.evaluate(() => document.querySelector('[data-open="hifzhub"]').click()); await h.p.waitForTimeout(350);
  const hubOpen = await h.p.evaluate(() => !document.getElementById("sheet").hidden);
  if (hubOpen) {
    await h.p.evaluate(() => document.querySelector('#sheet [data-f="thabit"]').click()); await h.p.waitForTimeout(350);
    await h.p.evaluate(() => document.getElementById("th-go")?.click()); await h.p.waitForTimeout(600);
    const s = await h.p.evaluate(() => ({ wird: document.body.classList.contains("wird"), page: +localStorage.getItem("tasmee.page"), live: document.getElementById("mic").classList.contains("live") }));
    ok(!s.wird && s.page === 3 && s.live, "«ابدأ ورد التثبيت» pressed over a running take: the take goes on as it was, no lock: " + JSON.stringify(s));
    await h.p.evaluate(() => document.getElementById("sheet-x").click()); await h.p.waitForTimeout(300);
  } else ok(true, "(the wirds' sheet does not open over a running take)");
  await h.p.waitForTimeout(4200);
  await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(1500);
  await h.p.click("#mic"); await h.live(); await h.read((await h.p.evaluate(() => window.pageKeys(3))).slice(0, 12)); await h.p.waitForTimeout(4400);
  await h.p.click("#mic"); await h.idle(); await h.p.waitForTimeout(1500);
  const tk = await h.takes();
  ok(tk.length === 2 && tk.every((x) => x.kind === "tasmee"), "…and the takes after it are plain takes, not the wird's: " + JSON.stringify(tk));
  await h.close(); await b.close();
}
}
// ---------- 6. a backup file from elsewhere: nothing in it is written into the page as it stands ----------
if (!process.env.PART || process.env.PART.split(",").includes("6")) {
{
  const b = await chromium.launch({ executablePath: process.env.CH, args: SILENT });
  const h = await open(b, {}, { showSummary: false });
  const X = '"><img src=x onerror="window.__xss=1"><b a="';
  const now = Date.now();
  const data = {
    sessions: [
      { id: X, start: now - 3600000, ms: 60000, mode: "free", kind: X, ayahs: [8, 9, 10], mistakes: [{ cls: X, s: 2, a: 3, w: 1, text: X }, { cls: "wrong_word", s: 2, a: 4, w: 2, text: "كلمة" }] },
      { id: "1", start: 1e21, ms: 5, mode: "free", ayahs: [1], mistakes: [] },
      { id: "2", start: now - 7200000, ms: 90000, mode: "free", kind: "tasmee", ayahs: [20, 21], mistakes: [] },
    ],
    similar: { [X]: { a: 100, b: 200, n: 2, t: now }, bad: { a: X, b: 99999, n: X, t: X }, nul: null },
    recent: [X, 5, null, "الرحمن"],
    wlog: [{ t: now - 1000, d: X, x: X }, { t: now - 2000, d: "2026-12-22", x: X, ok: true }, { t: 1e21, d: "2026-12-22", x: "س" }, null],
    wdays: { [X]: { key: X, nw: X }, "2026-12-22": { key: "2026-12-22", nw: [{ p: 582, reps: 1, of: 2 }, { p: X }], near: { pages: [580, X], done: X }, far: null, quiz: { near: X } } },
    bookmarks: [5, X, 99999],
  };
  const text = JSON.stringify({ app: "tasmee", v: 1, at: new Date().toISOString(), data });
  await h.p.evaluate((t) => { void window.onBackupFile(t); }, text); await h.p.waitForTimeout(500); // (it waits for the answer below: not awaited here)
  await h.p.evaluate(() => document.querySelector("#ask [data-a=yes], #ask .btn.primary")?.click());
  await h.p.waitForTimeout(2500); await h.p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await h.p.waitForTimeout(1500);
  const c = async (sel) => { await h.p.evaluate((s) => document.querySelector(s)?.click(), sel); await h.p.waitForTimeout(400); };
  const title = () => h.p.evaluate(() => (document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent));
  const seen = [];
  await c('[data-open="hifzhub"]'); await c('#sheet [data-f="history"]'); seen.push(await title());
  const rows = await h.p.evaluate(() => document.querySelectorAll("#sheet-body .hs, #sheet-body [data-share], #sheet-body .list > li").length);
  await c("#sheet-body .list .row"); await c('#hs-tabs [data-v="wird"]'); seen.push(await title());
  const days = await h.p.evaluate(() => [...document.querySelectorAll("#sheet-body [data-day]")].map((x) => x.dataset.day));
  await c("#sheet-body [data-day]"); seen.push(await title()); await c("#sheet-x");
  await c('[data-open="hifzhub"]'); await c('#sheet [data-f="review"]'); for (const v of ["today", "similar", "weak"]) await c(`#rv-tab [data-v="${v}"]`); await c('#rv-tab [data-v="similar"]');
  const sims = await h.p.evaluate(() => document.querySelectorAll("#sheet-body .sim").length); seen.push(await title()); await c("#sheet-x");
  await c("#search-top"); const rec = await h.p.evaluate(() => [...document.querySelectorAll("#sr [data-q]")].map((x) => x.textContent)); await c("#sheet-x");
  ok(!(await h.p.evaluate(() => window.__xss)), "a backup made to run a script: nothing ran, in the log, the wird's log, «أخطائي» or the search");
  ok(seen.every((t) => t) && rows >= 2, "every sheet opened: " + seen.join(" · ") + " (" + rows + " rows)");
  ok(days.length === 1 && days[0] === "2026-12-22", "the wird's log: the one real day is there, the made-up one left out: " + JSON.stringify(days));
  ok(sims === 1, "«المتشابهات»: the one pair of real ayahs: " + sims);
  ok(rec.length === 2 && rec.includes("الرحمن"), "the search's earlier words: the two that are words: " + rec.length);
  const st = await h.p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions")).length);
  ok(st === 3, "(the file itself is kept as it was given: " + st + " takes stored; what is not a take is left out when read)");
  await h.close(); await b.close();
}
}
console.log(errs.length ? "page errors: " + errs.slice(0, 3).join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
