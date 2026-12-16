// 7.26: the ayah's sheet swiped to the next ayah or the one before; «كرّر هذه الآية» asks how many times, on the same
// count the player's bar then shows
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true });
const p = await ctx.newPage(); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.page", "462"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); });
await p.route(/\.mp3$/, (r) => r.abort());
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const title = () => p.textContent("#sheet-title");
await p.evaluate(() => document.querySelector('#pager [data-k="39:45:0"]')?.click()); await p.waitForTimeout(500);
if (!/٤٥/.test(await title())) await p.evaluate(() => window.ayahSheetOf?.(39, 45));
ok(/الزمر.*٤٥|٤٥/.test(await title()), "the sheet of ayah 45: " + await title());
const swipe = (dx) => p.evaluate((dx) => {
  const el = document.querySelector(".ayah-view"), r = el.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
  const t = (cx) => new Touch({ identifier: 1, target: el, clientX: cx, clientY: y });
  el.dispatchEvent(new TouchEvent("touchstart", { touches: [t(x)], changedTouches: [t(x)], bubbles: true }));
  el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [t(x + dx)], bubbles: true }));
}, dx);
await swipe(140); await p.waitForTimeout(400);
ok(/٤٦/.test(await title()) && (await p.locator(".ay-swipe.from-next").count()) === 1, "swiped (finger to the right): the next ayah, sliding in: " + await title());
await swipe(-140); await swipe(-140); await p.waitForTimeout(400);
ok(/٤٤/.test(await title()), "swiped back twice: the ayah before: " + await title());
await p.evaluate(() => { const el = document.querySelector(".ayah-view"), r = el.getBoundingClientRect(); const t = (x, y) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y }); el.dispatchEvent(new TouchEvent("touchstart", { touches: [t(200, r.top)], changedTouches: [t(200, r.top)], bubbles: true })); el.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [t(250, r.top + 200)], bubbles: true })); });
await p.waitForTimeout(300);
ok(/٤٤/.test(await title()), "a scroll down is not a swipe");
// «كرّر هذه الآية»
await p.click("#a-rep"); await p.waitForTimeout(300);
ok(/كرّر هذه الآية/.test(await title()) && (await p.locator("#ar-r").count()) === 1, "«كرّر هذه الآية» asks how many times");
ok((await p.textContent("#ar-o")).trim() === "٣ مرات", "once is no repeating: three is offered: " + await p.textContent("#ar-o"));
await p.click("#sheet-back"); await p.waitForTimeout(300);
ok(await p.evaluate(() => (JSON.parse(localStorage.getItem("tasmee.settings")).repeat ?? 1) === 1) && (await p.textContent("#pl-rep")).trim() === "×١", "backed out: the count is as it was");
await p.click("#a-rep"); await p.waitForTimeout(300);
for (let i = 0; i < 4; i++) await p.click("#ar-p");
ok((await p.textContent("#ar-o")).trim() === "٧ مرات", "seven: " + await p.textContent("#ar-o"));
await p.click("#ar-go"); await p.waitForTimeout(500);
await p.evaluate(() => { document.getElementById("player").hidden = false; });
ok((await p.textContent("#pl-rep")).trim() === "×٧", "the player's bar shows the same count: " + await p.textContent("#pl-rep"));
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
