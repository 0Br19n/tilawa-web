import { chromium } from "playwright-core";
const [wav, secs, shot] = process.argv.slice(2);
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${wav}%noloop`,"--autoplay-policy=no-user-gesture-required"] });
const p = await b.newPage({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2 });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.goto("http://localhost:8765/");
await p.selectOption("#surah", "1"); await p.fill("#from","1"); await p.fill("#to","7");
await p.click(process.env.BTN||"#btn-start");
await p.waitForSelector("#v-rec:not([hidden]), #v-error:not([hidden])", { timeout: 120000 });
for (let i=0;i<Number(secs)/5;i++){ await p.waitForTimeout(5000); console.log(i*5+5, await p.textContent("#pos-state"), await p.textContent("#count")); }
await p.screenshot({ path: shot+"-live.png" });
await p.click("#btn-stop"); await p.waitForTimeout(2500);
console.log("SUMMARY:", (await p.textContent("#summary")).replace(/\s+/g," "));
await p.screenshot({ path: shot+".png", fullPage: true });
await b.close();
