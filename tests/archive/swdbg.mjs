import { chromium } from "playwright-core";
import fs from "fs";
const use = (d) => { try { fs.unlinkSync("/tmp/site_cur"); } catch {} fs.symlinkSync(d, "/tmp/site_cur"); };
const b = await chromium.launch({ executablePath: process.env.CH });
const c = await b.newContext(); const p = await c.newPage();
p.on("console", (m) => console.log("  console:", m.text().slice(0, 160)));
use("/tmp/siteA"); await p.goto("http://localhost:8771/"); await p.waitForTimeout(8000);
console.log("A caches:", await p.evaluate(() => caches.keys()));
use("/tmp/siteB"); await p.reload(); await p.waitForTimeout(3000);
console.log(await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); try { await r.update(); } catch (e) { return "update failed: " + e.message; } return JSON.stringify({ installing: r.installing?.state, waiting: r.waiting?.state, active: r.active?.state, script: r.active?.scriptURL }); }));
for (let i = 0; i < 6; i++) { await p.waitForTimeout(4000); console.log(await p.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return JSON.stringify({ installing: r.installing?.state, waiting: r.waiting?.state, active: r.active?.state, caches: await caches.keys() }); })); }
await b.close();
