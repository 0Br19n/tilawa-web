import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.evaluate(() => { localStorage.clear(); localStorage.setItem("tasmee.v4","true"); }); await p.reload(); await p.waitForTimeout(2000);
const open = async () => { await p.evaluate(() => localStorage.removeItem("tasmee.hifz")); await p.reload(); await p.waitForTimeout(1500); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); };
const plus = async (n) => { for (let i = 0; i < n; i++) await p.click('[data-st="before:1"]'); };
// forward from page 300: max 299
await open(); await p.click('#sby button[data-v="page"]'); await p.fill("#pg", "300"); await p.waitForTimeout(100);
await plus(3); console.log("fwd 300 +3:", await p.textContent("#o-before"), "|", await p.textContent("#before-note"));
await p.evaluate(() => { document.querySelector('[data-st="before:1"]').click(); }); 
// set huge then check clamp by switching to a near start
await p.fill("#pg", "3"); await p.waitForTimeout(100); await plus(5); console.log("fwd 3 +more:", await p.textContent("#o-before"), "|", await p.textContent("#before-note"));
// backward from An-Nas (surah 114): nothing before
await p.click('#sby button[data-v="surah"]'); await p.click('[data-k="dir"] button[data-v="-1"]'); await p.selectOption("#su", "114"); await p.waitForTimeout(100); await plus(2);
console.log("back An-Nas:", await p.textContent("#o-before"), "|", await p.textContent("#before-note"));
// backward from Al-Mulk (67): before = pages of surahs 68..114
await p.selectOption("#su", "67"); await p.waitForTimeout(100); await plus(3); console.log("back Mulk +3:", await p.textContent("#o-before"), "|", await p.textContent("#before-note"));
// scattered: Al-Kahf + pages 1-2, start backward from Al-Mulk with 3 before
await p.click("#scat summary"); await p.check('[data-su="18"]'); await p.fill("#sc-a", "1"); await p.fill("#sc-b", "2"); await p.click("#sc-add"); await p.waitForTimeout(100);
console.log("scattered:", await p.textContent("#scat-sum"), "|", await p.textContent("#sc-ranges"));
await p.screenshot({ path: "scat.png", fullPage: false });
await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(500);
let pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
console.log("memorized:", pl.memorized.length, pl.memorized.slice(0, 5).join(","), "... today:", pl.day.newPages.join(","));
// forward plan from page 1 with pages 3-4 scattered: new should be 1,2,5
await open(); await p.click('#sby button[data-v="page"]'); await p.fill("#pg", "1"); await p.click("#scat summary"); await p.fill("#sc-a", "2"); await p.fill("#sc-b", "3"); await p.click("#sc-add"); await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(400);
const seq = [];
for (let d = 0; d < 4; d++) { pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz"))); seq.push(pl.day.newPages.join("+")); await p.evaluate(() => { const pl = JSON.parse(localStorage.getItem("tasmee.hifz")); for (const g of pl.day.newPages) pl.day.reps[g] = 99; pl.day.key = "old"; localStorage.setItem("tasmee.hifz", JSON.stringify(pl)); }); await p.reload(); await p.waitForTimeout(1200); }
console.log("forward with 2-3 memorized, new pages:", seq.join(" "));
await b.close();
