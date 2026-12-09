import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage();
p.on("pageerror", e => console.log("pageerror:", e.message));
async function run(start, cursor, memorized, days, perDay = 1) {
  await p.goto("http://127.0.0.1:8766/"); 
  await p.evaluate(([start, cursor, memorized, perDay]) => { localStorage.clear(); localStorage.setItem("tasmee.v4","true");
    localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start, dir: -1, perDay, reps: 1, near: 0, far: 0, memorized, cursor, day: null, lastRev: {}, farPtr: 0 })); }, [start, cursor, memorized, perDay]);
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
console.log("Al-Mulk start (562), whole pages:", await run(562, 562, [], 10));
console.log("Al-Qalam start (564):", await run(564, 564, [], 6));
console.log("old plan mid Al-Mulk (cursor 563, 564 done):", await run(564, 563, [564], 6));
console.log("An-Naba start (582), whole pages:", await run(582, 582, [], 6));
console.log("Al-Mulk, half pages:", await run(562, 562, [], 7, 0.5));
await b.close();
