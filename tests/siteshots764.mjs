// the site's and the README's pictures, from the current build: 360×780 at 2× → /tmp/site-shots/*.png
import { chromium } from "playwright-core"; import fs from "fs";
const TH = process.env.THEME, OUT = TH ? `/tmp/site-shots-${TH}` : "/tmp/site-shots"; fs.mkdirSync(OUT, { recursive: true });
const only = process.argv.slice(2), want = (n) => !only.length || only.includes(n);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const W = (k) => { const [surah, ayah, word] = k.split(":").map(Number); return { surah, ayah, word }; };
async function open(settings = {}, page = 562, extra = {}) {
  if (TH) settings = { ...settings, theme: TH };
  const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => console.log("PAGE ERROR", e.message));
  await p.route("**/everyayah.com/**", (r) => { const f = `/tmp/ay2/${r.request().url().split("/").slice(-2).join("_")}`; return fs.existsSync(f) ? r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(f), headers: { "access-control-allow-origin": "*" } }) : r.continue(); });
  await p.addInitScript(([settings, page, extra]) => {
    const Wk = window.Worker; window.__w = []; window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear();
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`, mem = []; for (let x = 562; x <= 604; x++) mem.push(x); for (let x = 553; x <= 561; x++) mem.push(x);
    const put = { "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1", "tasmee.tjKey": "1", "tasmee.askedMadina": "1", "tasmee.page": String(page), "tasmee.settings": JSON.stringify({ showSummary: false, mushaf: "madina", theme: "dark", ...settings }),
      "tasmee.hifz": JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 552, lastRev: {}, method: "page", gate: true, day: { key, newPages: [552], reps: { 552: 2 }, nearDone: [553, 554, 555], farPages: [562, 563, 564, 565, 566, 567, 568, 569, 570, 571], farDone: [562, 563, 564, 565] } }),
      "tasmee.thabit": JSON.stringify({ enabled: true, perDay: 3, reps: 3, test: false, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 3, rounds: 1, day: { key, pages: [582, 583, 584], reps: { 582: 3, 583: 1 } } }),
      "tasmee.khatm": JSON.stringify({ enabled: true, perDay: 20, days: 30, pos: 128, dayKey: key, dayStart: 121, done: 2, startedAt: Date.now() - 6 * 86400000 }) };
    for (const [k, v] of Object.entries({ ...put, ...extra })) localStorage.setItem(k, typeof v === "string" ? v : JSON.stringify(v));
  }, [settings, page, extra]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(5500);
  const h = { p, keys: () => p.evaluate((pg) => window.pageKeys(pg), page),
    live: async () => { await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500); },
    read: async (ks, from = ks[0]) => { for (const k of ks) { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: 1000, observed: [{ word: W(k), span: { start: W(from), end: W(k) } }] }); await p.waitForTimeout(70); } await p.waitForTimeout(900); },
    chk: (id, state, cls, k) => p.evaluate((e) => window.inj(e), { type: "checker", v: 1, id, timeMs: 1000, state, errorClass: cls, location: W(k), expected: "x", confidence: 0.95, occurrence: 1 }),
    shot: async (n) => { await p.waitForTimeout(600); await p.screenshot({ path: `${OUT}/${n}.png` }); console.log("shot", n); }, close: () => ctx.close() };
  return h;
}
const hub = async (h, f) => { await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(500); if (f) { await h.p.click(`[data-f="${f}"]`); await h.p.waitForTimeout(500); } };
if (want("live") || want("result")) { const h = await open({ veil: true, showSummary: true }); const k = await h.keys(); await h.live(); await h.read(k.slice(0, 26)); await h.chk("a#1", "suspected", "wrong_word", k[21]); await h.chk("a#1", "confirmed", "wrong_word", k[21]); await h.read(k.slice(26, 62), k[0]); await h.shot("live"); await h.read(k.slice(62), k[0]); await h.p.waitForTimeout(1500); if (await h.p.evaluate(() => document.getElementById("mic").classList.contains("live"))) await h.p.click("#mic"); await h.p.waitForTimeout(1800); await h.shot("result"); await h.close(); }
if (want("stop")) { const h = await open({ veil: true }); const k = await h.keys(); await h.live(); await h.read(k.slice(0, 40)); await h.read(k.slice(41, 42), k[0]); await h.chk("o#1", "suspected", "omitted_word", k[40]); await h.p.waitForTimeout(200); await h.read(k.slice(42, 44), k[0]); await h.shot("stop"); await h.close(); }
if (want("blind")) { const h = await open({ veil: true, blind: true }); const k = await h.keys(); await h.live(); await h.read(k.slice(0, 40)); await h.shot("blind"); await h.close(); }
if (want("awrad") || want("hifz") || want("khatm")) for (const [n, f] of [["awrad"], ["hifz", "hifz"], ["khatm", "khatm"]]) { if (!want(n)) continue; const h = await open(); await hub(h, f); await h.shot(n); await h.close(); }
if (want("quiz")) { const h = await open({}, 562, { "tasmee.hifz": undefined }); await h.close(); const g = await open(); await hub(g, "quiz"); await g.shot("quiz-sheet"); const go = await g.p.$("#qz-go, #quiz-go, #sheet-body .btn.primary"); if (go) { await go.click(); await g.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }).catch(() => {}); await g.p.waitForTimeout(800); } await g.shot("quiz"); await g.close(); }
if (want("map")) { const mem = []; for (let x = 1; x <= 98; x++) mem.push(x); for (let x = 562; x <= 604; x++) mem.push(x);
  const day = new Date(), key = `${day.getFullYear()}-${day.getMonth() + 1}-${day.getDate()}`;
  const h = await open({}, 1, { "tasmee.hifz": { enabled: true, start: 1, startBy: "surah", dir: 1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 99, lastRev: {}, method: "page", gate: true, day: { key, newPages: [99], reps: { 99: 2 }, nearDone: [98], farPages: [1, 2, 3], farDone: [1] } } });
  await h.p.evaluate(() => { const cnt = [0]; const first = {}; const ss = [], D = 864e5; const acc = {}; let id = 0; const seen = new Set(), idOf = {}; for (let pg = 1; pg <= 110; pg++) for (const k of window.pageKeys(pg)) { const a = k.split(":").slice(0, 2).join(":"); if (!seen.has(a)) { seen.add(a); idOf[a] = ++id; } (acc[pg] ??= new Set()).add(a); }
    for (let pg = 1; pg <= 98; pg++) { if (pg % 7 === 5 && pg > 60) continue; const old = pg > 33 && pg < 52, bad = [9, 14, 27, 28, 58, 71, 85, 86].includes(pg), a = [...acc[pg]], [s, y] = a[1 % a.length].split(":").map(Number); ss.push({ id: "s" + pg, start: Date.now() - (old ? 30 : 1 + (pg % 9)) * D, ms: 120000, mode: "free", kind: "hifz", ayahs: a.map((x) => idOf[x]), mistakes: bad ? [{ cls: "wrong_word", s, a: y, w: 2, text: "x" }] : [] }); }
    localStorage.setItem("tasmee.sessions", JSON.stringify(ss)); }); await h.p.reload(); await h.p.waitForTimeout(5000);
  await hub(h); const m = await h.p.$('[data-f="map"], [data-f="mem"], [data-f="memmap"]'); await m.click(); await h.p.waitForTimeout(700); await h.shot("map"); await h.close(); }
if (want("listen") || want("talqin")) { const h = await open({ theme: "light", reciter: "Alafasy_128kbps" }, 42, { "tasmee.talqin": '{"size":"s"}' }); await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(700); await h.shot("listen");
  if (want("talqin")) { const set = async (id, v) => { await h.p.selectOption(id, String(v)); await h.p.waitForTimeout(80); }; await set("#ls-ta", 255); await set("#ls-fa", 255); await set("#ls-ta", 255); await h.p.click("#ls-tq"); await h.p.waitForTimeout(500); await h.p.click("#tq-go"); await h.p.waitForFunction(() => /^أعد/.test(document.getElementById("cue").textContent.trim()), null, { timeout: 90000 }); await h.p.click("#tq-next"); await h.p.waitForTimeout(400); await h.p.waitForFunction(() => /^أعد/.test(document.getElementById("cue").textContent.trim()), null, { timeout: 60000 }); await h.shot("talqin"); } await h.close(); }
if (want("madina")) { const h = await open({ theme: "light" }, 3); await h.shot("madina"); await h.close(); }
if (want("full")) { const h = await open({ theme: "light" }, 50); await h.p.mouse.click(180, 380); await h.p.waitForTimeout(900); await h.shot("full"); await h.close(); }
if (want("tajweed")) { const h = await open({ mushaf: "tajweed" }, 3); await h.shot("tajweed"); await h.close(); }
if (want("reminders") || want("plan")) { const h = await open(); await hub(h, "hifz"); console.log(await h.p.evaluate(() => [...document.querySelectorAll("#sheet-body button[id], #sheet-body [data-f], #sheet-body [data-go]")].map((e) => (e.id || e.dataset.f || e.dataset.go) + ":" + e.textContent.trim().slice(0, 22)).join(" | "))); await h.close(); }
await b.close();
