// 6.52: a part of the wird is read in the mushaf's order, leads to its own next page, and ends at its last one;
// ordinary reciting is not moved by ورد التثبيت
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
async function open(thabit) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", e => errs.push(e.message + " @ " + (e.stack || "").split("\n").slice(1, 4).join(" < ")));
  await p.addInitScript((thabit) => {
    const W = window.Worker; window.__w = [];
    window.Worker = class extends W { constructor(...a) { super(...a); window.__w.push(this); } };
    window.inj = (e) => window.__w.at(-1).dispatchEvent(new MessageEvent("message", { data: { t: "ev", e } }));
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", "2"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 5, dir: 1, perDay: 1, reps: 1, near: 2, far: 0, memorized: [1, 2, 4], cursor: 6, lastRev: {}, method: "page", day: { key, newPages: [5], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
    if (thabit) localStorage.setItem("tasmee.thabit", JSON.stringify({ enabled: true, perDay: 2, reps: 1, test: false, quiz: false, max: -1, src: "mem", from: 1, to: 604, at: 0, rounds: 0, day: { key, pages: [2, 4], reps: {} } }));
  }, thabit);
  await p.goto(`http://127.0.0.1:8766/`); await p.waitForTimeout(2500);
  return p;
}
const W = (s, a, w) => ({ surah: s, ayah: a, word: w }); let t = 1000;
const mk = (p) => ({
  recite: async (pg) => { const keys = await p.evaluate((x) => window.pageKeys(x), pg); for (const k of keys) { const [s, a, w] = k.split(":").map(Number); await p.evaluate((e) => window.inj(e), { type: "position", state: "locked", timeMs: (t += 400), observed: [{ word: W(s, a, w), span: { start: W(...keys[0].split(":").map(Number)), end: W(s, a, w) } }] }); } },
  liveOn: () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }),
  idle: () => p.waitForFunction(() => !document.getElementById("mic").classList.contains("live"), null, { timeout: 20000 }),
  sheet: async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); },
  plan: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz"))),
  page: () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.page"))),
  text: () => p.evaluate(() => document.body.innerText),
  title: () => p.evaluate(() => (document.getElementById("sheet").hidden ? "" : document.getElementById("sheet-title").textContent)),
});

{ // ---- the wird, part by part ----
  const p = await open(false), h = mk(p);
  await h.sheet();
  await p.click('[data-go3="near"]'); await h.liveOn(); await p.waitForTimeout(500);
  ok((await h.page()) === 2, "الجوار [4, 2] is read in the mushaf's order: it starts on page 2 (was 4): " + await h.page());
  await h.recite(2); await p.waitForTimeout(600);
  ok((await h.plan()).day.nearDone.includes(2), "page 2 is counted");
  ok((await h.page()) === 2, "the page is not turned to 3, which is not of الجوار: " + await h.page());
  await p.waitForTimeout(3200); await h.liveOn(); await p.waitForTimeout(600);
  ok((await h.page()) === 4, "the take moves by itself to the next page of الجوار: " + await h.page());
  await h.recite(4); await p.waitForTimeout(600);
  ok((await h.plan()).day.nearDone.includes(4), "page 4 is counted");
  await h.idle(); await p.waitForTimeout(900);
  ok((await h.title()) === "ورد الحفظ" && /أتممت الجوار اليوم/.test(await h.text()), "at the end of الجوار the take ends and the wird opens: " + await h.title());
  // the new page: one reading, then the part is over
  await p.click('[data-go3="new"]'); await h.liveOn(); await p.waitForTimeout(500);
  ok((await h.page()) === 5, "الجديد starts on page 5");
  await h.recite(5); await h.idle(); await p.waitForTimeout(900);
  ok((await h.plan()).day.reps[5] === 1 && (await h.title()) === "ورد الحفظ" && /أتممت الجديد اليوم/.test(await h.text()), "the new page read: the take ends, «أتممت الجديد اليوم»");
  ok((await h.page()) === 5, "and the page stayed on 5");
  await p.context().close();
}
{ // ---- ordinary reciting on a page of ورد التثبيت is counted, not moved ----
  const p = await open(true), h = mk(p);
  await p.click("#mic"); await h.liveOn(); await p.waitForTimeout(400);
  await h.recite(2); await p.waitForTimeout(3600);
  const th = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.thabit")));
  ok(th.day.reps[2] === 1, "ورد التثبيت counted page 2, read in an ordinary take");
  ok(await p.evaluate(() => document.getElementById("mic").classList.contains("live")) && (await h.page()) !== 4, "the take goes on where it is (not sent to page 4 of the تثبيت): page " + await h.page());
  await p.click("#mic"); await h.idle();
  // …while a take started from ورد التثبيت is moved, and ends at its last page
  await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300);
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="thabit"]'); await p.waitForTimeout(400);
  await p.click("#th-go"); await h.liveOn(); await p.waitForTimeout(500);
  ok((await h.page()) === 4, "ورد التثبيت goes on from page 4");
  await h.recite(4); await h.idle(); await p.waitForTimeout(900);
  ok((await h.title()) === "ورد التثبيت" && /أتممت ورد اليوم/.test(await h.text()), "at its last page the take ends and the wird opens: " + await h.title());
  await p.context().close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
