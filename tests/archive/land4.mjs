import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const ctx = await b.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 1.5, colorScheme: "dark" });
const p = await ctx.newPage();
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "562"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, mushaf: "madina" })); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(4000);
const st = () => p.evaluate(() => [...document.querySelectorAll("#pager .page.qpc")].map((x) => x.closest(".slide").dataset.p + (x.classList.contains("wide") ? "W" : "") + (x.classList.contains("ready") ? "" : "-")).join(" "));
console.log("landscape:", await st());
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(2000);
console.log("portrait:", await st());
console.log(await p.evaluate(() => { const s = document.querySelector('#pager .slide[data-p="562"]'); return [s.clientWidth, s.clientHeight, document.getElementById("pager").clientWidth, innerWidth]; }));
await p.evaluate(() => dispatchEvent(new Event("resize"))); await p.waitForTimeout(800);
console.log("after manual resize:", await st());
const w = await p.evaluate(() => { const g = document.getElementById("pager").getBoundingClientRect(); for (let y = g.top + 20; y < g.bottom; y += 15) { const el = document.elementFromPoint(g.left + g.width / 2, y)?.closest(".w"); if (el) { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, el.dataset.k]; } } return null; });
console.log("word:", w);
if (w) { await p.mouse.move(w[0], w[1]); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up(); await p.waitForTimeout(600); console.log("long press → sheet:", await p.evaluate(() => document.getElementById("sheet").hidden ? "closed" : document.getElementById("sheet-title").textContent)); }
await b.close();
