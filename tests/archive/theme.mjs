import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
for (const [scheme, night] of [["dark", null], ["light", null], ["light", true], ["dark", false]]) {
  const c = await b.newContext({ colorScheme: scheme }); const p = await c.newPage();
  if (night !== null) await p.addInitScript(n => { window.Shell = { night: () => n, theme() {} }; }, night);
  await p.addInitScript(() => { localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "auto" })); });
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1200);
  console.log(`browser=${scheme} phoneNight=${night} →`, await p.evaluate(() => document.documentElement.dataset.theme));
  await c.close();
}
await b.close();
