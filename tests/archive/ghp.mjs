import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, proxy: { server: process.env.HTTPS_PROXY } });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, ignoreHTTPSErrors: true });
const p = await ctx.newPage();
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("https://0br19n.github.io/tilawa-web/"); await p.waitForTimeout(8000);
console.log("meta:", await p.textContent("#w-meta"), "| words:", await p.locator(".w").count(), "| splash:", await p.locator("#splash").count());
await p.screenshot({ path: "ghp.png" });
await b.close();
