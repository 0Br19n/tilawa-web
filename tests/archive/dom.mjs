import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
await p.addInitScript(() => { localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
await p.click("[data-open=hifzhub]"); await p.waitForTimeout(400);
await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="hifz"]'); await p.waitForTimeout(500);
console.log(await p.evaluate(() => [...document.querySelectorAll(".wz > *")].map(e => e.tagName + "." + e.className + (e.dataset.g ? "#" + e.dataset.g : "") + (e.tagName === "DIV" ? ":" + e.textContent.slice(0, 30) : "")).join("\n")));
await b.close();
