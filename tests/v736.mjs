// 7.36 (the owner, 12-22): the first opening's cards made anew: five, each a moving picture of the screen and a
// sentence; the rest is a list in the settings («التعليمات»), opened one title at a time.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const errs = [];
const ctx = await b.newContext({ viewport: { width: 360, height: 740 }, deviceScaleFactor: 2 });
const p = await ctx.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "light" })); });
await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForSelector("#tour-ov", { timeout: 20000 }); await p.waitForTimeout(500);
const titles = [];
for (let k = 0; k < 5; k++) {
  const c = await p.evaluate(() => { const card = document.querySelector(".tour-card"), tv = card.querySelector(".tv"), r = card.getBoundingClientRect(); return { t: card.querySelector("h2").textContent, len: card.querySelector("p").textContent.length, tv: !!tv && tv.getBoundingClientRect().height > 150, moving: tv ? tv.getAnimations({ subtree: true }).length : 0, fits: r.top >= 0 && r.bottom <= innerHeight && card.scrollHeight <= card.clientHeight + 1, dots: card.querySelectorAll(".tour-dots i").length, next: document.getElementById("tour-next").textContent, words: tv ? tv.querySelectorAll(".tv-w").length : 0 }; });
  titles.push(c.t);
  ok(c.tv && c.moving > 0, `card ${k + 1} «${c.t}»: a moving picture (${c.moving} movements)`);
  ok(c.len <= 100, `…one short sentence or two: ${c.len} letters`);
  ok(c.fits, "…whole on a small phone, nothing to scroll");
  ok(c.dots === 5 && c.next === (k === 4 ? "ابدأ" : "التالي"), "…five dots, and the one button: " + c.next);
  if (k !== 3) ok(c.words >= 4, "…the mushaf's own words in it: " + c.words);
  if (k === 0) await p.screenshot({ path: "/tmp/v736-light.png" });
  if (k === 1) { // a swipe back and forth
    await p.mouse.move(250, 600); await p.mouse.down(); await p.mouse.move(120, 600, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(300);
    ok((await p.textContent(".tour-card h2")) === titles[0], "a swipe goes back a card");
    await p.evaluate(() => document.querySelectorAll(".tour-dots i")[1].click()); await p.waitForTimeout(300);
    ok((await p.textContent(".tour-card h2")) === titles[1], "a dot goes to its card");
  }
  await p.click("#tour-next"); await p.waitForTimeout(300);
}
ok(new Set(titles).size === 5, "five different cards: " + titles.join(" | "));
ok((await p.locator("#tour-ov").count()) === 0, "«ابدأ» closes them");
await p.reload(); await p.waitForTimeout(3000);
ok((await p.locator("#tour-ov").count()) === 0, "not shown again at the next opening");
// the list in the settings
await p.evaluate(() => document.getElementById("ask")?.remove());
await p.evaluate(() => document.getElementById("set-top").click()); await p.waitForTimeout(400);
await p.evaluate(() => document.getElementById("tour").click()); await p.waitForTimeout(400);
ok((await p.textContent("#sheet-title")) === "التعليمات" && (await p.locator("#tour-ov").count()) === 0, "from the settings: the list, in the sheet");
const n = await p.locator("details.guide").count();
ok(n >= 10, "its titles: " + n);
await p.evaluate(() => document.querySelectorAll("details.guide summary")[0].click()); await p.waitForTimeout(200);
await p.evaluate(() => document.querySelectorAll("details.guide summary")[3].click()); await p.waitForTimeout(200);
ok((await p.locator("details.guide[open]").count()) === 1, "one title open at a time");
await p.evaluate(() => document.getElementById("tour-again").click()); await p.waitForTimeout(400);
ok((await p.locator("#tour-ov").count()) === 1 && await p.evaluate(() => document.getElementById("sheet").hidden), "«شاهد بطاقات البداية» shows the cards again");
await p.click("#tour-skip"); await p.waitForTimeout(400);
ok((await p.textContent("#sheet-title")) === "التعليمات", "…and «تخطَّ» comes back to the list");
await p.evaluate(() => document.getElementById("sheet-back").click()); await p.waitForTimeout(300);
ok((await p.textContent("#sheet-title")) === "الإعدادات", "back from the list: the settings");
console.log(errs.length ? "page errors: " + errs.slice(0, 3).join(" | ") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close();
process.exit(fails || errs.length ? 1 : 0);
