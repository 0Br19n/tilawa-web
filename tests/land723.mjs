// 7.23: a phone turned sideways: the printed pages a little smaller on a long phone (more lines), full width on a
// squarer one; the app's own text big enough to read, and the page scrolls
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const m = {};
for (const ms of ["madina", "app"]) for (const [w, h] of [[900, 415], [800, 480]]) {
  const p = await b.newPage({ viewport: { width: w, height: h } });
  await p.addInitScript((ms) => { localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "491"); localStorage.setItem("tasmee.settings", JSON.stringify({ mushaf: ms, theme: "dark" })); localStorage.setItem("tasmee.askedMadina", "1"); }, ms);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(4000);
  const r = await p.evaluate(() => {
    const body = document.elementFromPoint(innerWidth / 2, innerHeight / 3).closest(".pg-body"), vis = body.closest(".page"), H = body.clientHeight;
    const ws = [...vis.querySelectorAll(".w")].map((e) => e.getBoundingClientRect()).filter((r) => r.height > 0);
    const tops = [...new Set(ws.filter((r) => r.bottom <= body.getBoundingClientRect().bottom).map((r) => Math.round(r.top / 8)))].length;
    const fsz = parseFloat(getComputedStyle(vis.querySelector(".qlines") ?? body).fontSize);
    return { H, lines: tops, fs: Math.round(fsz), scroll: body.classList.contains("scroll"), width: Math.round(Math.max(...ws.map((r) => r.right)) - Math.min(...ws.map((r) => r.left))) };
  });
  m[`${ms}${w}`] = r; console.log(ms, `${w}×${h}`, JSON.stringify(r));
  await p.screenshot({ path: `/tmp/land_${ms}_${w}.png` });
  await p.close();
}
ok(m.madina900.fs < 52 && m.madina900.fs > 30, `printed, long phone: a little smaller than the full width (${m.madina900.fs}px, ${m.madina900.width}px wide)`);
ok(m.madina800.width > 800 * 0.85, `printed, squarer phone: full width (${m.madina800.width})`);
ok(m.app900.fs >= 30 && m.app900.scroll, `app's text, long phone: big (${m.app900.fs}px), a few lines (${m.app900.lines}), scrolls`);
ok(m.app800.fs >= 30 && m.app800.scroll, `app's text, squarer phone: big too (${m.app800.fs}px)`);
console.log(fails ? fails + " FAILED" : "all passed"); await b.close(); process.exit(fails ? 1 : 0);
