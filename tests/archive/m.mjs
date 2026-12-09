import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2200);
await p.screenshot({ path: "mic.png", clip: { x: 0, y: 640, width: 390, height: 204 } });
await b.close();
