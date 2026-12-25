// 7.27: the end of a page always turns it (the owner: «خلصت الصفحة وما قلب للي بعدها»).
//  - the engine did not report the page's last word (or its last two): once the voice went on and then fell
//    silent, the page's end is taken as reached; with no voice after the last word heard, it is still waited for
//  - the last word passed over on the way into the next page: the page's reading is counted first (in the wird too)
//  - a finger on the page: the turn waits until it is lifted
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const W = (k) => { const [s, a, w] = k.split(":").map(Number); return { surah: s, ayah: a, word: w }; };
async function open(setup) {
  const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/${setup.wav || "silence"}.wav`] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((setup) => {
    const Wk = window.Worker; window.__w = []; window.__real = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); this.addEventListener("message", (e) => { if (e.data && e.data.t === "ev" && e.isTrusted && e.data.e.type === "position" && e.data.e.state === "locked") window.__real.push(e.data.e); }); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
    localStorage.setItem("tasmee.page", String(setup.page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...(setup.settings || {}) }));
    if (setup.wird) {
      const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: setup.wird, dir: 1, perDay: 1, reps: setup.reps || 1, near: 0, far: 0, memorized: [], cursor: setup.wird + 1, lastRev: {}, farPtr: 0, day: { key, newPages: [setup.wird], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
    }
  }, setup);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const keys = await p.evaluate((pg) => window.pageKeys(pg), setup.page);
  const next = await p.evaluate((pg) => window.pageKeys(pg), setup.page + 1);
  let t = 1000;
  const h = {
    b, p, keys, next,
    // (an injected word is "heard" now: its time is past the take's own clock)
    pos: (k, from = keys[0]) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400) + 3.6e6, observed: [{ word: W(k), span: { start: W(from), end: W(k) } }] }),
    upTo: async (n) => { for (const k of keys.slice(0, n)) await h.pos(k); },
    page: () => p.evaluate(() => +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p),
    chip: () => p.evaluate(() => (document.getElementById("live-chip").classList.contains("held") ? "HELD " : "") + document.getElementById("live-txt").textContent),
    said: (k) => p.evaluate((k) => !!document.querySelector(`#pager .w.said[data-k="${k}"]`), k),
    plan: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz") || "null")),
    real: () => p.evaluate(() => window.__real.length),
    live: async () => { await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500); },
    wird: async () => { await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); await p.click("#hz-go"); await h.live(); },
    until: async (f, ms) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return Date.now() - t0; await p.waitForTimeout(250); } return -1; },
  };
  return h;
}
const PG = 50;
// 1. the last word never reported, the voice goes on and stops: the page turns
for (const left of [1, 2]) {
  const h = await open({ page: PG, wav: "voice_cycle" });
  await h.p.click("#mic"); await h.live();
  await h.upTo(h.keys.length - left);
  const took = await h.until(async () => (await h.page()) === PG + 1, 20000);
  ok(took >= 0, `${left === 1 ? "the last word" : "the last two words"} not reported, a voice and then silence: the page turned` + (took >= 0 ? ` (after ${(took / 1000).toFixed(1)} s)` : `, still on ${await h.page()}`));
  ok(await h.said(h.keys.at(-1)), "and its last word counts as read");
  // (7.51: the engine's 3.0.0 gives an «ambiguous» guess for any sound, this one too; a place it is sure of, never)
  ok((await h.real()) === 0, "(the made-up voice gave the engine no place it was sure of: " + (await h.real()) + ")");
  await h.b.close();
}
// 2. no voice after the word before the last: the reciter has stopped there, the page waits
{
  const h = await open({ page: PG });
  await h.p.click("#mic"); await h.live();
  await h.upTo(h.keys.length - 1);
  await h.p.waitForTimeout(6000);
  ok((await h.page()) === PG && !(await h.said(h.keys.at(-1))), "stopped before the last word without a sound: the page waits, the word is not read");
  // the engine reports it after all: the page turns
  await h.pos(h.keys.at(-1));
  const took = await h.until(async () => (await h.page()) === PG + 1, 4000);
  ok(took >= 0, "the last word reported: the page turns");
  await h.b.close();
}
// 3. the wird: the last word passed over into a page that is not of the wird: the page is counted, not «خارج الورد»
{
  const h = await open({ page: PG, wird: PG, reps: 2 });
  await h.wird();
  await h.upTo(h.keys.length - 1);
  await h.pos(h.next[0], h.next[0]); await h.pos(h.next[1], h.next[0]);
  await h.p.waitForTimeout(1500);
  const pl = await h.plan();
  ok(pl.day.reps[PG] === 1, "the wird's page read to its end is counted though its last word was passed over: " + JSON.stringify(pl.day.reps));
  ok(!/خارج الورد/.test(await h.chip()), "and it is not reading outside the wird: " + (await h.chip()));
  ok((await h.page()) === PG, "the page starts over for its next repetition");
  await h.b.close();
}
// 4. ordinary reciting, the last word passed over: the page turns and its reading goes on
{
  const h = await open({ page: PG });
  await h.p.click("#mic"); await h.live();
  await h.upTo(h.keys.length - 1);
  await h.pos(h.next[0], h.next[0]);
  await h.p.waitForTimeout(1500);
  ok((await h.page()) === PG + 1 && await h.said(h.keys.at(-1)) && await h.said(h.next[0]) && !/HELD/.test(await h.chip()), "ordinary reciting: on to the next page, the word passed over taken as read: " + (await h.chip()));
  await h.b.close();
}
// 5. a finger on the page when its end is reached: the turn waits for the finger, then for a moment more
{
  const h = await open({ page: PG });
  await h.p.click("#mic"); await h.live();
  await h.upTo(h.keys.length - 1);
  await h.p.mouse.move(200, 420); await h.p.mouse.down(); await h.p.waitForTimeout(600);
  await h.pos(h.keys.at(-1));
  await h.p.waitForTimeout(2200);
  ok((await h.page()) === PG, "a finger held on the page: it does not turn under it");
  await h.p.mouse.up();
  await h.p.waitForTimeout(1500);
  ok((await h.page()) === PG, "just lifted: not yet");
  const took = await h.until(async () => (await h.page()) === PG + 1, 5000);
  ok(took >= 0, "a few seconds after the finger is lifted the page turns");
  await h.b.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
