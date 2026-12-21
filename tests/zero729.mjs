// 7.29 (the owner: «اريد اقدر في الجديدة او الجوار او المراجعة اخلي الكمية 0 صفحة»): in the plan's settings each of the
// three goes down to zero; الجديد at zero leaves a wird of review only; all three at zero is not saved.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.page", "3"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = Array.from({ length: 20 }, (_, i) => 562 + i);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 582, dir: 1, perDay: 1, reps: 3, near: 3, far: 5, memorized: mem, cursor: 583, lastRev: {}, method: "page", day: { key, newPages: [582], reps: { 582: 1 }, nearDone: [581], farPages: [562, 563, 564, 565, 566], farDone: [562] } }));
});
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
const plan = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
const sheet = async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); };
const edit = async () => { await sheet(); await p.click("#hz-edit"); await p.waitForTimeout(500); };
const press = async (st, n = 1) => { for (let i = 0; i < n; i++) { await p.evaluate((st) => document.querySelector(`[data-st="${st}"]`).click(), st); await p.waitForTimeout(60); } };
const shown = (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !e.closest("[hidden]") && e.getClientRects().length > 0; }, sel);
// 1. الجديد down to zero
await edit();
ok((await txt("#o-per")) === "١" && await shown('[data-st="reps:-1"]'), "the plan's settings: one new page a day, with its own rows");
await press("perDay:-1");
ok((await txt("#o-per")) === "نصف", "one step down: half a page");
await press("perDay:-1");
ok((await txt("#o-per")) === "موقوف" && !(await shown('[data-st="reps:-1"]')) && !(await shown("#o-how")) && !(await shown("#o-talqin")) && !(await shown("#o-tnew")), "another step: «موقوف», and what is only about the new page is put away");
await press("perDay:-1");
ok((await txt("#o-per")) === "موقوف", "it does not go below zero");
await p.click("#hz-save"); await p.waitForTimeout(600);
let pl = await plan();
ok(pl.perDay === 0 && pl.day.newPages.length === 0 && pl.day.nearDone.join() === "581" && pl.day.farDone.join() === "562", "saved: no new page today, and what was reviewed stays ticked");
ok((await txt("#sheet-title")) === "ورد الحفظ" && !(await p.evaluate(() => [...document.querySelectorAll("#sheet-body .wpart .wp-t b")].some((x) => x.textContent === "الجديد"))) && (await p.evaluate(() => [...document.querySelectorAll("#sheet-body .wpart .wp-t b")].map((x) => x.textContent).join())) === "الجوار,المراجعة", "the wird's sheet: الجوار and المراجعة, no الجديد");
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400);
ok(/أنجزت/.test(await txt('.wcard[data-f="hifz"], [data-f="hifz"]')), "الأوراد: the wird's card counts the review alone: " + (await txt('[data-f="hifz"]')).slice(0, 60));
// 2. the three at zero: not saved
await edit();
ok((await txt("#o-per")) === "موقوف", "opened again: الجديد is still «موقوف»");
await press("near:-1", 4); await press("far:-1", 6);
ok((await txt("#o-near")) === "موقوف" && (await txt("#o-far")) === "موقوفة", "الجوار and المراجعة down to zero too");
await p.click("#hz-save"); await p.waitForTimeout(500);
pl = await plan();
ok(/كلها موقوفة/.test(await txt("#toast")) && pl.near === 3 && pl.far === 5 && (await txt("#sheet-title")) !== "ورد الحفظ", "all three at zero: said so and not saved: " + (await txt("#toast")).slice(0, 70));
// 3. المراجعة by days, down to zero; الجديد back up
await press("near:1", 2);
await p.click('#farby [data-v="days"]'); await p.waitForTimeout(200);
await press("farDays:-1", 130);
ok((await txt("#o-far")) === "موقوفة" && /المراجعة موقوفة/.test(await txt("#far-note")), "by days: down to «موقوفة»: " + (await txt("#far-note")));
await press("perDay:1");
ok((await txt("#o-per")) === "نصف" && await shown('[data-st="reps:-1"]'), "الجديد up from zero: half a page, and its rows are back");
await press("perDay:1");
ok((await txt("#o-per")) === "١", "then one page");
await p.click("#hz-save"); await p.waitForTimeout(600);
pl = await plan();
ok(pl.perDay === 1 && pl.near === 2 && pl.farBy === "days" && pl.farDays === 0 && pl.day.farPages.length <= 1 && pl.day.newPages.join() === "582", `saved: one new page again (582), الجوار two, no المراجعة beyond what was read today: ${JSON.stringify({ far: pl.day.farPages, new: pl.day.newPages })}`);
ok((await p.evaluate(() => [...document.querySelectorAll("#sheet-body .wpart .wp-t b")].map((x) => x.textContent).join())).startsWith("الجديد,الجوار"), "the wird's sheet has الجديد and الجوار again");
// 4. by juz, down to zero
await edit();
await p.evaluate(() => document.getElementById("o-byjuz").click()); await p.waitForTimeout(200);
await press("juzN:-1", 5);
ok((await txt("#o-juzn")) === "موقوفة" && /المراجعة موقوفة/.test(await txt("#far-note")), "by juz: down to «موقوفة»");
await p.click("#hz-save"); await p.waitForTimeout(600);
pl = await plan();
ok(pl.farBy === "juz" && pl.farJuz === 0, "saved");
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
