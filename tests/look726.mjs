// 7.26: المظهر — a sheet of its own: night/day, the shade of each background, the app's colour, the bar's order
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
const p = await b.newPage({ viewport: { width: 390, height: 844 } }); p.setDefaultTimeout(8000);
const errs = []; p.on("pageerror", e => errs.push(e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.page", "50"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ theme: "dark", accent: "zzz", dock: ["x", "veil"], nightBg: 7 })); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const css = (v) => p.evaluate((v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim(), v);
const ds = () => p.evaluate(() => ({ ...document.documentElement.dataset }));
const saved = () => p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.settings")));
const xs = () => p.evaluate(() => ["hifzhub", "veil", "mic", "pron", "listen"].map((k) => Math.round((document.getElementById(k) ?? document.querySelector(`#dock [data-open="${k}"]`)).getBoundingClientRect().left)));
let d = await ds();
ok(d.accent === "gold" && d.nbg === "deep" && d.dbg === "cream", "damaged choices fall back to the usual look: " + JSON.stringify(d));
const x0 = await xs();
ok(x0[0] > x0[1] && x0[1] > x0[2] && x0[2] > x0[3] && x0[3] > x0[4], "the bar in its usual order: " + x0);
await p.click('#top [data-open="settings"]'); await p.waitForTimeout(400);
ok(await p.locator("#look-open").isVisible() && (await p.locator('[data-seg="accent"]').count()) === 0, "the settings have a row «المظهر» (no hidden fold)");
await p.click("#look-open"); await p.waitForTimeout(300);
ok((await p.textContent("#sheet-title")) === "المظهر", "it opens its own sheet");
await p.screenshot({ path: "/tmp/look-dark.png" });
await p.click('[data-lk="accent"] [data-v="teal"]'); await p.waitForTimeout(150);
ok((await ds()).accent === "teal" && (await css("--gilt")) === "#56C7D4" && (await saved()).accent === "teal", "the app's colour changes at once: " + await css("--gilt"));
await p.click('[data-lk="nightBg"] [data-v="black"]'); await p.waitForTimeout(150);
ok((await css("--paper")) === "#000000" && (await p.getAttribute('meta[name="theme-color"]', "content")) === "#000000", "a night background: the page and the phone's bars follow");
ok(await p.evaluate(() => getComputedStyle(document.body).backgroundColor === "rgb(0, 0, 0)"), "…and the page behind is that colour");
await p.click('[data-lk="dayBg"] [data-v="sepia"]'); await p.waitForTimeout(150);
ok((await css("--paper")) === "#000000" && (await saved()).dayBg === "sepia", "a day background chosen at night is kept for the day");
await p.click('[data-lk="theme"] [data-v="light"]'); await p.waitForTimeout(150);
ok((await css("--paper")) === "#F4EBD6" && (await css("--gilt")) === "#0A6C7E" && (await css("--mic-ink")) === "#FFFFFF", "by day: its background, and the colour's deep tone: " + await css("--gilt"));
await p.screenshot({ path: "/tmp/look-light.png" });
// the bar's order
await p.evaluate(() => document.querySelector('[data-lk="dock"]').scrollIntoView());
await p.click('[data-lk="dock"] [data-v="hifzhub"]'); await p.waitForTimeout(150);
ok(/يتبادل مكانه مع «الأوراد»/.test(await p.textContent("#lk-dock-note")), "one tapped: the line says to tap the other");
await p.click('[data-lk="dock"] [data-v="listen"]'); await p.waitForTimeout(200);
const x1 = await xs();
ok(x1[0] === x0[4] && x1[4] === x0[0] && x1[2] === x0[2] && x1[1] === x0[1], "the two change places, the microphone stays: " + x1);
await p.screenshot({ path: "/tmp/look-dock.png" });
await p.reload(); await p.waitForTimeout(2500);
ok(JSON.stringify(await xs()) === JSON.stringify(x1) && (await css("--paper")) === "#F4EBD6", "kept after the app is opened again");
ok(await p.evaluate(() => { const e = document.querySelector('#dock [data-open="listen"]'); e.click(); return true; }) && /خيارات الاستماع/.test(await p.textContent("#sheet-title")), "a moved button still does its work");
await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(300);
// reset, with undo
await p.click('#top [data-open="settings"]'); await p.waitForTimeout(400); await p.click("#look-open"); await p.waitForTimeout(300);
await p.evaluate(() => document.getElementById("lk-reset").scrollIntoView()); await p.click("#lk-reset"); await p.waitForTimeout(250);
d = await ds();
ok(d.accent === "gold" && d.dbg === "cream" && JSON.stringify(await xs()) === JSON.stringify(x0) && d.theme === "light", "«رجّع المظهر الأصلي»: colours, backgrounds and the bar; night or day stays");
await p.click("#toast .undo"); await p.waitForTimeout(250);
ok((await ds()).accent === "teal" && JSON.stringify(await xs()) === JSON.stringify(x1), "«تراجع» brings the choices back");
// every colour on every background can be read (contrast), by night and by day
const low = await p.evaluate(async () => {
  const S = JSON.parse(localStorage.getItem("tasmee.settings"));
  const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((q, r) => r - q); return (x + 0.05) / (y + 0.05); };
  const de = document.documentElement, v = (n) => getComputedStyle(de).getPropertyValue(n).trim(), out = [];
  for (const th of ["dark", "light"]) for (const bg of th === "dark" ? ["deep", "black", "charcoal", "navy", "brown", "slate"] : ["cream", "white", "sepia", "gray", "mint", "sky"]) for (const ac of ["gold", "green", "teal", "blue", "violet", "rose", "copper", "silver"]) {
    de.dataset.theme = th; de.dataset[th === "dark" ? "nbg" : "dbg"] = bg; de.dataset.accent = ac;
    const t = [["gilt/paper", cr(v("--gilt"), v("--paper")), 4.5], ["gilt/sheet", cr(v("--gilt"), v("--sheet")), 4.5], ["ink/paper", cr(v("--ink"), v("--paper")), 7], ["ink/tile", cr(v("--ink"), v("--tile")), 7], ["micink/fill", cr(v("--mic-ink"), v("--gilt-fill")), 4.5]];
    for (const [n, c, min] of t) if (c < min) out.push(`${th} ${bg} ${ac} ${n} ${c.toFixed(2)}`);
  }
  void S; return out;
});
ok(low.length === 0, "96 looks: every colour reads on every background" + (low.length ? ": " + low.slice(0, 6).join(" | ") : ""));
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
