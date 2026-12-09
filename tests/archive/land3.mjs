import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/norm67.wav%noloop`] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1.5, colorScheme: "dark" });
const p = await ctx.newPage(); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.page", "562"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false, mushaf: "madina" })); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(4000);
console.log("tour shown:", await p.textContent("#sheet-title").catch(() => "-"));
await p.screenshot({ path: "walk/tour.png" });
await p.click("#tour-ok"); await p.waitForTimeout(500);
await p.setViewportSize({ width: 844, height: 390 }); await p.waitForTimeout(2500);
await p.screenshot({ path: "walk/madina-wide.png" });
const tapAt = async () => { const r = await p.evaluate(() => { const g = document.getElementById("pager").getBoundingClientRect(); return [g.left + g.width / 2, g.top + g.height / 2]; }); await p.mouse.click(r[0], r[1]); await p.waitForTimeout(700); };
await tapAt(); console.log("tap → bars hidden:", await p.evaluate(() => document.body.classList.contains("bare")), "| sheet open:", await p.evaluate(() => !document.getElementById("sheet").hidden));
await p.screenshot({ path: "walk/madina-wide-bare.png" });
console.log("scrollable:", await p.evaluate(() => { const b = [...document.querySelectorAll("#pager .page.wide .pg-body.scroll")].find((x) => x.getBoundingClientRect().left >= 0 && x.getBoundingClientRect().left < innerWidth); return b ? [b.scrollHeight, b.clientHeight] : null; }));
await tapAt(); console.log("tap again → bars shown:", await p.evaluate(() => !document.body.classList.contains("bare")));
// long press a word → ayah sheet
const w = await p.evaluate(() => { const g = document.getElementById("pager").getBoundingClientRect(); const el = document.elementFromPoint(g.left + g.width / 2, g.top + 60)?.closest(".w"); if (!el) return null; const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; });
if (w) { await p.mouse.move(w[0], w[1]); await p.mouse.down(); await p.waitForTimeout(700); await p.mouse.up(); await p.waitForTimeout(600); console.log("long press → sheet:", await p.textContent("#sheet-title")); }
await p.setViewportSize({ width: 390, height: 844 }); await p.waitForTimeout(1500);
console.log("portrait again: wide pages:", await p.evaluate(() => document.querySelectorAll("#pager .page.wide").length));
console.log(errs.length ? "ERRORS: " + errs : "no errors"); await b.close();
