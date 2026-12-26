// 7.27: the basmala said between two surahs is not a place and not a mistake.
//  - the engine can take it for the written one (الفاتحة ١): not gone to, no stop, no «خارج الورد»
//  - what the engine first says between a surah's last words and the first words heard of the next one is ignored
//    (it lines the basmala up against the words around it); a mistake it had raised before that gap still counts
//  - a reciter who really goes on to الفاتحة is followed (or stopped) as for any other move
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const L = { 112: [4, 2, 4, 5], 113: [4, 4, 5, 5, 5], 114: [4, 2, 2, 4, 5, 3] };
const W = (s, a, w) => ({ surah: s, ayah: a, word: w });
async function open(setup) {
  const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((setup) => {
    const Wk = window.Worker; window.__w = [];
    window.Worker = class extends Wk { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
    localStorage.setItem("tasmee.page", String(setup.page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, ...(setup.settings || {}) }));
    if (setup.wird) {
      const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
      localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: setup.wird, dir: 1, perDay: 1, reps: 1, near: 0, far: 0, memorized: [], cursor: setup.wird + 1, lastRev: {}, farPtr: 0, day: { key, newPages: [setup.wird], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
    }
  }, setup);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  let t = 1000;
  const h = {
    b, p,
    now: () => t,
    pos: (s, a, w, from, at) => p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t = at ?? t + 400), observed: [{ word: W(s, a, w), span: { start: W(...from), end: W(s, a, w) } }] }),
    chk: (id, state, cls, s, a, w, at, observed) => p.evaluate((e) => window.inj(e), { type: "checker", v: 1, id, timeMs: at, state, errorClass: cls, location: W(s, a, w), expected: "x", ...(observed ? { observed } : {}), confidence: 0.95, occurrence: 1 }),
    page: () => p.evaluate(() => +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p),
    marks: () => p.evaluate(() => [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k + "=" + [...e.classList].filter((c) => !["w", "m", "said", "cur", "seg-end"].includes(c) && !/^h\d$/.test(c)).join(",")).join(" ")),
    chip: () => p.evaluate(() => (document.getElementById("live-chip").classList.contains("held") ? "HELD " : "") + document.getElementById("live-txt").textContent),
    said: (k) => p.evaluate((k) => !!document.querySelector(`#pager .w.said[data-k="${k}"]`), k),
    surah: async (s, from = [s, 1, 1]) => { for (let a = 1; a <= L[s].length; a++) for (let w = 1; w <= L[s][a - 1]; w++) await h.pos(s, a, w, from); },
    live: async () => { await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500); },
  };
  return h;
}

// 1. ordinary reciting: الفلق, the basmala (heard as الفاتحة ١), الناس
{
  const h = await open({ page: 604 });
  await h.p.click("#mic"); await h.live();
  await h.surah(113);
  const end = h.now();
  // a mistake raised at the surah's last word before the gap, and settled inside it: the reciter's
  await h.chk("113:5:5#1", "suspected", "short_vowel", 113, 5, 5, end + 300);
  // the engine's own notes while the basmala is said
  await h.chk("114:1:4#2", "confirmed", "tafkheem", 114, 1, 4, end + 3200);
  await h.chk("113:3:2#3", "confirmed", "madd_natural", 113, 3, 2, end + 3600);
  await h.chk("114:1:1#4", "suspected", "added_word", 114, 1, 1, end + 3800);
  await h.chk("113:5:5#1", "confirmed", "short_vowel", 113, 5, 5, end + 2800);
  for (let w = 1; w <= 4; w++) await h.pos(1, 1, w, [1, 1, 1], end + 4000 + w * 400);
  await h.p.waitForTimeout(700);
  ok((await h.page()) === 604, "the basmala heard as الفاتحة ١ is not gone to: page " + (await h.page()));
  ok(!/HELD/.test(await h.chip()), "and does not stop the reading: " + (await h.chip()));
  const m1 = await h.marks();
  ok(m1 === "113:5:5=short_vowel", "only the mistake raised before the basmala is shown: " + (m1 || "(none)"));
  // the same suspicion settled after the reading went on is still the basmala's
  await h.pos(114, 1, 3, [114, 1, 1], end + 9000); await h.pos(114, 1, 4, [114, 1, 1], end + 9400);
  await h.chk("114:1:1#4", "confirmed", "added_word", 114, 1, 1, end + 9600);
  // the basmala itself given as the wrong word of the surah's opening, even after the reading is found there
  await h.chk("114:1:1#6", "confirmed", "wrong_word", 114, 1, 1, end + 9700, "بiسمiلAهiرaحمAنi");
  ok(!/HELD/.test(await h.chip()), "the basmala as the wrong word of its opening does not stop the reading: " + (await h.chip()));
  // (a wrong word there that is not the basmala is the reciter's: the reading stops at it, and goes on when it is read)
  await h.chk("114:1:2#7", "confirmed", "wrong_word", 114, 1, 2, end + 9800, "ءaعUذa"); await h.p.waitForTimeout(300);
  ok(/HELD/.test(await h.chip()), "a word said as another there stops it: " + (await h.chip()));
  for (let w = 2; w <= 4; w++) await h.pos(114, 1, w, [114, 1, 1]);
  // and a mistake first raised once the reading is in the new surah is the reciter's
  await h.pos(114, 2, 1, [114, 1, 1]); await h.pos(114, 2, 2, [114, 1, 1]);
  await h.chk("114:2:1#5", "confirmed", "short_vowel", 114, 2, 1, h.now() + 100);
  await h.p.waitForTimeout(600);
  const m2 = await h.marks();
  ok(m2 === "113:5:5=short_vowel 114:1:2=wrong_word 114:2:1=short_vowel", "after the basmala the next surah is followed and judged as usual: " + m2);
  ok(await h.said("114:1:1") && await h.said("114:1:4") && !/HELD/.test(await h.chip()), "its first words count as read (the engine found them late): " + (await h.chip()));
  await h.b.close();
}
// 2. going on to الفاتحة itself after a surah is a move like any other
{
  const h = await open({ page: 604 });
  await h.p.click("#mic"); await h.live();
  await h.surah(113);
  for (let w = 1; w <= 4; w++) await h.pos(1, 1, w, [1, 1, 1]);
  for (let w = 1; w <= 3; w++) await h.pos(1, 2, w, [1, 1, 1]);
  await h.p.waitForTimeout(700);
  ok(/HELD/.test(await h.chip()) && /آية ١$/.test(await h.chip()) && (await h.page()) === 604, "reading on in الفاتحة after the basmala stops the follow as a move does: " + (await h.chip()));
  await h.b.close();
}
{
  const h = await open({ page: 604, settings: { jump: "follow" } });
  await h.p.click("#mic"); await h.live();
  await h.surah(113);
  for (let w = 1; w <= 4; w++) await h.pos(1, 1, w, [1, 1, 1]);
  for (let w = 1; w <= 4; w++) await h.pos(1, 2, w, [1, 1, 1]);
  await h.p.waitForTimeout(900);
  ok((await h.page()) === 1 && await h.said("1:1:1") && await h.said("1:2:3"), "with the follow free, الفاتحة is gone to and its basmala counts as read: page " + (await h.page()));
  await h.b.close();
}
// 3. a take begun with a basmala on another page: the page is not left for الفاتحة
{
  const h = await open({ page: 562 });
  await h.p.click("#mic"); await h.live();
  for (let w = 1; w <= 4; w++) await h.pos(1, 1, w, [1, 1, 1]);
  await h.p.waitForTimeout(600);
  ok((await h.page()) === 562, "a basmala before the first ayah does not take the page to الفاتحة: page " + (await h.page()));
  for (let w = 2; w <= 6; w++) await h.pos(67, 1, w, [67, 1, 1]);
  await h.p.waitForTimeout(500);
  ok((await h.page()) === 562 && await h.said("67:1:1") && await h.said("67:1:6"), "and the surah is followed from its first word");
  await h.b.close();
}
// (on الفاتحة's own page the basmala is its first ayah)
{
  const h = await open({ page: 1 });
  await h.p.click("#mic"); await h.live();
  for (let w = 1; w <= 4; w++) await h.pos(1, 1, w, [1, 1, 1]);
  await h.p.waitForTimeout(500);
  ok(await h.said("1:1:1") && await h.said("1:1:4"), "on الفاتحة's page the basmala is read as its first ayah");
  await h.b.close();
}
// 4. the wird: the basmala between two surahs of the page is not «خارج الورد»
{
  const h = await open({ page: 604, wird: 604 });
  await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(400); await h.p.click('[data-f="hifz"]'); await h.p.waitForTimeout(400); await h.p.click("#hz-go"); await h.live();
  await h.surah(112);
  for (let r = 0; r < 2; r++) for (let w = 1; w <= 4; w++) await h.pos(1, 1, w, [1, 1, 1]);
  await h.p.waitForTimeout(600);
  ok(!/خارج الورد/.test(await h.chip()) && !/HELD/.test(await h.chip()), "in the wird the basmala is not reading outside it: " + (await h.chip()));
  await h.surah(113, [113, 1, 1]);
  await h.p.waitForTimeout(400);
  ok(await h.said("113:5:5") && (await h.marks()) === "", "and the next surah of the page goes on: marks " + ((await h.marks()) || "(none)"));
  await h.b.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
process.exit(fails || errs.length ? 1 : 0);
