import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/norm67.wav%noloop`] });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, colorScheme: "dark", hasTouch: false });
const p = await ctx.newPage(); p.setDefaultTimeout(6000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => {
  window.__rem = []; window.Shell = { night: () => true, theme() {}, setReminders: (j, a) => window.__rem.push([JSON.parse(j), a]), takeOpen: () => window.__open || "" };
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true");
  localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = []; for (let i = 500; i <= 604; i++) mem.push(i);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 499, dir: -1, perDay: 1, reps: 3, near: 5, far: 10, memorized: mem, cursor: 499, lastRev: {}, day: null, reminder: { on: true, h: 21, m: 15 } }));
});
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
const toasts = []; await p.exposeFunction("logT", (t) => toasts.push(t));
await p.evaluate(() => new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.textContent && window.logT(n.textContent)))).observe(document.getElementById("toast"), { childList: true }));
// 1. bars
await p.goto("http://127.0.0.1:8766/#"); await p.waitForTimeout(2500);
await p.evaluate(() => document.querySelector("#pager .slide[data-p='562']") && 0);
await p.click("#mic"); await p.waitForTimeout(9000);
const bare1 = await p.evaluate(() => [document.body.classList.contains("bare"), document.getElementById("pager").getBoundingClientRect().height]);
await p.screenshot({ path: "walk/land-bare.png" });
await p.mouse.click(10, 200); await p.waitForTimeout(500);
const bare2 = await p.evaluate(() => document.body.classList.contains("bare"));
// 2. long press on a word while live
const cur = await p.evaluate(() => { const r = document.getElementById("pager").getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return el?.closest(".slide")?.dataset.p; });
const box = await p.locator(`#pager .slide[data-p="${cur}"] .w`).nth(12).boundingBox();
await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(400);
const afterTap = await p.evaluate(() => document.querySelectorAll("#pager .m.manual").length);
await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up(); await p.waitForTimeout(400);
const afterLong = await p.evaluate(() => document.querySelectorAll("#pager .m.manual").length);
await p.waitForTimeout(4500); const bare3 = await p.evaluate(() => document.body.classList.contains("bare"));
await p.click("#mic").catch(async () => { await p.mouse.click(10, 200); await p.waitForTimeout(400); await p.click("#mic"); });
await p.waitForTimeout(2000);
console.log("bars hidden while reciting:", bare1, "| tap shows:", !bare2, "| hidden again later:", bare3, "| after stop:", await p.evaluate(() => document.body.classList.contains("bare")));
console.log("tap marks:", afterTap, "| long press marks:", afterLong, "| toasts:", toasts.filter((t) => /مطوّل|سُجّل/.test(t)));
// 3. review by days
await p.setViewportSize({ width: 390, height: 844 });
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400);
console.log("plan sheet review:", await p.evaluate(() => [...document.querySelectorAll("#sheet h3")].map((h) => h.textContent).find((t) => t.includes("المراجعة"))));
await p.click("#hz-edit"); await p.waitForTimeout(400);
await p.click('#farby [data-v="days"]'); console.log("days 7:", await p.textContent("#o-far"), "|", await p.textContent("#far-note"));
await p.click('[data-st^="far"][data-st$=":-1"]'); console.log("days 6:", await p.textContent("#o-far"), "|", await p.textContent("#far-note"));
await p.screenshot({ path: "walk/farby.png" });
await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(500);
const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
console.log("saved:", pl.farBy, pl.farDays, "| review today:", pl.day.farPages.length, "pages | header:", await p.evaluate(() => [...document.querySelectorAll("#sheet h3")].map((h) => h.textContent).find((t) => t.includes("المراجعة"))));
// 4. reminders
await p.click("#sheet-x"); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400);
console.log("hub reminder row:", await p.textContent('[data-f="rem"] small'));
await p.click('[data-f="rem"]'); await p.waitForTimeout(400);
await p.click("#rem-add"); await p.waitForTimeout(200);
const cards = p.locator(".rem-card");
await cards.nth(1).locator('[data-f="kind"]').selectOption("quiz");
await cards.nth(1).locator('[data-d="5"]').click(); await cards.nth(1).locator('[data-d="6"]').click();
await cards.nth(1).locator('[data-f="t"]').fill("06:45"); await cards.nth(1).locator('[data-f="t"]').dispatchEvent("change");
await p.screenshot({ path: "walk/rems.png" });
const last = await p.evaluate(() => window.__rem.at(-1));
console.log("sent to phone:", JSON.stringify(last[0].items), "| info keys:", Object.keys(last[0].info), "| day:", last[0].day);
console.log("stored:", await p.evaluate(() => localStorage.getItem("tasmee.reminders")));
// 5. open from a notification
await p.click("#sheet-x"); await p.waitForTimeout(300);
await p.evaluate(() => { window.__open = "khatm"; window.onOpenFrom(); }); await p.waitForTimeout(500);
console.log("open khatm →", await p.textContent("#sheet-title"));
console.log(errs.length ? "ERRORS: " + errs.join(" | ") : "no errors");
await b.close();
