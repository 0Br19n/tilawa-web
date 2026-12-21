// 7.29 (the owner): in الأوراد each wird's yellow button goes on with today's wird from where it stopped («ابدأ» before
// anything of it is done, then «أكمل»), the rest of the card opens the wird's sheet, and a wird done for today says
// «تمّ ورد اليوم ✓» and opens its sheet.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const errs = [];
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
async function open(seed) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((seed) => {
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1");
    const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v).replaceAll('"KEY"', JSON.stringify(key)));
  }, seed);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
  const h = {
    p, txt, close: () => ctx.close(),
    hub: async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(450); },
    card: (f) => p.evaluate((f) => { const m = document.querySelector(`#sheet .wcard .wc-main[data-f="${f}"]`); const c = m?.closest(".wcard"); const g = c?.querySelector(".go"); return c ? { go: g.textContent.trim(), done: c.classList.contains("done"), line: (c.querySelector("small")?.textContent ?? "").trim(), one: document.querySelectorAll(`#sheet [data-f="${f}"]`).length === 1 } : null; }, f),
    go: (f) => p.click(`#sheet .wcard:has(.wc-main[data-f="${f}"]) .go`),
    page: () => p.evaluate(() => +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p),
    live: () => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }),
    stop: async () => { await p.click("#mic"); await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.getElementById("mic").classList.contains("loading"), null, { timeout: 20000 }); await p.waitForTimeout(600); },
    title: () => txt("#sheet-title"), sheetOpen: () => p.evaluate(() => !document.getElementById("sheet").hidden),
    set: (k, f) => p.evaluate(([k, f]) => { const v = JSON.parse(localStorage.getItem(k)); new Function("v", f)(v); localStorage.setItem(k, JSON.stringify(v)); }, [k, f]),
  };
  return h;
}
const mem = Array.from({ length: 20 }, (_, i) => 562 + i);
const hifz = { enabled: true, start: 582, dir: 1, perDay: 1, reps: 3, near: 2, far: 2, memorized: mem, cursor: 583, lastRev: {}, method: "page", day: { key: "KEY", newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } };
const thabit = { enabled: true, perDay: 2, reps: 2, test: false, quiz: false, max: -1, src: "range", from: 5, to: 9, at: 2, rounds: 0, day: { key: "KEY", pages: [5, 6], reps: {} } };
const khatm = { enabled: true, perDay: 4, pos: 41, dayKey: "KEY", dayStart: 41, done: 0, startedAt: Date.now() };
// 1. the three wirds, nothing done yet today
{
  const h = await open({ "tasmee.hifz": hifz, "tasmee.thabit": thabit, "tasmee.khatm": khatm });
  await h.hub();
  let c = { h: await h.card("hifz"), t: await h.card("thabit"), k: await h.card("khatm") };
  ok(c.h && c.t && c.k && [c.h, c.t, c.k].every((x) => x.go === "ابدأ" && !x.done), "three cards, nothing done yet: each button says «ابدأ»: " + JSON.stringify([c.h?.go, c.t?.go, c.k?.go]));
  await h.p.screenshot({ path: "/tmp/hub729-start.png" });
  // the rest of the card opens the wird's sheet
  await h.p.click('#sheet .wc-main[data-f="hifz"]'); await h.p.waitForTimeout(400);
  ok((await h.title()) === "ورد الحفظ", "the card's body opens the wird's sheet");
  await h.hub(); await h.p.click('#sheet .wc-main[data-f="thabit"]'); await h.p.waitForTimeout(400);
  ok((await h.title()) === "ورد التثبيت", "the same for ورد التثبيت");
  await h.hub(); await h.p.click('#sheet .wc-main[data-f="khatm"]'); await h.p.waitForTimeout(400);
  ok((await h.title()) === "ورد الختمة", "and for ورد الختمة");
  // the button starts the wird: its first part, live, the sheet closed
  await h.hub(); await h.go("hifz"); await h.live(); await h.p.waitForTimeout(700);
  ok(!(await h.sheetOpen()) && (await h.page()) === 582 && /الجديد · صفحة ٥٨٢/.test(await h.txt("#cue")), "«ابدأ» on ورد الحفظ: the new page (582), reciting, as a take of the wird: " + (await h.txt("#cue")).slice(0, 50));
  // while reciting the button does not start another
  await h.p.click('[data-open="hifzhub"]'); await h.p.waitForTimeout(450);
  if (await h.sheetOpen()) { await h.go("khatm"); await h.p.waitForTimeout(400); ok(/أوقف التلاوة أولاً/.test(await h.txt("#toast")) && (await h.page()) === 582, "while reciting: «أوقف التلاوة أولاً», nothing else starts"); await h.p.evaluate(() => document.getElementById("sheet-x")?.click()); await h.p.waitForTimeout(300); }
  else ok(true, "(الأوراد does not open while reciting)");
  await h.stop();
  // some of it done: «أكمل», and it goes on with what is next in the wird's order
  await h.set("tasmee.hifz", "v.day.reps[582] = 1");
  await h.hub(); c.h = await h.card("hifz");
  ok(c.h.go === "أكمل" && /أنجزت/.test(c.h.line), "something done: the button says «أكمل»: " + c.h.line);
  await h.set("tasmee.hifz", "v.day.reps[582] = 3");
  await h.hub(); await h.go("hifz"); await h.live(); await h.p.waitForTimeout(700);
  ok((await h.page()) === 580 && /الجوار · صفحة ٥٨٠/.test(await h.txt("#cue")), "the new page read: «أكمل» goes on to الجوار (its first page, 580): " + (await h.txt("#cue")).slice(0, 50));
  await h.stop();
  await h.set("tasmee.hifz", "v.day.nearDone = [580, 581]");
  await h.hub(); await h.go("hifz"); await h.live(); await h.p.waitForTimeout(700);
  ok((await h.page()) === 562 && /المراجعة · صفحة ٥٦٢/.test(await h.txt("#cue")), "then المراجعة (page 562): " + (await h.txt("#cue")).slice(0, 50));
  await h.stop();
  // all of it done
  await h.set("tasmee.hifz", "v.day.farDone = [562, 563]");
  await h.hub(); c.h = await h.card("hifz");
  ok(c.h.done && c.h.go === "تمّ ورد اليوم ✓" && c.h.one, "all done: «تمّ ورد اليوم ✓»: " + JSON.stringify(c.h));
  await h.go("hifz"); await h.p.waitForTimeout(400);
  ok((await h.title()) === "ورد الحفظ" && /أتممت ورد اليوم/.test(await h.txt("#sheet-body")), "and its button opens the wird's sheet");
  await h.hub(); await h.p.screenshot({ path: "/tmp/hub729-done.png" });
  // ورد التثبيت and ورد الختمة
  await h.go("thabit"); await h.live(); await h.p.waitForTimeout(700);
  ok(!(await h.sheetOpen()) && (await h.page()) === 5 && /التثبيت · صفحة ٥/.test(await h.txt("#cue")), "«ابدأ» on ورد التثبيت: its first page (5), reciting: " + (await h.txt("#cue")).slice(0, 40));
  await h.stop();
  await h.set("tasmee.thabit", "v.day.reps = { 5: 2 }");
  await h.hub(); c.t = await h.card("thabit");
  ok(c.t.go === "أكمل", "a page of it done: «أكمل»");
  await h.go("thabit"); await h.live(); await h.p.waitForTimeout(700);
  ok((await h.page()) === 6, "…which goes on to its next page (6)");
  await h.stop();
  await h.hub(); await h.go("khatm"); await h.live(); await h.p.waitForTimeout(700);
  ok(!(await h.sheetOpen()) && (await h.page()) === 41, "«ابدأ» on ورد الختمة: reciting from its page (41)");
  await h.stop();
  await h.set("tasmee.khatm", "v.pos = 43");
  await h.hub(); c.k = await h.card("khatm");
  ok(c.k.go === "أكمل" && /٢ من ٤/.test(c.k.line), "two of its four pages read: «أكمل»: " + c.k.line);
  await h.go("khatm"); await h.live(); await h.p.waitForTimeout(700);
  ok((await h.page()) === 43, "…from page 43");
  await h.stop();
  await h.set("tasmee.khatm", "v.pos = 45");
  await h.set("tasmee.thabit", "v.day.reps = { 5: 2, 6: 2 }");
  await h.hub(); c = { t: await h.card("thabit"), k: await h.card("khatm") };
  ok(c.t.done && c.t.go === "تمّ ورد اليوم ✓" && c.k.done && c.k.go === "تمّ ورد اليوم ✓", "both done: «تمّ ورد اليوم ✓» on each");
  await h.go("khatm"); await h.p.waitForTimeout(400);
  ok((await h.title()) === "ورد الختمة", "the done khatma's button opens its sheet (where «زد على وردك» is)");
  await h.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
