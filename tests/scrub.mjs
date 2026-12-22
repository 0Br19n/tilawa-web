import { chromium } from "playwright-core";
import fs from "fs"; import { execFileSync } from "child_process";
const b = await chromium.launch({ executablePath: process.env.CH });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: "dark" });
const p = await ctx.newPage(); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const cache = "/tmp/qpcfonts";
await p.route("https://verses.quran.foundation/**", async (r) => { const u = r.request().url(), f = cache + "/" + u.replace(/[^a-z0-9.]+/gi, "_"); if (!fs.existsSync(f)) execFileSync("curl", ["-s", "--max-time", "30", "-o", f, u]); await r.fulfill({ body: fs.readFileSync(f), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); });
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "467"); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const cur = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.page") ?? "0"));
const foot = () => p.evaluate(() => { const s = [...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5); return s?.querySelector(".pg-foot")?.innerText.replace(/\s+/g, " "); });
console.log("      corners:", await foot());
await p.screenshot({ path: "/tmp/s1.png" });
ok(!(await p.locator("#w-meta").count()), "no page/juz line under the surah name");
const vis = (sel) => p.locator(`#pager .slide:has(.page) >> nth=0`).count();
// page strip
const fb = async (k) => p.evaluate((k) => { const s = [...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5); s.querySelector(`[data-scrub="${k}"]`).click(); }, k);
await fb("page"); await p.waitForTimeout(500);
ok(!(await p.evaluate(() => document.getElementById("scrub").hidden)), "a tap on the page number opens the strip");
console.log("      head:", await p.evaluate(() => document.querySelector(".sc-head").innerText.replace(/\s+/g, " ")));
await p.screenshot({ path: "/tmp/s2.png" });
// drag the strip 5 items further (RTL: to the left = negative)
await p.evaluate(() => { const s = document.getElementById("sc-strip"); s.scrollLeft = s.scrollLeft - 5 * 64; }); await p.waitForTimeout(900);
ok((await cur()) === 472, "moving the strip five on goes to page 472: " + await cur());
console.log("      head:", await p.evaluate(() => document.querySelector(".sc-head").innerText.replace(/\s+/g, " ")));
await p.click(".sc-back", { position: { x: 30, y: 200 } }); await p.waitForTimeout(300);
ok(await p.evaluate(() => document.getElementById("scrub").hidden), "a tap outside closes it");
// juz strip
await fb("juz"); await p.waitForTimeout(500);
await p.evaluate(() => { const s = document.getElementById("sc-strip"); s.scrollLeft = s.scrollLeft - 2 * 64; }); await p.waitForFunction(() => localStorage.getItem("tasmee.page") === "502", null, { timeout: 4000 }).catch(() => {}); await p.waitForTimeout(300);
ok((await cur()) === 502, "juz 24 → juz 26 starts on page 502: " + await cur());
await p.screenshot({ path: "/tmp/s3.png" });
await p.click(".sc-back", { position: { x: 30, y: 200 } });
// rub strip
await fb("rub"); await p.waitForTimeout(500);
const before = await p.evaluate(() => document.getElementById("sc-now").textContent);
await p.evaluate(() => { const s = document.getElementById("sc-strip"); s.scrollLeft = s.scrollLeft - 64; }); await p.waitForTimeout(900);
console.log("      rub:", before, "→", await p.evaluate(() => document.getElementById("sc-now").textContent), "page", await cur());
await p.screenshot({ path: "/tmp/s4.png" });
await p.click(".sc-back", { position: { x: 30, y: 200 } });
// the bottom text line stays clear of the microphone
const clear = await p.evaluate(() => { const s = [...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5); const ws = [...s.querySelectorAll(".w")]; const last = Math.max(...ws.map((w) => w.getBoundingClientRect().bottom)); const mic = document.getElementById("mic").getBoundingClientRect().top; return { last, mic }; });
ok(clear.last <= clear.mic + 2, "text ends above the microphone: " + JSON.stringify(clear));
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
