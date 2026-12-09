import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage();
p.on("pageerror", e => console.log("pageerror:", e.message));
async function run(start, cursor, memorized, days, perDay = 1, DIR = -1) {
  await p.goto("http://127.0.0.1:8766/"); 
  await p.evaluate(([start, cursor, memorized, perDay, DIR]) => { localStorage.clear(); localStorage.setItem("tasmee.v4","true");
    localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start, dir: DIR, perDay, reps: 1, near: 0, far: 0, memorized, cursor, day: null, lastRev: {}, farPtr: 0 })); }, [start, cursor, memorized, perDay, DIR]);
  const seq = [];
  for (let d = 0; d < days; d++) {
    await p.reload(); await p.waitForTimeout(1500);
    const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
    if (!pl.day) { seq.push("noday"); break; }
    seq.push(pl.day.newPages.join("+") + (pl.day.half ? "h" + pl.day.half : ""));
    await p.evaluate(() => { const pl = JSON.parse(localStorage.getItem("tasmee.hifz")); for (const g of pl.day.newPages) pl.day.reps[g] = 99; pl.day.key = "old"; localStorage.setItem("tasmee.hifz", JSON.stringify(pl)); });
  }
  return seq.join(" ");
}
console.log("forward from 1:", await run(1, 1, [], 5, 1, 1));
console.log("forward from 600:", await run(600, 600, [], 6, 1, 1));
await b.close();
