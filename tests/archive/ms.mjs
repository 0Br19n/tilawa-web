import { chromium } from "playwright-core";
const kind = process.argv[2] ?? "madina";
const b = await chromium.launch({ executablePath: process.env.CH, proxy: { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1" } });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true });
const p = await ctx.newPage();
p.on("pageerror", e => console.log("pageerror:", e.message));
p.on("console", m => { if (m.type() === "warning" || m.type() === "error") console.log("console:", m.text().slice(0, 200)); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1000);
await p.evaluate(([k, th]) => { localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ mushaf: k, theme: th })); }, [kind, process.env.TH ?? "light"]);
await p.reload(); await p.waitForTimeout(5000);
await p.screenshot({ path: `ms-${kind}-1.png` });
for (const pg of [2, 3, 50, 187, 604]) {
  await p.evaluate((pg) => { const el = document.getElementById("pager"); el.scrollTo({ left: -(pg - 1) * el.clientWidth }); }, pg);
  await p.waitForTimeout(3500);
  await p.screenshot({ path: `ms-${kind}-${pg}.png` });
}
console.log("ready:", await p.locator(".qpc.ready").count(), "not ready:", await p.locator(".qpc:not(.ready)").count());
await b.close();
