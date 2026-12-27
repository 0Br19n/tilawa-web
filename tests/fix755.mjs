// 7.55 (the owner: «عدل كل المشاكل حتى الاصغر منها»): what the review of 7.54 found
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
// 1. «التالي» in the moment after a part is finished: the very next part, not the one after it
for (const wait of [60, 350, 620]) {
  const h = await open({}, 593);
  await start(h, 1, 14, 1, 89);
  ok(await h.until(/أعد بعد القارئ.*١ إلى ٤/, 30000), "the reader's turn");
  const k = []; for (let a = 1; a <= 4; a++) k.push(...(await h.keys(89, a)));
  await h.p.waitForTimeout(1400);
  await h.read(k, wait); await h.p.click("#tq-next");
  await h.until(/٥ إلى/, 3000); await h.p.waitForTimeout(1500);
  ok(/الفَجر ٥ إلى ٦/.test(await h.cue()), `«التالي» ${wait} ms after the part was read: ٥–٦ (it went to ٧–٨): ` + (await h.cue()));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1200); await h.close();
}
// 2. a word alone, read at once
{
  const h = await open({}, 593);
  await start(h, 1, 14, 1, 89, "s");
  ok(await h.until(/أعد بعد القارئ.*الفَجر ١( |$)/, 30000), "«قصير»: the reader's turn for «والفجر»");
  await h.p.waitForTimeout(520); await h.read(await h.keys(89, 1), 100);
  ok(await h.until(/استمع للقارئ.*الفَجر ٢/, 4000), "read half a second into the turn: counted, on to the second ayah: " + (await h.cue()));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1200); await h.close();
}
// 3. a long reciter's name does not run under the buttons
for (const w of [320, 360, 390]) for (const rec of ["Minshawy_Murattal_128kbps", "Husary_128kbps"]) {
  const h = await open({ reciter: rec }, 593, { w });
  await start(h, 1, 14, 1, 89); await h.until(/استمع|أعد/);
  await h.p.waitForTimeout(400);
  const r = await h.p.evaluate(() => { const bar = document.getElementById("tq-bar"), t = document.getElementById("tq-rec"), b = t.getBoundingClientRect(); const btn = [...bar.querySelectorAll("button")].filter((x) => x.getBoundingClientRect().width).map((x) => x.getBoundingClientRect()); return { text: t.textContent, over: btn.some((x) => x.left < b.right - 0.5 && x.right > b.left + 0.5), w: Math.round(b.width) }; });
  ok(!r.over && r.w > 40, `${w}px: the name clear of the buttons: ` + JSON.stringify(r));
  if (rec[0] === "M") await h.p.screenshot({ path: `/tmp/tq755-${w}.png`, clip: { x: 0, y: 700, width: w, height: 144 } });
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1000); await h.close();
}
// 4. back from the التلقين sheet, and from the downloads: the passage chosen is still there
{
  const h = await open({}, 592);
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(450);
  const set = async (id, v) => { await h.p.selectOption(id, String(v)); await h.p.waitForTimeout(80); };
  await set("#ls-ts", 89); await set("#ls-ta", 6); await set("#ls-fs", 88); await set("#ls-fa", 3); await set("#ls-ts", 89); await set("#ls-ta", 6);
  const now = () => h.p.evaluate(() => ["fs", "fa", "ts", "ta"].map((x) => document.getElementById("ls-" + x)?.value).join());
  const was = await now();
  const back = async () => { await h.p.evaluate(() => document.getElementById("sheet-back").click()); await h.p.waitForTimeout(500); };
  await h.p.click("#ls-tq"); await h.p.waitForTimeout(400); await back();
  ok(was === "88,3,89,6" && (await now()) === was, "back from «التلقين»: " + was + " → " + (await now()));
  await h.p.click("#ls-dl"); await h.p.waitForTimeout(500); await back();
  ok((await now()) === was, "back from the downloads: " + (await now()));
  await h.p.click('#ls-by [data-v="surah"]').catch(() => {}); await h.p.waitForTimeout(150);
  const tab = () => h.p.evaluate(() => document.querySelector("#ls-by .on")?.dataset.v + ":" + document.getElementById("ls-uf")?.value + ":" + document.getElementById("ls-ut")?.value);
  await h.p.selectOption("#ls-ut", "90"); await h.p.waitForTimeout(100); const t0 = await tab();
  await h.p.click("#ls-tq"); await h.p.waitForTimeout(400); await back();
  ok(/^surah:/.test(t0) && (await tab()) === t0, "the tab and its units too: " + t0 + " → " + (await tab()));
  await h.close();
}
// 5. «اختبرني» with a count: stopped in the second question, it goes on from it; stopped in the first, no word of a wird
{
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const h = await open({}, 531, { ls: { "tasmee.quizAdv": JSON.stringify({ n: 3, len: 1 }), "tasmee.hifz": JSON.stringify({ enabled: true, start: 540, dir: 1, perDay: 1, reps: 1, near: 3, far: 0, memorized: [531, 532, 533], cursor: 541, lastRev: {}, method: "page", day: { key, newPages: [540], reps: {}, nearDone: [], farPages: [], farDone: [] } }) } });
  const live = () => h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  const idle = () => h.p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.getElementById("mic").classList.contains("loading"), null, { timeout: 20000 });
  const ask = async () => { await h.p.evaluate(() => document.getElementById("sheet-x")?.click()); await h.p.waitForTimeout(300); await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(400); await h.p.click('[data-f="quiz"]'); await h.p.waitForTimeout(450); await h.p.click("#qz-go"); await h.p.waitForTimeout(500); };
  const said = (re) => h.p.waitForFunction((s) => new RegExp(s).test(document.getElementById("toast").textContent), re, { timeout: 10000 }).then(() => true, () => false);
  await ask(); await live(); await h.p.waitForTimeout(500);
  await h.p.click("#mic"); await idle();
  ok(await said("أُوقف الاختبار قبل نهايته، فلم يُحسب") && !/ورده/.test(await h.txt("#toast")), "stopped in the first question: " + (await h.txt("#toast")));
  await h.p.waitForTimeout(500);
  await ask(); await live(); await h.p.waitForTimeout(500);
  const q = await h.p.evaluate(() => window.quizNow());
  await h.read(q.keys, 700); await idle(); await h.p.waitForTimeout(700);
  await h.p.click('#ask [data-a="yes"]'); await live(); await h.p.waitForTimeout(600);
  const q2 = await h.p.evaluate(() => window.quizNow());
  await h.p.click("#mic"); await idle();
  ok(q2.i === 1 && await said("محفوظ \\(١ من ٣\\)"), "stopped in the second: what was done is kept: " + (await h.txt("#toast")));
  await h.p.reload(); await h.p.waitForTimeout(2500);
  await ask();
  ok(/اختبار لم يكتمل/.test(await h.txt("#ask")) && /في الاختبار إلى السؤال ٢ من ٣/.test(await h.txt("#ask")), "asked to go on, the app reopened: " + (await h.txt("#ask")).slice(0, 80));
  await h.p.click('#ask [data-a="no"]'); await live(); await h.p.waitForTimeout(600);
  const q3 = await h.p.evaluate(() => window.quizNow());
  ok(q3.i === 1 && q3.keys.join() === q2.keys.join(), "and it goes on from the very question: " + (await h.cue()).slice(0, 40));
  await h.p.click("#mic"); await idle(); await h.p.waitForTimeout(800); await h.close();
}
// 6. an iPhone: the sound element's player (heard with the switch on silent, and with the screen off), and «قصير» in it
if (fs.existsSync("/tmp/ay2/Alafasy_128kbps_002255.mp3")) for (const [name, o] of [["iPhone", { ua: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" }], ["Android, the old player", { ls: { "tasmee.oldplayer": "1" } }]]) {
  const h = await open({}, 42, o);
  await start(h, 255, 255, 1, 0, "s");
  ok(await h.until(/استمع للقارئ.*٢٥٥ · جزء ١ من/, 20000), name + ": «قصير» in parts: " + (await h.cue()));
  const el = () => h.p.evaluate(() => { const x = window.__el.filter((e) => e.src && !e.paused).at(-1); return x ? +x.currentTime.toFixed(2) : -1; });
  let last = 0; const t0 = Date.now(); while (Date.now() - t0 < 15000 && !/أعد بعد/.test(await h.cue())) { last = Math.max(last, await el()); await h.p.waitForTimeout(40); }
  ok(last > 3.8 && last < 5.4 && (await h.p.evaluate(() => window.__st.length)) === 0, name + ": the sound element reads the first part and stops at its end (4.6 s, after «إلا هو», 7.62): " + last);
  const k = await h.keys(2, 255); await h.p.waitForTimeout(1400); await h.read(k.slice(0, 7), 100);
  ok(await h.until(/استمع للقارئ.*جزء ٢ من/), "on to the second: " + (await h.cue()));
  let lo = 99, hi = 0; const t1 = Date.now(); while (Date.now() - t1 < 15000 && !/أعد بعد/.test(await h.cue())) { const c = await el(); if (c > 0.3) { lo = Math.min(lo, c); hi = Math.max(hi, c); } await h.p.waitForTimeout(40); }
  ok(Math.abs(lo - 4.6) < 0.5 && hi > lo + 2 && hi < 14.5, name + ": the second part alone: from " + lo + " to " + hi);
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1200);
  // the plain listening after it is not cut
  const n = await h.p.evaluate(() => { window.__el.length = 0; return 0; });
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(450); await h.p.click("#ls-go"); await h.p.waitForTimeout(3000);
  ok((await el()) > 0.5, name + ": the listening after it plays: " + (await el()));
  await h.close();
}
// 7. (the owner: «كثير ما تطلع كلمات أنا حتى ما قرأتها أو قبل ما أقرأها») what is shown is what was read
{
  let h = await open({ veil: true }, 42);
  const w = (n) => W("2:255:" + n), guess = (n, from, cost, more = 0) => ({ type: "position", state: "ambiguous", timeMs: 900, observed: [{ word: w(n), span: { start: w(from), end: w(n) }, cost, confidence: 0.2, per: 0.2 }, ...Array.from({ length: more }, (_, i) => ({ word: W(`3:${i + 1}:1`), span: { start: W(`3:${i + 1}:1`), end: W(`3:${i + 1}:1`) }, cost: 0.3, confidence: 0.1, per: 0.2 }))] });
  const lock = (n, from) => h.p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: 1000 + n * 400, observed: [{ word: w(n), span: { start: w(from), end: w(n) }, cost: 0, confidence: 1, per: 0 }] });
  const shown = async () => { await h.p.waitForTimeout(250); return h.p.evaluate(() => [...document.querySelectorAll('#pager .w.said')].map((e) => e.dataset.k).filter((k) => k.startsWith("2:255:")).map((k) => +k.split(":")[2]).join()); };
  const go = async () => { await h.p.click("#mic"); await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); };
  await go();
  await h.p.evaluate((e) => window.inj(e), guess(46, 46, 0.25, 18));
  ok((await shown()) === "", "a guess among nineteen places, on one word: nothing is shown (it showed 46 words): " + (await shown()));
  await h.p.evaluate((e) => window.inj(e), guess(23, 20, 0, 18));
  ok((await shown()) === "20,21,22,23", "a guess that rests on four words said right: those four alone: " + (await shown()));
  await lock(12, 9);
  ok((await shown()) === "9,10,11,12", "the lock says otherwise: what was read is shown, and the guess taken back: " + (await shown()));
  await h.close(); h = await open({ veil: true }, 42); await go();
  await lock(22, 20);
  ok((await shown()) === "20,21,22", "begun in the middle of the ayah: nothing before it is shown: " + (await shown()));
  for (const n of [23, 24, 25, 26, 27]) await lock(n, 20);
  await lock(29, 20); await h.p.waitForTimeout(900);
  const s1 = await shown();
  ok(!s1.split(",").includes("28") && s1.endsWith("27,29"), "a word the engine did not hear is not shown: " + s1);
  await lock(30, 20);
  await h.close(); h = await open({ veil: true }, 42); await go();
  await lock(3, 2);
  ok((await shown()) === "1,2,3", "the first word cut by the microphone's opening is taken as read: " + (await shown()));
  await h.close();
}
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
