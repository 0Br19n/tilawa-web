// 7.66, two readers' notes: (1) the tafsir's text can be chosen and copied; (2) full screen while reciting: the line at the top covers no word
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--overscroll-history-navigation=0", "--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const URL = process.env.U ?? "http://127.0.0.1:8766/";
const open = async (w, h, set, page = "358", touch = true) => {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, hasTouch: touch, permissions: ["microphone", "clipboard-read", "clipboard-write"] }), p = await ctx.newPage(); p.setDefaultTimeout(9000);
  p.on("pageerror", (e) => ok(false, "page error " + e.message));
  await p.addInitScript(([set, page]) => { if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); for (const [k, v] of Object.entries({ "tasmee.page": page, "tasmee.settings": JSON.stringify({ showSummary: false, ...set }), "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1" })) localStorage.setItem(k, v); }, [set, page]);
  await p.goto(URL); await p.waitForTimeout(2500); return [ctx, p];
};
// ---- (2)
for (const [nm, set] of [["app font", { mushaf: "app" }], ["madina", { mushaf: "madina" }], ["tajweed", { mushaf: "tajweed" }], ["hidden", { veil: true }], ["no mushaf", { veil: true, blind: true }]])
  for (const [w, h] of [[360, 780], [320, 640], [412, 915], [800, 360]]) {
    const [ctx, p] = await open(w, h, set);
    await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500);
    const tapBars = () => p.evaluate(() => { const s = document.body.classList.contains("bare"); return s; });
    if (set.blind) await p.evaluate(() => document.body.classList.add("bare")); else { await p.mouse.click(4, Math.round(h * .5)); }
    await p.waitForTimeout(700);
    if (!(await tapBars())) await p.evaluate(() => document.body.classList.add("bare")), await p.waitForTimeout(500);
    const m = () => p.evaluate(() => { const c = document.getElementById("live-chip"), r = c.getBoundingClientRect(), box = document.getElementById(document.getElementById("blind").hidden ? "pager" : "blind").getBoundingClientRect(); return { chip: r.bottom, shown: !c.hidden && getComputedStyle(c).display !== "none", top: box.top, h: box.height }; });
    const a = await m(); ok(a.shown && a.chip <= a.top, `${nm} ${w}x${h}: line ends ${a.chip}, page starts ${a.top}`);
    await p.evaluate(() => { document.getElementById("live-chip").classList.add("held"); document.getElementById("live-txt").textContent = "خطأ · أكمل من المجادلة آية ٢٢"; }); await p.waitForTimeout(250);
    const s = await m(); ok(s.chip <= s.top && s.top === a.top && s.h === a.h, `${nm} ${w}x${h}: stopped: ends ${s.chip}, page the same`);
    if (w === 360) await p.screenshot({ path: `/tmp/u766-${nm.replace(" ", "_")}.png` });
    await p.click("#mic", { force: true }).catch(() => {}); await p.evaluate(() => document.getElementById("mic").click()); 
    await ctx.close();
  }
{ // not reciting: full screen keeps the whole height
  const [ctx, p] = await open(360, 780, {}); await p.mouse.click(4, 400); await p.waitForTimeout(600);
  const t = await p.evaluate(() => [document.body.classList.contains("bare"), document.getElementById("pager").getBoundingClientRect().top]); ok(t[0] && t[1] === 0, "reading, full screen: the page from the very top " + t); await ctx.close();
}
// ---- (1)
{
  const [ctx, p] = await open(360, 780, {});
  const openAyah = async () => { const q = await p.evaluate(() => { const e = [...document.querySelectorAll("#pager .slide")].map((s) => [...s.querySelectorAll("[data-k]")]).flat().find((e) => { const r = e.getBoundingClientRect(); return r.left > 20 && r.right < innerWidth && r.top > 200 && r.top < 500; }); const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }); await p.mouse.move(...q); await p.mouse.down(); await p.waitForTimeout(800); await p.mouse.up(); await p.waitForSelector("#tf-body p:not(.note)"); await p.waitForTimeout(600); };
  await openAyah();
  await p.locator("#tf-body").scrollIntoViewIfNeeded(); await p.waitForTimeout(300);
  const us = await p.evaluate(() => [getComputedStyle(document.querySelector("#tf-body p")).userSelect, getComputedStyle(document.querySelector("#a-play")).userSelect]); ok(us[0] === "text" && us[1] === "none", "tafsir selectable, buttons not " + us);
  await p.screenshot({ path: "/tmp/u766-tafsir.png" });
  const q = await p.evaluate(() => { const r = document.querySelector("#tf-body p").getBoundingClientRect(); return [r.right - 40, r.top + 15]; });
  await p.mouse.dblclick(...q); const one = await p.evaluate(() => getSelection().toString().trim()); ok(one.length > 1, `a word chosen by hand: «${one}»`);
  const title = () => p.textContent("#sheet-title"), t0 = await title();
  const swipe = async () => { await p.evaluate((y) => { const el = document.querySelector("#tf-body p"), T = (x) => new Touch({ identifier: 1, target: el, clientX: x, clientY: y }), ev = (n, x, up) => el.dispatchEvent(new TouchEvent(n, { bubbles: true, cancelable: true, touches: up ? [] : [T(x)], changedTouches: [T(x)] })); ev("touchstart", 80); ev("touchmove", 200); ev("touchend", 280, true); }, q[1]); await p.waitForTimeout(500); };
  await swipe(); ok((await title()) === t0, "a drag while words are chosen turns no ayah");
  await p.evaluate(() => getSelection().removeAllRanges()); await swipe(); const t1 = await title(); ok(t1 !== t0, `and with none chosen it does: ${t1}`);
  await p.waitForSelector("#a-copy-tf:not([hidden])"); const shown = await p.evaluate(() => [...document.querySelectorAll("#tf-body p:not(.note)")].map((e) => e.textContent).join(""));
  await p.click("#a-copy-tf"); await p.waitForTimeout(200); const c = await p.evaluate(() => navigator.clipboard.readText());
  ok(c.replace(/\s/g, "").startsWith(shown.replace(/\s/g, "")) && /\[التفسير الميسر، سورة .+: [٠-٩]+\]$/.test(c), "whole tafsir copied: …" + c.slice(-60)); ok(!(await p.evaluate(() => document.getElementById("sheet").hidden)), "the sheet stays open");
  await p.click("#a-copy"); await p.waitForTimeout(200); ok((await p.evaluate(() => navigator.clipboard.readText())).includes("﴿"), "copying the ayah as before");
  await ctx.close();
}
await b.close(); console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
