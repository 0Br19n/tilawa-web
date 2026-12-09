import { chromium } from "playwright-core";
const mode = process.argv[2] || "app";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("seeded")) return; sessionStorage.setItem("seeded", "1");
  localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1");
  const mem = []; for (let pg = 582; pg <= 604; pg++) mem.push(pg);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: false, memorized: mem, lastRev: {} })); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
await p.click("[data-open=hifzhub]"); await p.waitForTimeout(400);
await p.click('[data-f="addwird"]'); await p.waitForTimeout(300); await p.click('[data-f="hifz"]'); await p.waitForTimeout(500);
const vis = async () => (await p.evaluate(() => [...document.querySelectorAll("#sheet .grp")].filter(g => !g.hidden).map(g => g.querySelector("h3").textContent + " | " + (g.querySelector(".gd")?.textContent ?? "")).join(" / ")));
console.log("step1:", await vis());
console.log("source:", (await p.textContent("#msrc").catch(() => "NONE")).replace(/\s+/g, " "), "| note:", await p.textContent("#msrc-note").catch(() => ""));
await p.screenshot({ path: "/tmp/mf1.png" });
if (mode === "new") { await p.click('#msrc [data-v="new"]'); await p.evaluate(() => { const c = document.querySelector('[data-su="67"]'); c.checked = true; c.dispatchEvent(new Event("change")); }); }
await p.click("#wz-next"); await p.waitForTimeout(300);
console.log("step2:", await vis());
await p.click('[data-k="dir"] [data-v="-1"]'); await p.waitForTimeout(200);
console.log("skip note:", await p.textContent("#skip-note"));
for (let i = 0; i < 2; i++) { await p.click("#wz-next"); await p.waitForTimeout(250); }
console.log("summary:", (await p.textContent("#wz-sum")).replace(/\s+/g, " "));
await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(800);
const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
console.log("memorized:", pl.memorized.length, "range", Math.min(...pl.memorized), "-", Math.max(...pl.memorized), "| today new:", JSON.stringify(pl.day?.newPages), "| near:", JSON.stringify(pl.day?.nearPages ?? pl.day?.near));
await b.close();
