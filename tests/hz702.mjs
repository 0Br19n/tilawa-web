import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await (await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 1.5, hasTouch: true })).newPage(); p.setDefaultTimeout(6000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  Object.defineProperty(navigator, "webdriver", { get: () => false }); // as a reader sees it: folds closed
  window.Shell = { night: () => true, theme() {}, setReminders() {}, takeOpen: () => "", takeDone: () => "" };
  if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.tour", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = []; for (let x = 553; x <= 604; x++) mem.push(x);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 10, memorized: mem, cursor: 552, lastRev: {}, method: "page", gate: false, test: { new: true, near: "quiz", far: "tasmee", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 }, day: { key, newPages: [552], reps: { 552: 2 }, nearDone: [], farPages: [562, 563, 564], farDone: [562, 563, 564] } }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2600);
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(350); await p.click('[data-f="hifz"]'); await p.waitForTimeout(500);
await p.screenshot({ path: "/tmp/hz1.png" });
const cards = await p.$$eval(".wpart", (c) => c.map((x) => x.querySelector(".wp-top").innerText.replace(/\n/g, " | ") + " ⟶ " + x.querySelector("details.wp-more > summary span").innerText)); console.log(cards.join("\n"));
await p.locator(".wpart").nth(0).locator("details.wp-more > summary").click(); await p.waitForTimeout(300); await p.screenshot({ path: "/tmp/hz2.png" }); await p.locator(".wpart").nth(1).locator("details.wp-more > summary").click(); await p.waitForTimeout(300);
await p.evaluate(() => (document.getElementById("sheet-body").scrollTop = 600)); await p.waitForTimeout(200); await p.screenshot({ path: "/tmp/hz3.png" });
// «أتممت» on الجوار: reading only, its quiz stays
await p.evaluate(() => (document.getElementById("sheet-body").scrollTop = 0)); await p.click('[data-done3="near"]'); await p.waitForTimeout(300); console.log("ask:", (await p.textContent("#ask")).slice(0, 60)); await p.click('#ask [data-a="yes"]'); await p.waitForTimeout(500);
console.log((await p.$$eval(".wpart", (c) => c.map((x) => x.querySelector(".wp-top").innerText.replace(/\n/g, " | ") + " ⟶ " + x.querySelector("details.wp-more > summary span").innerText))).join("\n"));
console.log(errs.length ? "PAGE ERRORS " + errs.join(" | ") : "no page errors");
await b.close();
