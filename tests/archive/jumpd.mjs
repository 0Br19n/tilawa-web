import { chromium } from "playwright-core";
const [wav, secs] = [process.argv[2], +process.argv[3]];
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/${wav}.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.addInitScript(() => { localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
const toasts = []; await p.exposeFunction("logT", t => toasts.push(t));
await p.evaluate(() => new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => n.textContent && window.logT(n.textContent)))).observe(document.getElementById("toast"), { childList: true }));
await p.click("#mic");
const t0 = Date.now(); let chip = new Set();
while (Date.now() - t0 < secs * 1000) { chip.add(await p.textContent("#live-txt").catch(()=>"")); await p.waitForTimeout(1000); }
console.log(JSON.stringify(await p.evaluate(() => (window.__dbg||[]).filter((x,i,a)=>i==0||x!==a[i-1])))); const held = await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"));
const marks = await p.evaluate(() => [...document.querySelectorAll("#pager .m")].map(e => e.dataset.k + ":" + [...e.classList].filter(c => !["w","m","said","cur"].includes(c)).join(",")));
const page = await p.evaluate(() => document.querySelector("#w-meta")?.textContent);
console.log(wav, "| toasts:", JSON.stringify(toasts), "\n chip states:", JSON.stringify([...chip].filter(Boolean)), "\n held at end:", held, "| marks:", [...new Set(marks.map(m=>m.split(":").slice(0,2).join(":")+" "+m.split(":").pop()))].join(" ; "));
await b.close();
