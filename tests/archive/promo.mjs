import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, proxy: { server: process.env.HTTPS_PROXY, bypass: "127.0.0.1" } });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, ignoreHTTPSErrors: true });
const p = await ctx.newPage();
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(800);
const setup = async (o) => { await p.evaluate((o) => { localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify(o.s)); localStorage.setItem("tasmee.page", String(o.page)); }, o); await p.reload(); await p.waitForTimeout(3500); };
// 1: reciting with the veil: words said, current word, one mistake
await setup({ s: { theme: "dark", veil: true }, page: 50 });
await p.evaluate(() => {
  const ws = [...document.querySelectorAll('.slide[data-p="50"] .w')];
  ws.slice(0, 46).forEach((w) => w.classList.add("said"));
  ws[46].classList.add("said", "cur"); ws[30].classList.add("m", "wrong_word");
  document.body.classList.add("live"); document.getElementById("live-chip")?.removeAttribute("hidden");
});
await p.screenshot({ path: "promo-live.png" });
// 2: printed madina mushaf, light
await setup({ s: { theme: "light", mushaf: "madina" }, page: 3 }); await p.waitForTimeout(3000);
await p.screenshot({ path: "promo-madina.png" });
// 3: hifz plan
await setup({ s: { theme: "dark" }, page: 582 });
await p.click('[data-open="hifzhub"]'); await p.click('[data-f="hifz"]'); await p.selectOption("#su", "78"); await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(600);
await p.evaluate(() => document.querySelector("#toast").innerHTML = "");
await p.screenshot({ path: "promo-hifz.png" });
// 4: tajweed dark
await setup({ s: { theme: "dark", mushaf: "tajweed" }, page: 582 }); await p.waitForTimeout(3000);
await p.screenshot({ path: "promo-tajweed.png" });
await b.close();
