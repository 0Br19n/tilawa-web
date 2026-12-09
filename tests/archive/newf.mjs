// the four additions: تابع من هنا, map editing, اختبرني, the new-version notice
import { chromium } from "playwright-core";
const wav = process.argv[2] || "mvstay";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/${wav}.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.setDefaultTimeout(5000);
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
await p.addInitScript(() => { if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
const toasts = []; await p.exposeFunction("logT", (t) => toasts.push(t));
await p.evaluate(() => new MutationObserver((ms) => ms.forEach((m) => m.addedNodes.forEach((n) => n.textContent && window.logT(n.textContent)))).observe(document.getElementById("toast"), { childList: true }));
const mode = process.argv[3] || "gohere";
if (mode === "gohere") {
  await p.click("#mic");
  let pressed = false;
  for (let t = 0; t < 70; t++) {
    await p.waitForTimeout(1000);
    const held = await p.evaluate(() => document.getElementById("live-chip").classList.contains("held"));
    if (held && !pressed) { await p.waitForTimeout(1500); const vis = await p.isVisible("#go-here"); await p.screenshot({ path: "walk/held.png" }); await p.click(process.env.VIA_TOAST ? "#toast [data-gohere]" : "#go-here"); pressed = true; console.log(`t=${t} held → pressed «تابع من هنا» (visible=${vis})`); }
  }
  const st = await p.evaluate(() => ({ held: document.getElementById("live-chip").classList.contains("held"), txt: document.getElementById("live-txt").textContent, page: document.querySelector("#w-meta")?.textContent, said36: [...document.querySelectorAll("#pager .said")].map((e) => e.dataset.k).filter((k) => k.startsWith("36:")).length, marks: [...document.querySelectorAll("#pager .m")].map((e) => e.dataset.k + "=" + [...e.classList].pop()) }));
  console.log("after:", JSON.stringify(st));
  await p.click("#mic"); await p.waitForTimeout(2500);
  console.log("saved mistakes:", await p.evaluate(() => JSON.stringify((JSON.parse(localStorage.getItem("tasmee.sessions") || "[]").at(-1) || {}).mistakes)));
}
if (mode === "map") {
  await p.evaluate(() => localStorage.setItem("tasmee.hifz", "null"));
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="hifz"]'); await p.waitForTimeout(400); await (async () => { for (let i = 0; i < 6 && await p.locator("#hz-save").isHidden(); i++) { await p.click("#wz-next"); await p.waitForTimeout(150); } })(); await p.click("#hz-save"); await p.waitForTimeout(400);
  await p.click("#hz-map"); await p.waitForTimeout(400);
  const n0 = await p.textContent("#mp-n");
  await p.click("#mp-edit");
  await p.click('#map [data-page="300"]'); await p.click('#map [data-page="301"]'); await p.click('#map [data-page="301"]'); await p.click('#map [data-page="1"]');
  await p.screenshot({ path: "walk/map-edit.png" });
  const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
  console.log("map edit: count", n0, "→", await p.textContent("#mp-n"), "| memorized", JSON.stringify(pl.memorized), "| today", pl.day.newPages, "| still on sheet:", await p.isVisible("#map"));
  await p.click("#mp-edit"); await p.click('#map [data-page="300"]'); await p.waitForTimeout(400);
  console.log("not editing: tap goes to page →", await p.isVisible("#map").catch(() => false) ? "still sheet" : "closed");
}
if (mode === "quiz") {
  await p.evaluate(() => localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 562, dir: 1, perDay: 1, reps: 1, near: 0, far: 0, memorized: [562], cursor: 563, lastRev: {}, day: null })));
  await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="quiz"]'); await p.waitForTimeout(6000);
  const st = await p.evaluate(() => ({ veiled: document.body.classList.contains("veiled"), live: document.body.classList.contains("live"), hints: [...document.querySelectorAll("#pager .hint")].map((e) => e.dataset.k), page: document.querySelector("#pager .page")?.closest("[data-p]")?.dataset.p }));
  console.log("quiz:", JSON.stringify(st), "| toast:", toasts.at(-1));
  await p.screenshot({ path: "walk/quiz.png" });
  await p.click("#mic");
}
if (mode === "version") { await p.waitForTimeout(16000); console.log("checked:", await p.evaluate(() => localStorage.getItem("tasmee.verCheck"))); console.log("version toast:", toasts.filter((t) => t.includes("نسخة")), "| button:", await p.isVisible("#ver-go")); }
console.log(errs.length ? "ERRORS: " + errs.join(" | ") : "no errors");
await b.close();
