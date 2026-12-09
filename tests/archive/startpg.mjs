import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.evaluate(() => { localStorage.clear(); localStorage.setItem("tasmee.v4","true"); }); await p.reload(); await p.waitForTimeout(2000);
async function setup(dir, pg) {
  await p.evaluate(() => localStorage.removeItem("tasmee.hifz")); await p.reload(); await p.waitForTimeout(1500);
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(600);
  if (!(await p.locator("#sby").count())) { const t = (await p.locator("#sheet button").allTextContents()).map(x=>x.trim().slice(0,30)); console.log("buttons:", t.join(" | ")); const c = p.locator("#sheet button", { hasText: "ورد" }); if (await c.count()) await c.first().click(); await p.waitForTimeout(600); }
  if (!(await p.locator("#sby").count())) { const t = (await p.locator("#sheet button").allTextContents()).map(x=>x.trim().slice(0,30)); console.log("buttons2:", t.join(" | ")); }
  await p.click('#sby button[data-v="page"]');
  await p.click(`[data-k="dir"] button[data-v="${dir}"]`);
  await p.fill("#pg", String(pg)); await p.waitForTimeout(200);
  console.log("label:", await p.textContent("#pg-su"), "| surah row hidden:", await p.locator("#row-su").isHidden());
  if (pg === 563 && dir === -1) await p.screenshot({ path: "startpg.png", fullPage: false });
  await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(800);
  const seq = [];
  for (let d = 0; d < 6; d++) {
    const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
    seq.push(pl.day.newPages.join("+"));
    await p.evaluate(() => { const pl = JSON.parse(localStorage.getItem("tasmee.hifz")); for (const g of pl.day.newPages) pl.day.reps[g] = 99; pl.day.key = "old"; localStorage.setItem("tasmee.hifz", JSON.stringify(pl)); });
    await p.reload(); await p.waitForTimeout(1300);
  }
  const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
  console.log(`dir ${dir} from page ${pg}:`, seq.join(" "), "| startBy:", pl.startBy);
}
await setup(-1, 563);
await setup(1, 300);
await setup(-1, 582);
await setup(-1, 604);
await b.close();
