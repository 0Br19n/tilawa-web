// the opening's cards, light and dark, on a small and an ordinary phone; and each card fits with nothing covered or cut
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH }); let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
for (const [scheme, w, hh] of [["light", 360, 740], ["dark", 360, 740], ["dark", 320, 568]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: hh }, deviceScaleFactor: 2 }); const p = await ctx.newPage();
  await p.addInitScript((t) => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: t })); }, scheme);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForSelector("#tour-ov", { timeout: 20000 }); await p.waitForTimeout(600);
  for (let k = 1; k <= 5; k++) {
    await p.waitForTimeout(k === 4 ? 4200 : k === 5 ? 1900 : 3300); await p.screenshot({ path: `/tmp/tour_${scheme}${w}_${k}.png` });
    if (k === 5) { await p.waitForTimeout(3000); await p.screenshot({ path: `/tmp/tour_${scheme}${w}_6.png` }); }
    const r = await p.evaluate(() => { const c = document.querySelector(".tour-card"), tv = c.querySelector(".tv"), B = (e) => e.getBoundingClientRect(), t = B(tv), ws = [...tv.querySelectorAll(".tv-w")].map(B), o = [...tv.querySelectorAll(".tv-open, .tv-mic")].map(B); return { scroll: c.scrollHeight - c.clientHeight, out: [...ws, ...o].filter((x) => x.left < t.left || x.right > t.right || x.bottom > t.bottom || x.top < t.top).length, over: ws.filter((x) => o.some((y) => x.left < y.right - 1 && x.right > y.left + 1 && x.top + 12 < y.bottom && x.bottom - 12 > y.top)).length, lines: Math.round(c.querySelector("p").scrollHeight / parseFloat(getComputedStyle(c.querySelector("p")).lineHeight)), t: c.querySelector("h2").textContent }; });
    ok(r.scroll <= 0 && !r.out && !r.over && r.lines <= (w < 340 ? 4 : 3), `${scheme} ${w}px, ${k}. ${r.t}: ` + JSON.stringify(r));
    await p.click("#tour-next");
  }
  await ctx.close();
}
await b.close(); console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
