// 7.10: the bar below (الأوراد · إخفاء · [mic] · التجويد · الإعدادات), the first-time question of «التجويد», and past mistakes on the pages: hidden until turned on in أخطائي
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
for (const scheme of ["dark", "light"]) {
  const p = await b.newPage({ viewport: { width: 360, height: 780 }, colorScheme: scheme, deviceScaleFactor: 2 }); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((sc) => { if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: sc }));
    localStorage.setItem("tasmee.sessions", JSON.stringify([{ id: "1", start: Date.now(), ms: 60000, mode: "free", ayahs: [1, 2], mistakes: [{ s: 1, a: 2, w: 2, cls: "wrong_word", text: "لِلَّهِ" }] }])); localStorage.setItem("tasmee.wscore", JSON.stringify({ "1:2:2": 3 }));
    Object.defineProperty(navigator, "webdriver", { get: () => false }); }, scheme);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
  const dock = await p.$$eval("#dock > button", (bs) => bs.map((x) => x.innerText.trim() || "[mic]"));
  ok(dock.join(" · ") === `الأوراد · إخفاء · [mic] · ${(await p.evaluate(() => innerWidth < 380)) ? "القراءة" : "وضع القراءة"} · السماع`, "dock: " + dock.join(" · "));
  ok(!(await p.evaluate(() => document.body.classList.contains("show-heat"))), "past mistakes hidden at first");
  await p.screenshot({ path: `/tmp/s2-main-${scheme}.png` });
  // (7.28: التجويد is a switch of «وضع القراءة», which the button opens)
  await p.click("#pron"); await p.waitForTimeout(400); await p.click('#sheet [data-md="pron"]'); await p.waitForTimeout(500); await p.screenshot({ path: `/tmp/s2-ask-${scheme}.png` });
  await p.click("#ask button.primary, #ask-yes").catch(() => p.evaluate(() => [...document.querySelectorAll("#ask button")].find((x) => x.textContent.includes("شغّله"))?.click()));
  await p.waitForTimeout(400);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).pron === true && document.getElementById("pron").getAttribute("aria-pressed") === "true"), "التجويد on after the first-time question");
  await p.click('#sheet [data-md="pron"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).pron === false), "a second tap turns it off with no question");
  await p.click('#sheet [data-md="pron"]'); await p.waitForTimeout(300);
  ok(await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")).pron === true), "and on again with no question");
  await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(400);
  await p.screenshot({ path: `/tmp/s2-on-${scheme}.png` });
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="review"]'); await p.waitForTimeout(800);
  await p.click("#rv-heat"); await p.waitForTimeout(300);
  ok(await p.evaluate(() => document.body.classList.contains("show-heat") && JSON.parse(localStorage.getItem("tasmee.settings")).heat === true), "the switch in أخطائي shows them");
  await p.screenshot({ path: `/tmp/s2-rev-${scheme}.png` });
  ok(errs.length === 0, "no page errors " + errs.join(" | "));
  await p.close();
}
await b.close(); console.log(fails ? fails + " FAILED" : "all passed");
