import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(1500);
await p.evaluate(() => { localStorage.setItem("tasmee.wscore", JSON.stringify({ "1:2:1": 3, "1:2:2": 1, "1:3:1": 5, "1:6:2": 2, "1:7:4": 4 })); const s = JSON.parse(localStorage.getItem("tasmee.settings") || "{}"); s.heat = true; s.veil = false; localStorage.setItem("tasmee.settings", JSON.stringify(s)); });
await p.reload(); await p.waitForTimeout(2500);
await p.screenshot({ path: "heat3.png", clip: { x: 0, y: 0, width: 390, height: 700 } });
await b.close();
