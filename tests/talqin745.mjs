// 7.45 (the owner): التلقين takes short ayahs a line of the mushaf at a time («والفجر» alone, then «وليال عشر» alone,
// was tiring), and a long ayah in parts, at the stop marks where the reciter pauses. Each can be turned off in the
// advanced settings.
import { chromium } from "playwright-core";
import fs from "fs";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--autoplay-policy=no-user-gesture-required", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const SECS = 2;
const wav = (() => { const n = 16000 * SECS, h = Buffer.alloc(44 + n * 2); h.write("RIFF", 0); h.writeUInt32LE(36 + n * 2, 4); h.write("WAVEfmt ", 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write("data", 36); h.writeUInt32LE(n * 2, 40); return h; })();
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(settings = {}, page = 3) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const asked = [];
  await p.route("**/everyayah.com/**", (r) => { const u = r.request().url(); asked.push(u.slice(-10, -4)); const real = `/tmp/ay2/${u.split("/").slice(-2).join("_")}`; if (fs.existsSync(real)) return r.fulfill({ status: 200, contentType: "audio/mpeg", body: fs.readFileSync(real), headers: { "access-control-allow-origin": "*" } }); r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(([settings, page]) => {
    window.__st = [];
    const st0 = AudioBufferSourceNode.prototype.start;
    AudioBufferSourceNode.prototype.start = function (w, o, d) { if (this.buffer.duration > 0.01) window.__st.push({ o, d, len: this.buffer.duration }); return st0.call(this, w, o, d); };
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1");
  }, [settings, page]);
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
// 1. الفجر: its short ayahs a line at a time
{
  const h = await open({}, 593);
  const note = await start(h, 1, 14, 1, 89);
  ok(note === "سطر", "«مقدار كل مرة» is «سطر» unless chosen otherwise: " + note);
  ok(await h.until(/استمع للقارئ.*الفَجر ١ إلى ٤/), "it begins with the first four ayahs together (the mushaf's first line of الفجر): " + (await h.cue()));
  ok(await h.until(/أعد بعد القارئ.*١ إلى ٤/, 20000), "then the reader's turn, the same four");
  // (7.47) «أعد السماع» in the reader's turn: the reciter once more, then the turn again; not counted
  const vis = () => h.p.evaluate(() => { const e = document.getElementById("tq-again"), c = getComputedStyle(e); return c.pointerEvents !== "none" && +c.opacity === 1 && getComputedStyle(e.parentElement).display !== "none"; });
  ok(await vis(), "«أعد السماع» is there in the reader's turn");
  const n0 = await h.p.evaluate(() => window.__st.length);
  await h.p.click("#tq-again");
  ok(await h.until(/استمع للقارئ.*١ إلى ٤/, 4000) && !(await vis()), "pressed: the reciter reads the same again, and the button goes while he does: " + (await h.cue()));
  ok(await h.until(/أعد بعد القارئ.*١ إلى ٤/, 20000) && (await h.p.evaluate(() => window.__st.length)) >= n0 + 4, "then the reader's turn again: " + (await h.cue()));
  // (7.48) the part after and the part before
  // (7.53: «رجوع» puts the bar away for the dock, as the listening's does; the dock's «السماع» brings it back)
  const bars = () => h.p.evaluate(() => [getComputedStyle(document.getElementById("tq-bar")).display !== "none", getComputedStyle(document.getElementById("dock")).visibility !== "hidden"].join());
  const b0 = await bars();
  await h.p.click("#tq-min"); await h.p.waitForTimeout(350); const b1 = await bars();
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(350); const b2 = await bars();
  ok(b0 === "true,false" && b1 === "false,true" && b2 === "true,false" && !(await h.p.$("#sheet:not([hidden])")), "the bar in the dock's place; «رجوع» gives the dock back; its «السماع» brings the bar again (no sheet opened): " + [b0, b1, b2].join(" → "));
  await h.p.screenshot({ path: "/tmp/talqin753-bar.png" });
  await h.p.click("#tq-next");
  ok(await h.until(/استمع للقارئ.*الفَجر ٥ إلى ٦/, 5000), "«التالي»: the next part, with no reading: " + (await h.cue()));
  await h.p.waitForTimeout(700);
  await h.p.click("#tq-prev");
  ok(await h.until(/استمع للقارئ.*الفَجر ١ إلى ٤/, 5000), "«السابق» while the reciter reads: back to the part before, from its start: " + (await h.cue()));
  ok(await h.isLive(), "and the تلقين goes on");
  ok(await h.until(/أعد بعد القارئ.*١ إلى ٤/, 20000), "to the reader's turn");
  ok(["089001", "089002", "089003", "089004"].every((x) => h.asked.slice(0, 8).includes(x)), "the reciter read the four: " + h.asked.slice(0, 6).join(" "));
  const k = []; for (let a = 1; a <= 4; a++) k.push(...(await h.keys(89, a)));
  await h.p.waitForTimeout(1500);
  await h.read(k, 900);
  ok(await h.until(/استمع للقارئ.*الفَجر ٥/), "read to the end of the fourth: the next part, the fifth ayah on (a line of its own or with the sixth): " + (await h.cue()));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1500);
  await h.close();
}
// 1b. «قصير»: an ayah at a time; «أطول»: two lines
{
  const h = await open({}, 593);
  await start(h, 1, 14, 1, 89, "s");
  ok(await h.until(/استمع للقارئ.*الفَجر ١( |$)/) && !/إلى/.test(await h.cue()), "«قصير»: the first ayah alone: " + (await h.cue()));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1500);
  await h.close();
  const g = await open({}, 593);
  await start(g, 1, 14, 1, 89, "l");
  ok(await g.until(/استمع للقارئ.*الفَجر ١ إلى [٦-٩]/), "«أطول»: two lines of it together: " + (await g.cue()));
  await g.p.click("#tq-stop"); await g.p.waitForTimeout(1500);
  await g.close();
}
// 1c. the reciter chosen in the sheet itself
{
  const h = await open({}, 604);
  const all = [];
  h.p.on("request", (r) => { if (/everyayah/.test(r.url())) all.push(r.url()); });
  await start(h, 0, 0, 1, 0, "", "Husary_128kbps");
  ok(await h.until(/استمع للقارئ/), "started with the reciter chosen in the listening's options");
  await h.p.waitForTimeout(800);
  ok(all.length > 0 && all.every((u) => /Husary_128kbps/.test(u)) && (await h.p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).reciter)) === "Husary_128kbps", "his files are the ones asked for, and he is the listening's reciter too: " + all[0]?.split("/").slice(-2).join("/"));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1500);
  await h.close();
}
// 2. turned off: an ayah at a time, as before
{
  const h = await open({ talqinLine: false }, 593);
  await start(h, 1, 14, 1, 89);
  ok(await h.until(/استمع للقارئ.*الفَجر ١( |$)/) && !/إلى/.test(await h.cue()), "one who had turned «سطراً سطراً» off in 7.45 begins at «قصير»: the first ayah alone: " + (await h.cue()));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1500);
  await h.close();
}
// 3. the parts of a passage: never across two surahs, a short end joins what is before it, a short passage whole
{
  const h = await open({}, 604);
  await start(h);
  ok(await h.until(/استمع للقارئ.*الإخل.*١ إلى ٤/), "page 604: الإخلاص whole (its end is not joined to الفلق): " + (await h.cue()));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1500);
  await h.close();
}
// 4. آية الكرسي by مشاري العفاسي (his own file): in parts, at the stops where he pauses
if (fs.existsSync("/tmp/ay2/Alafasy_128kbps_002255.mp3")) {
  const h = await open({}, 42);
  await start(h, 255, 255);
  ok(await h.until(/استمع للقارئ.*البَقَرَة ٢٥٥ · جزء ١ من ٦/, 20000), "آية الكرسي in six parts: " + (await h.cue()));
  await h.p.waitForTimeout(3000);
  const s1 = (await h.p.evaluate(() => window.__st)).at(-1);
  ok(s1 && s1.o === 0 && Math.abs(s1.d - 7.9) < 0.4, "the reciter reads the first part alone, to his pause after «القيوم»: " + JSON.stringify(s1));
  ok(await h.until(/أعد بعد القارئ.*جزء ١ من ٦/, 15000), "then the reader's turn");
  const k = await h.keys(2, 255);
  const lit = k.length;
  await h.p.waitForTimeout(1500);
  await h.read(k.slice(0, 7), 900);
  ok(await h.until(/استمع للقارئ.*جزء ٢ من ٦/), "read to «القيوم»: the second part (" + lit + " words were lit): " + (await h.cue()));
  await h.p.waitForTimeout(3000);
  const s2 = (await h.p.evaluate(() => window.__st)).at(-1);
  ok(s2 && Math.abs(s2.o - 7.9) < 0.4 && Math.abs(s2.o + s2.d - 13.7) < 0.4, "the reciter reads from that pause to the next (after «ولا نوم»): " + JSON.stringify(s2));
  await h.p.click("#tq-stop"); await h.p.waitForTimeout(1500);
  await h.close();
  // «قصير»: at every pause of his, a stop mark or not
  const s = await open({}, 42);
  await start(s, 255, 255, 1, 0, "s");
  ok(await s.until(/استمع للقارئ.*البَقَرَة ٢٥٥ · جزء ١ من/, 20000), "«قصير»: " + (await s.cue()));
  const parts = +(((await s.cue()).match(/من ([٠-٩]+)/) ?? [])[1] ?? "").replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  // (7.52: «قصير» is very short: no part over five words, so its fifty words are ten parts at least)
  ok(parts >= 10, "«قصير» parts its fifty words into ten parts or more (none over five words): " + parts);
  await s.p.click("#tq-stop"); await s.p.waitForTimeout(1500);
  await s.close();
  // turned off: the ayah whole
  const g = await open({ talqinWaqf: false }, 42);
  await start(g, 255, 255);
  ok(await g.until(/استمع للقارئ.*البَقَرَة ٢٥٥( |$)/, 20000) && !/جزء/.test(await g.cue()), "«عند الوقف» off: the ayah whole: " + (await g.cue()));
  await g.p.click("#tq-stop"); await g.p.waitForTimeout(1500);
  await g.close();
} else console.log("skip: the reciter's file of 2:255 is not here (/tmp/ay2)");
await b.close();
console.log(errs.length ? "PAGE ERRORS: " + errs.join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
