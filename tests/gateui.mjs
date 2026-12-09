import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: "dark" }); p.setDefaultTimeout(6000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
  localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const y = new Date(Date.now() - 86400000), key = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
  const mem = []; for (let i = 1; i <= 20; i++) mem.push(i);
  // yesterday: page 21 finished, review not done, the rule off for now
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 21, dir: 1, perDay: 1, reps: 2, near: 3, far: 2, memorized: mem, cursor: 22, lastRev: {}, day: { key, newPages: [21], reps: { 21: 2 }, nearDone: [], farPages: [1, 2], farDone: [] } }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
// turn the rule on in the plan settings (this does not hold today retroactively: the day was already built)
await p.evaluate(() => { const r = JSON.parse(localStorage.getItem("tasmee.hifz")); r.gate = false; localStorage.setItem("tasmee.hifz", JSON.stringify(r)); });
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
await p.click("#hz-edit"); await p.waitForTimeout(400);
ok(await p.locator('#o-hold [data-v="none"]').evaluate((e) => e.classList.contains("on")), "«عادي» is chosen");
await p.click('#o-hold [data-v="new"]'); await p.waitForTimeout(100);
ok(await p.locator('#o-hold [data-v="new"]').evaluate((e) => e.classList.contains("on")), "«لا جديد» chosen");
await p.locator("#o-hold").scrollIntoViewIfNeeded(); await p.screenshot({ path: "/tmp/gate-set.png" });
await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(500);
ok(JSON.parse(await p.evaluate(() => localStorage.getItem("tasmee.hifz"))).gate === true, "saved in the plan");
// now make yesterday the previous day again so today is rebuilt under the rule
await p.evaluate(() => { const r = JSON.parse(localStorage.getItem("tasmee.hifz")); const y = new Date(Date.now() - 86400000); r.day = { key: `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`, newPages: [21], reps: { 21: 2 }, nearDone: [], farPages: [1, 2], farDone: [] }; r.cursor = 22; r.memorized = r.memorized.filter((x) => x !== 21); localStorage.setItem("tasmee.hifz", JSON.stringify(r)); });
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(200);
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
const note = await p.evaluate(() => document.querySelector("#sheet .note.held")?.closest(".wpart")?.textContent ?? "");
ok(/صفحة ٢٢/.test(note), "wird screen: " + note.slice(0, 90));
await p.screenshot({ path: "/tmp/gate-wird.png" });
// tick all review chips by hand
for (let k = 0; k < 10; k++) { const t = p.locator("#sheet .pchip:not(.done) [data-tick]").first(); if (!(await t.count())) break; await p.evaluate(() => document.querySelectorAll("details.pbp").forEach((d) => (d.open = true))); await t.click(); await p.waitForTimeout(250); }
ok(await p.evaluate(() => [...document.querySelectorAll("#sheet .newcard .nc-pg")].some((e) => /٢٢/.test(e.textContent))), "after ticking the review, page 22 shows as today's new");
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
