// 7.13 (found by recitations of مُحمد 1–4 by a reciter who repeats phrases):
// 1. going back for a moment and then on from where the reciter had reached is not a forgotten ayah
// 2. «ترك الشدّة» on a word with no shadda is dropped; on a word with one it is kept.   node lahn713.mjs
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = [];
p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  const W = window.Worker; window.__w = [];
  window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
  window.inj = (e) => window.__w.at(-1)?.dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
  if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.page", "507");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3500);
await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 });
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const pos = async (a, w, oa = 1, ow = 1) => { await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(47, a, w), span: { start: W(47, oa, ow), end: W(47, a, w) } }], location: W(47, a, w) }); await p.waitForTimeout(60); };
const chk = (cls, a, w) => p.evaluate((e) => window.inj(e), { type: "checker", id: `c-${a}-${w}`, state: "confirmed", errorClass: cls, location: W(47, a, w), timeMs: (t += 100) });
const held = () => p.evaluate(() => document.getElementById("live-chip").classList.contains("held"));
const marks = () => p.evaluate(() => [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k + "=" + [...e.classList].filter((c) => !["w", "m", "said", "cur", "seg-end"].includes(c) && !/^h\d$/.test(c)).join(",")).join(" "));
// as the engine reported it: all of ayah 1, ayah 2, ayah 3 up to word 9, a moment at 2:3, then on from 3:7
for (let w = 1; w <= 8; w++) await pos(1, w);
for (let w = 1; w <= 18; w++) await pos(2, w);
for (let w = 1; w <= 9; w++) await pos(3, w);
await pos(2, 3, 2, 1);
for (let w = 7; w <= 12; w++) await pos(3, w, 3, 7);
await p.waitForTimeout(400);
ok(!(await held()) && !/skipped/.test(await marks()), "back for a moment, then on from where the reading had reached: not stopped, nothing marked skipped [" + (await marks()) + "]");
ok(await p.evaluate(() => document.querySelector("#pager .w.cur")?.dataset.k === "47:3:12"), "and the follow goes on (at 47:3:12)");
// a real skip is still one: from 3:12 to ayah 4 word 20 (words never read)
await chk("missing_shadda", 2, 10); await chk("missing_shadda", 2, 11); await p.waitForTimeout(300);
const m = await marks();
ok(!/47:2:10=/.test(m), "«ترك الشدّة» on «وَهُوَ» (no shadda in it) is dropped");
ok(/47:2:11=missing_shadda/.test(m), "«ترك الشدّة» on «ٱلۡحَقُّ» is kept [" + m + "]");
await pos(4, 20, 4, 18); await pos(4, 21, 4, 18); await pos(4, 22, 4, 18); await p.waitForTimeout(500);
ok(await held(), "words never read and then a place further on: still stopped as forgotten");
ok(errs.length === 0, "no page errors " + errs.join(" | "));
await b.close(); console.log(fails ? fails + " FAILED" : "all passed");
