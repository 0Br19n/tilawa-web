// 7.34 (the owner, 12-22: «حاول تخفف التطبيق» on weak phones): the words come from a small file of their own, the
// microphone is opened at the engine's own rate (no resampling on the page) and its sound is passed on in batches,
// the text of «بلا مصحف» is added to and not written again at every word, and a weak phone gets no blur behind the bar.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(settings, cores) {
  const ctx = await b.newContext({ viewport: { width: 360, height: 740 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  const reqs = []; p.on("request", (r) => reqs.push(r.url()));
  await p.addInitScript(([settings, cores]) => {
    if (cores) { Object.defineProperty(navigator, "hardwareConcurrency", { get: () => cores }); Object.defineProperty(navigator, "deviceMemory", { get: () => 8 }); }
    const Wk = window.Worker; window.__w = []; window.__posts = 0;
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); const pm = this.postMessage.bind(this); this.postMessage = (...x) => { window.__posts++; return pm(...x); }; } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    const AC = window.AudioContext; window.__rates = [];
    window.AudioContext = class extends AC { constructor(o) { super(o); window.__rates.push([o?.sampleRate ?? 0, this.sampleRate]); } };
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", "50"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...settings })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.stopTip", "1"); localStorage.setItem("tasmee.askedMadina", "1");
  }, [settings, cores]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForFunction(() => !document.getElementById("splash"), null, { timeout: 60000 }); await p.waitForTimeout(1500);
  return { p, reqs, ctx };
}
// 1. the words
{
  const { p, reqs, ctx } = await open({}, 0);
  ok(reqs.some((u) => /v1\/words-v3\.json/.test(u)), "the words are read from their own small file");
  const n = await p.evaluate(() => window.pageKeys(50).length);
  ok(n > 80, "the page has its words: " + n);
  ok(await p.evaluate(() => document.body.classList.contains("lite")), "a phone of few cores: the light look");
  ok(await p.evaluate(() => getComputedStyle(document.getElementById("dock")).backdropFilter === "none"), "…with no blur behind the bar below");
  // 2. the microphone
  await p.click("#mic");
  await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  const rates = await p.evaluate(() => window.__rates);
  ok(rates.some(([asked, got]) => asked === 16000 && got === 16000), "the microphone is opened at the engine's own rate: " + JSON.stringify(rates));
  await p.waitForTimeout(800);
  const p0 = await p.evaluate(() => window.__posts); await p.waitForTimeout(3000);
  const per = ((await p.evaluate(() => window.__posts)) - p0) / 3;
  ok(per > 5 && per < 60, "its sound goes to the engine in batches (some 25 a second, not hundreds): " + per.toFixed(0));
  await p.click("#mic"); await p.waitForTimeout(600);
  await ctx.close();
}
// 3. «بلا مصحف»: the text grows word by word, and is what a fresh writing of it gives
{
  const { p, ctx } = await open({ veil: true, blind: true }, 8);
  ok(!(await p.evaluate(() => document.body.classList.contains("lite"))), "a phone of eight cores and memory enough: the full look");
  await p.click("#mic");
  await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
  await p.waitForTimeout(800);
  const keys = (await p.evaluate(() => window.pageKeys(50))).slice(0, 40);
  await p.evaluate(() => { window.__first = null; });
  let t = 1000;
  for (let i = 0; i < keys.length; i++) {
    await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 250), observed: [{ word: W(keys[i]), span: { start: W(keys[0]), end: W(keys[i]) } }] });
    await p.waitForTimeout(60);
    if (i === 6) await p.evaluate(() => { window.__first = document.querySelector("#bl-text .bw"); });
  }
  await p.waitForTimeout(900); // (7.56: with the ayahs hidden the last word waits a moment)
  const got = await p.evaluate(() => [...document.querySelectorAll("#bl-text .bw[data-k]")].map((e) => e.dataset.k));
  ok(got.join() === keys.join(), "the words read are there in their order: " + got.length + " of " + keys.length);
  ok(await p.evaluate(() => window.__first && window.__first.isConnected && window.__first === document.querySelector("#bl-text .bw")), "the first word's element is the one written at the start (not written again)");
  const html1 = await p.evaluate(() => document.getElementById("bl-text").innerHTML.replace(/\s+/g, " ").trim());
  // (written afresh: the box emptied, and the next word's writing finds it so)
  await p.evaluate(() => { document.getElementById("bl-text").textContent = ""; });
  await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 250), observed: [{ word: W(keys.at(-1)), span: { start: W(keys[0]), end: W(keys.at(-1)) } }] });
  await p.waitForTimeout(900);
  const html2 = await p.evaluate(() => document.getElementById("bl-text").innerHTML.replace(/\s+/g, " ").trim());
  ok(html1 === html2 && html1.length > 500, "…and the text is letter for letter what a fresh writing gives");
  // a mistake marked in the middle: that word alone changes
  await p.evaluate(() => { window.__last = [...document.querySelectorAll("#bl-text .bw")].at(-1); });
  const mid = keys[10];
  await p.dispatchEvent(`#bl-text .bw[data-k="${mid}"]`, "contextmenu");
  await p.waitForTimeout(400);
  const cls = await p.evaluate((k) => document.querySelector(`#bl-text .bw[data-k="${k}"]`)?.className ?? "", mid);
  ok(/\bm\b/.test(cls), "a word held in the text is marked a mistake in its place: " + cls);
  const got2 = await p.evaluate(() => [...document.querySelectorAll("#bl-text .bw[data-k]")].map((e) => e.dataset.k));
  ok(got2.join() === keys.join(), "…and the rest of the text is as it was");
  await p.click("#mic").catch(() => {}); await p.waitForTimeout(500);
  await ctx.close();
}
console.log(errs.length ? "page errors: " + errs.slice(0, 3).join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
process.exit(fails || errs.length ? 1 : 0);
