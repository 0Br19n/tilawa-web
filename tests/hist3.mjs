import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const ctx = await b.newContext({ viewport: { width: 360, height: 780 } }); const p = await ctx.newPage();
const cdp = await ctx.newCDPSession(p); await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
await p.addInitScript(() => {
  window.Shell = { night: () => true, theme() {}, setReminders() {}, takeOpen: () => "" };
  if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1");
  const ss = []; for (let k = 0; k < 400; k++) ss.push({ id: "s" + k, start: Date.now() - k * 3600000, ms: 900000, mode: "free", kind: "tasmee", ayahs: Array.from({ length: 40 }, (_, i) => 1000 + k + i), mistakes: [{ s: 2, a: 1 + (k % 200), w: 1, cls: "wrong_word", text: "x" }] });
  localStorage.setItem("tasmee.sessions", JSON.stringify(ss));
});
await p.goto("http://127.0.0.1:"+process.argv[2]+"/", { waitUntil: "load" }); await p.waitForTimeout(3500);
const r = await p.evaluate(async () => {
  const w = (n) => new Promise((r) => setTimeout(r, n)); const out = [];
  document.querySelector('[data-open="hifzhub"]').click(); await w(500);
  for (let k = 0; k < 15; k++) { const a = performance.now(); document.querySelector('[data-f="history"]').click(); out.push(Math.round(performance.now() - a)); await w(300); document.getElementById("sheet-back").click(); await w(300); }
  document.querySelector('[data-f="history"]').click(); await w(300);
  for (let k = 0; k < 15; k++) { const a = performance.now(); document.querySelectorAll("[data-hs]")[k + 2].click(); out.push("x" + Math.round(performance.now() - a)); await w(200); }
  return out;
});
const med=(a)=>a.sort((x,y)=>x-y)[a.length>>1]; console.log(process.argv[2],"first",r[0],"open-median",med(r.slice(1,15)),"expand-median",med(r.slice(15).map(x=>+x.slice(1)))); await b.close();
