// 7.30 (the owner): التلقين, a card in «أدوات» in place of «أكمل تلاوتي». A passage as in the listening options, how many
// times each ayah, how many times the passage as a whole. The reciter reads, the reader repeats after him and the app
// follows; then the next ayah; then the whole passage the same way.
import { chromium } from "playwright-core";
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
  await p.route("**/everyayah.com/**", (r) => { asked.push(r.request().url().slice(-10, -4)); r.fulfill({ status: 200, contentType: "audio/wav", body: wav, headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(([settings, page]) => {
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
{
  const h = await open();
  // (7.48, the owner: «التلقين مكانه يكون مع السماع»: chosen from the listening's options, once the passage and the
  // reciter are; «أكمل تلاوتي» is back in its place in «أدوات»)
  await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(450);
  const tiles = await h.p.evaluate(() => [...document.querySelectorAll("#sheet .wtile")].map((x) => x.querySelector("b").textContent));
  ok(!tiles.includes("التلقين") && tiles.includes("أكمل تلاوتي"), "«أدوات»: «أكمل تلاوتي» again, and no التلقين: " + tiles.join("، "));
  await h.p.evaluate(() => document.getElementById("sheet-x").click()); await h.p.waitForTimeout(300);
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(450);
  await h.p.selectOption("#ls-ta", "7"); await h.p.waitForTimeout(100);
  await h.p.click("#ls-tq"); await h.p.waitForTimeout(450);
  ok((await h.txt("#sheet-title")) === "التلقين" && (await h.txt("#tq-each")) === "٣" && (await h.txt("#tq-whole")) === "١", "«تلقين» in the listening's options opens what is left to choose: each part three times, the passage once");
  await h.p.screenshot({ path: "/tmp/talqin730-sheet.png" });
  await h.p.click('[data-tq="each:-1"]'); await h.p.waitForTimeout(80);
  ok((await h.txt("#tq-each")) === "٢" && /٦ إلى ٧/.test(await h.txt("#tq-what")), "the passage chosen there is the one taken, each twice: " + (await h.txt("#tq-what")));
  for (let i = 0; i < 3; i++) await h.p.click('[data-tq="whole:-1"]');
  ok((await h.txt("#tq-whole")) === "بلا", "the passage's count goes down to none");
  await h.p.click('[data-tq="whole:1"]');
  await h.p.click("#tq-go");
  await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  // ayah 6, first time: the reciter, then the reader
  ok(await h.until(/استمع للقارئ.*٦ · ١ من ٢/), "it starts with the reciter reading the first ayah: " + (await h.cue()));
  await h.p.screenshot({ path: "/tmp/talqin730-listen.png" });
  const k6 = await h.keys(2, 6), k7 = await h.keys(2, 7);
  await h.read(k6, 300);
  ok(!(await h.said(k6[3])) && /استمع/.test(await h.cue()), "while the reciter reads, nothing is counted as read");
  ok(await h.until(/أعد بعد القارئ.*٦ · ١ من ٢/), "then the reader's turn: " + (await h.cue()));
  ok([...new Set(h.asked)].join() === "002006" && await h.p.evaluate(() => getComputedStyle(document.getElementById("player")).display === "none"), "the reciter read that ayah alone, and the player's bar is not shown: " + h.asked.join());
  await h.p.waitForTimeout(1300);
  await h.read(k6.slice(0, 5));
  ok((await h.said(k6[2])) && /١ من ٢/.test(await h.cue()), "the reading is followed word by word");
  await h.p.screenshot({ path: "/tmp/talqin730-repeat.png" });
  await h.read(k6.slice(5));
  ok(await h.until(/استمع للقارئ.*٦ · ٢ من ٢/), "the ayah read to its end: the reciter again, its second time: " + (await h.cue()));
  ok(!(await h.said(k6[2])), "and the ayah is no longer shown as read");
  ok(await h.until(/أعد بعد القارئ.*٦ · ٢ من ٢/), "the reader's turn again");
  await h.p.waitForTimeout(1300); await h.read(k6);
  // ayah 7
  ok(await h.until(/استمع للقارئ.*٧ · ١ من ٢/), "twice done: the next ayah: " + (await h.cue()));
  ok(await h.until(/أعد بعد القارئ.*٧ · ١ من ٢/), "…repeated after the reciter");
  await h.p.waitForTimeout(1300); await h.read(k7);
  ok(await h.until(/استمع للقارئ.*٧ · ٢ من ٢/), "read whole: its second time");
  ok(await h.until(/أعد بعد القارئ.*٧ · ٢ من ٢/), "…and the reader's turn"); await h.p.waitForTimeout(1300); await h.read(k7);
  // the whole passage
  ok(await h.until(/استمع للقارئ.*المقطع كاملاً/), "each ayah done: the whole passage from the reciter: " + (await h.cue()));
  ok(await h.until(/أعد بعد القارئ.*المقطع كاملاً/, 12000), "then the reader repeats it whole");
  ok(h.asked.join() === "002006,002007" || h.asked.filter((x) => x === "002007").length >= 1, "the reciter read both ayahs: " + h.asked.join());
  await h.p.waitForTimeout(1300); await h.read(k6); 
  ok(await h.isLive() && /المقطع كاملاً/.test(await h.cue()), "the first ayah's end is not the passage's end");
  await h.read(k7, 2500);
  ok(!(await h.isLive()) && /أتممت التلقين/.test(await h.txt("#toast")), "the passage read whole: التلقين is done, and the take ends");
  const tk = await h.takes();
  ok(tk.length === 1 && tk[0].kind === "talqin", "kept as a take named «تلقين»: " + JSON.stringify(tk));
  // the counts chosen are kept
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(450); await h.p.click("#ls-tq"); await h.p.waitForTimeout(450);
  ok((await h.txt("#tq-each")) === "٢" && (await h.txt("#tq-whole")) === "١", "the counts chosen last are kept");
  await h.close();
}
// one ayah; the microphone stopped while the reciter reads
{
  const h = await open();
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(450);
  await h.p.selectOption("#ls-ta", "6"); await h.p.waitForTimeout(100); await h.p.click("#ls-tq"); await h.p.waitForTimeout(450);
  await h.p.click("#tq-go");
  await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  ok(await h.until(/استمع للقارئ.*٦ · ١ من ٣/), "one ayah, three times: " + (await h.cue()));
  await h.p.click("#mic"); await h.p.waitForFunction(() => !document.getElementById("mic").classList.contains("live")); await h.p.waitForTimeout(800);
  ok((await h.cue()) === "" && await h.p.evaluate(() => document.getElementById("player").hidden && !document.body.classList.contains("talqin")), "the microphone stopped while the reciter reads: he falls silent, and التلقين ends");
  await h.p.waitForTimeout(SECS * 1000 + 800);
  ok(!(await h.isLive()) && (await h.cue()) === "", "and nothing starts again by itself");
  await h.close();
}
// with the ayahs hidden
{
  const h = await open({ veil: true });
  await h.p.click('#dock [data-open="listen"]'); await h.p.waitForTimeout(450);
  await h.p.selectOption("#ls-ta", "6"); await h.p.waitForTimeout(100); await h.p.click("#ls-tq"); await h.p.waitForTimeout(450); await h.p.click('[data-tq="each:-1"]'); await h.p.click('[data-tq="each:-1"]');
  await h.p.click("#tq-go");
  await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  ok(await h.until(/أعد بعد القارئ/), "ayahs hidden: the same turns");
  const k6 = await h.keys(2, 6);
  await h.p.waitForTimeout(1300); await h.read(k6, 2500);
  ok(!(await h.isLive()) && /أتممت التلقين/.test(await h.txt("#toast")), "read from memory to its end: done");
  await h.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
