// 7.56 (the owner: «لو تركت كلمة، الكلمة تطلع على طول وتختفي»): a word left out never shows, not for a moment
import { chromium } from "playwright-core";
import fs from "fs";
const PORT = process.env.PORT || 8766, ONLY = process.env.ONLY;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const SECS = 2;
const wav = (() => { const n = 16000 * SECS, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40); return h; })();
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(settings = {}, page = 3, o = {}) {
  const ctx = await b.newContext({ viewport: { width: o.w ?? 390, height: 844 }, ...(o.ua ? { userAgent: o.ua } : {}) });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const asked = [];
  await p.route("**/everyayah.com/**", (r) => { const u = r.request().url(); asked.push(u.slice(-10, -4)); const real = `/tmp/ay2/${u.split("/").slice(-2).join("_")}`; if (fs.existsSync(real)) return r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(real), headers: { "access-control-allow-origin": "*" } }); r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(([settings, page, ls]) => {
    window.__st = []; window.__el = [];
    const pl = HTMLMediaElement.prototype.play; HTMLMediaElement.prototype.play = function () { if (!window.__el.includes(this)) window.__el.push(this); return pl.call(this); };
    const st0 = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (w, o, d) { if (this.buffer.duration > 0.01) window.__st.push({ o, d, len: this.buffer.duration }); return st0.call(this, w, o, d); };
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
    for (const [k, v] of Object.entries(ls)) localStorage.setItem(k, v);
  }, [settings, page, o.ls ?? {}]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
  let t = 1000;
  const h = {
    p, txt, asked, close: () => ctx.close(),
    cue: () => p.evaluate(() => (document.getElementById("cue").hidden ? "" : document.getElementById("cue").textContent.replace(/\s+/g, " ").trim())),
    isLive: () => p.evaluate(() => document.getElementById("mic").classList.contains("live")),
    keys: (s, a) => p.evaluate(([s, a]) => window.pageKeys(+[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p).filter((k) => k.startsWith(`${s}:${a}:`)), [s, a]),
    read: async (keys, wait = 500) => { for (const k of keys) await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(k), span: { start: W(keys[0]), end: W(k) } }] }); await p.waitForTimeout(wait); },
    said: (k) => p.evaluate((k) => !!document.querySelector(`#pager .w.said[data-k="${k}"]`), k),
    // waits until the line above says so
    until: async (re, ms = 9000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (re.test(await h.cue())) return true; await p.waitForTimeout(120); } return false; },
    takes: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.sessions") ?? "[]").map((s) => ({ n: s.ayahs.length, kind: s.kind }))),
  };
  return h;
}

const start = async (h, fa, ta, each = 1, su = 0, size = "", rec = "") => {
  // (7.48: from the listening's options, where the passage and the reciter are chosen)
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(450);
  if (su) { await h.p.selectOption("#ls-fs", String(su)); await h.p.waitForTimeout(80); await h.p.selectOption("#ls-ts", String(su)); await h.p.waitForTimeout(80); }
  if (fa) { await h.p.selectOption("#ls-ta", String(ta)); await h.p.waitForTimeout(80); await h.p.selectOption("#ls-fa", String(fa)); await h.p.waitForTimeout(80); await h.p.selectOption("#ls-ta", String(ta)); await h.p.waitForTimeout(80); }
  if (rec) { await h.p.selectOption("#ls-rec", rec); await h.p.waitForTimeout(80); }
  await h.p.click("#ls-tq"); await h.p.waitForTimeout(450);
  // (7.52: the counts are the listening's own, «تكرار الآية» and «تكرار المقطع»: once each as the app comes)
  const note = await h.txt("#tq-size .on");
  if (size) { await h.p.click(`#tq-size [data-v="${size}"]`); await h.p.waitForTimeout(80); }
  await h.p.click("#tq-go");
  await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  return note;
};

const until = async (f, ms = 8000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return true; await new Promise((r) => setTimeout(r, 60)); } return false; };

const run = async (settings, name, seen, from0) => {
  const h = await open(settings, 42);
  await h.p.click("#mic"); await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await h.p.waitForTimeout(300);
  // every word that was shown at any moment, and when
  await h.p.evaluate(() => { window.__seen = {}; const t0 = performance.now(); (function f() { document.querySelectorAll("#pager .w.said, #blind .bw").forEach((e) => { const k = e.dataset.k; if (k) window.__seen[k] ??= Math.round(performance.now() - t0); }); requestAnimationFrame(f); })(); });
  const w = (n) => W("2:255:" + n), pos = (n) => h.p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: 1000 + n * 400, observed: [{ word: w(n), span: { start: w(1), end: w(n) }, cost: 0, confidence: 1, per: 0 }] });
  const chk = (state, n) => h.p.evaluate((e) => window.inj(e), { type: "checker", id: "o#" + n, state, errorClass: "omitted_word", location: w(n), timeMs: 1000 + n * 400 });
  const ever = (n) => h.p.evaluate((n) => window.__seen["2:255:" + n] !== undefined, n);
  if (from0) return void (await from0(h, { pos, chk, ever }), await h.close());
  for (let n = 1; n <= 9; n++) { await pos(n); await h.p.waitForTimeout(200); }
  await seen(h, { pos, chk, ever });
  await h.p.click("#mic"); await h.p.waitForTimeout(1500); await h.close();
};
for (const [settings, name] of [[{ veil: true }, "hidden"], [{ veil: true, blind: true }, "no mushaf"]]) await run(settings, name, async (h, { pos, chk, ever }) => {
  ok((await ever(8)) && !(await ever(9)), name + ": the word before is shown, the last one waits a moment");
  await h.p.waitForTimeout(700); ok(await ever(9), name + ": the voice stopped: it is shown");
  // the tenth left out, the engine reports it all the same, then the eleventh, and suspects the tenth
  await pos(10); await h.p.waitForTimeout(320); await pos(11); await h.p.waitForTimeout(20); await chk("suspected", 10); await h.p.waitForTimeout(500);
  ok(!(await ever(10)) && !(await ever(11)), name + ": left out and reported all the same: not shown for a moment, nor the word after it");
  await pos(12); await h.p.waitForTimeout(700);
  ok((await h.p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))) && !(await ever(10)) && !(await ever(11)) && !(await ever(12)), name + ": the follow stops, and nothing was given away: " + (await h.txt("#live-txt")));
  for (let n = 10; n <= 14; n++) { await pos(n); await h.p.waitForTimeout(200); }
  await h.p.waitForTimeout(700);
  ok((await ever(10)) && (await ever(14)) && !(await h.p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))), name + ": read after all: it goes on, and all is shown");
  // suspected, and taken back: shown
  await pos(15); await h.p.waitForTimeout(100); await chk("suspected", 15); await h.p.waitForTimeout(700); const a = await ever(15); await chk("resolved", 15); await h.p.waitForTimeout(200);
  ok(!a && (await ever(15)), name + ": suspected, then taken back: shown then");
});
// (the owner read «عيسى» for «موسى»; 7.57: «المفروض يوقفك أصلاً، مو يمشي ويعلّم أنها خطأ») a word passed over, the
// engine silent, and one it is sure was said as another: the follow stops there, and goes on when it is read right
for (const [settings, name] of [[{ veil: true }, "hidden"], [{ veil: true, blind: true }, "no mushaf"], [{}, "in view"]]) await run(settings, name, async (h, { pos, chk, ever }) => {
  const held = () => h.p.evaluate(() => document.getElementById("live-chip").classList.contains("held"));
  const wrong = (n, state = "confirmed") => h.p.evaluate((e) => window.inj(e), { type: "checker", id: "w#" + n, state, errorClass: "wrong_word", location: W("2:255:" + n), timeMs: 9000 });
  await pos(11); await h.p.waitForTimeout(300); const h0 = await held(); await pos(12); await h.p.waitForTimeout(700);
  const n1 = await h.txt("#live-count");
  ok(!h0 && (await held()) && /١ خطأ|خطأ واحد/.test(n1) && (!settings.veil || (!(await ever(10)) && !(await ever(11)) && !(await ever(12)))), name + ": passed over in silence: the follow stops at it, one mistake, and nothing is given away: " + n1 + " · " + (await h.txt("#live-txt")));
  for (let n = 10; n <= 16; n++) { await pos(n); await h.p.waitForTimeout(200); }
  await h.p.waitForTimeout(700);
  ok(!(await held()) && (!settings.veil || (await ever(10))) && /١ خطأ|خطأ واحد/.test(await h.txt("#live-count")), name + ": read right: it goes on, with the one mistake: " + (await h.txt("#live-count")));
  // the engine sure of a wrong word, the reading a word past it
  await pos(17); await pos(18); await wrong(17); await h.p.waitForTimeout(700);
  ok((await held()) && /خطآن/.test(await h.txt("#live-count")) && (!settings.veil || (!(await ever(17)) && !(await ever(18)))), name + ": the engine sure of it: stopped at the word, not given away: " + (await h.txt("#live-count")));
  for (let n = 17; n <= 24; n++) { await pos(n); await h.p.waitForTimeout(200); }
  await h.p.waitForTimeout(600); ok(!(await held()), name + ": read right: on again");
  // the reader keeps on regardless: after four words the follow goes along
  await pos(26); await h.p.waitForTimeout(200); await pos(27); await h.p.waitForTimeout(400); const h1 = await held();
  for (const n of [28, 29, 30, 31, 32]) { await pos(n); await h.p.waitForTimeout(250); }
  await h.p.waitForTimeout(700); ok(h1 && !(await held()) && /٣ أخطاء/.test(await h.txt("#live-count")), name + ": reading on all the same: followed after four words, the mistake counted: " + (await h.txt("#live-count")));
  // known late, seven words on or more: marked, no stop
  for (const n of [33, 34, 35, 36, 37, 38, 39, 40, 41]) { await pos(n); await h.p.waitForTimeout(120); }
  await wrong(33); await h.p.waitForTimeout(500); ok(!(await held()) && /٤ أخطاء/.test(await h.txt("#live-count")), name + ": known only eight words later: marked in its place, and no stop so far on");
});
// التنقّل stops at nothing: marked once the reading is on
await run({ jump: "follow" }, "التنقّل", async (h, { pos }) => {
  await pos(11); for (const n of [12, 13, 14, 15]) { await h.p.waitForTimeout(700); await pos(n); } await h.p.waitForTimeout(400);
  ok(!(await h.p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))) && /١ خطأ/.test(await h.txt("#live-count")), "التنقّل: no stop, and the mistake is marked: " + (await h.txt("#live-count")));
});
// among the first words of the take too, before the follow would stop
await run({ veil: true }, "hidden", null, async (h, { pos, chk, ever }) => {
  for (const n of [1, 2, 3]) { await pos(n); await h.p.waitForTimeout(250); }
  await pos(4); await h.p.waitForTimeout(300); await pos(5); await h.p.waitForTimeout(20); await chk("suspected", 4);
  for (const n of [6, 7, 8]) { await h.p.waitForTimeout(300); await pos(n); }
  await h.p.waitForTimeout(700);
  ok((await ever(3)) && !(await ever(4)) && !(await ever(5)) && (await h.p.evaluate(() => document.getElementById("live-chip").classList.contains("held"))), "hidden: the fourth word left out: never shown, and the follow stops at it");
});
// the page in view: a word colours at once, as before
await run({}, "in view", async (h, { ever }) => ok(await ever(9), "the page in view: the last word colours at once"));
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
