import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("https://0br19n.github.io/tilawa-web/app/"); await p.waitForTimeout(6000);
console.log("css applied:", await p.evaluate(() => getComputedStyle(document.body).backgroundColor), "| words:", await p.locator("#pager [data-k]").count());
await p.screenshot({ path: "live.png" }); await b.close();
