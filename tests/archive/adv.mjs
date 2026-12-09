import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/skip.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
await p.click("#mic");
let shot = false;
for (let i = 0; i < 22; i++) {
  await p.waitForTimeout(2000);
  const st = await p.evaluate(() => [document.querySelector("#w-meta").textContent, document.querySelector("#live-txt").textContent, document.querySelector("#live-count").textContent].join(" | "));
  console.log((i+1)*2 + "s", st);
  if (!shot && st.includes("١ خطأ")) { await p.screenshot({ path: "live-top.png" }); shot = true; }
}
await p.screenshot({ path: "after-adv.png" });
await b.close();
