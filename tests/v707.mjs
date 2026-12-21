import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH });
let fail = 0; const ok = (c, m) => { console.log((c ? "ok  " : "FAIL ") + m); if (!c) fail++; };
for (const scheme of ["light", "dark"]) {
const ctx = await b.newContext({ viewport: { width: 360, height: 780 }, deviceScaleFactor: 2, colorScheme: scheme }); const p = await ctx.newPage();
await p.addInitScript((scheme) => {
  window.Shell = { night: () => scheme === "dark", theme() {}, setReminders() {}, takeOpen: () => "" };
  if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1");
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  const mem = []; for (let x = 560; x <= 604; x++) mem.push(x);
  localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: 604, startBy: "surah", dir: -1, perDay: 1, reps: 5, near: 5, far: 20, memorized: mem, cursor: 559, lastRev: {}, method: "page", day: { key, newPages: [559], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
  localStorage.setItem("tasmee.sessions", JSON.stringify([{ id: "a", start: Date.now() - 3600000, ms: 600000, mode: "free", kind: "tasmee", ayahs: [5900, 5901], mistakes: [{ s: 78, a: 2, w: 1, cls: "wrong_word", text: "x" }] }]));
}, scheme);
await p.goto("http://127.0.0.1:8766/", { waitUntil: "load" }); await p.waitForTimeout(3000);
// dock label
// (7.28: the button is «وضع القراءة», «القراءة» where the screen is narrow)
const lbl = await p.evaluate(() => [...document.querySelectorAll("#pron span")].filter((x) => x.offsetParent).map((x) => x.textContent).join("|"));
ok(lbl === (await p.evaluate(() => innerWidth < 380) ? "القراءة" : "وضع القراءة"), scheme + " dock says " + lbl);
const fits = await p.evaluate(() => [...document.querySelectorAll("#dock .dk, nav .dk")].every((d) => { const sp = [...d.querySelectorAll("span")].find((x) => x.offsetParent); return !sp || sp.scrollWidth <= d.clientWidth + 1; }));
ok(fits, "dock labels fit their buttons");
await p.screenshot({ path: `/tmp/dock-${scheme}.png`, clip: { x: 0, y: 690, width: 360, height: 90 } });
await p.evaluate(() => localStorage.setItem("tasmee.pronAsked", "1")); await p.click("#pron"); await p.waitForTimeout(300); await p.click('#sheet [data-md="pron"]'); await p.waitForTimeout(150); await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(400);
ok((await p.getAttribute("#pron", "aria-pressed")) === "true" && (await p.textContent("#mode-tag")) === "تجويد", "التجويد turned on in «وضع القراءة»: the button is lit and the microphone says so");
await p.screenshot({ path: `/tmp/dock2-${scheme}.png`, clip: { x: 0, y: 690, width: 360, height: 90 } });
await p.click("#pron"); await p.waitForTimeout(300); await p.click('#sheet [data-md="pron"]'); await p.waitForTimeout(150); await p.evaluate(() => document.getElementById("sheet-x").click()); await p.waitForTimeout(400);
// map
await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="map"]'); await p.waitForTimeout(400);
ok(await p.isVisible("#map"), "map open");
await p.click('#map [data-page="582"]'); await p.waitForTimeout(500);
ok(await p.isVisible("#map") && await p.evaluate(() => document.querySelector('#map [data-juz="30"]').classList.contains("open")), "a tap on a small square opens its juz, does not leave");
const h = await p.evaluate(() => document.querySelector('#map [data-page="582"]').getBoundingClientRect().height);
ok(h >= 40, "open squares are finger sized: " + h);
await p.screenshot({ path: `/tmp/map-${scheme}.png` });
await p.click('#map [data-page="570"]'); await p.waitForTimeout(400);
ok(await p.evaluate(() => document.querySelectorAll("#map .jrow.open").length === 1 && document.querySelector('#map [data-juz="29"]').classList.contains("open")), "another juz: only one open");
await p.click('#map [data-juz="29"] .jn'); await p.waitForTimeout(200);
ok(await p.evaluate(() => !document.querySelector("#map .jrow.open")), "its number closes it");
await p.click('#map [data-juz="30"] .jn'); await p.waitForTimeout(400); await p.click('#map [data-page="600"]'); await p.waitForTimeout(600);
ok(!(await p.isVisible("#map")) && await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.page")) === 600), "a tap on an open page goes to it");
// downloads
await p.click('[data-open="settings"]'); await p.waitForTimeout(400); await p.click("#dl-open"); await p.waitForTimeout(600);
const t = await p.evaluate(() => [...document.querySelectorAll(".rec-row small")].map((e) => e.textContent));
ok(t.length === 10 && t.every((x) => /قرابة .* جيجا/.test(x)), "each reciter shows its size: " + t[0] + " | " + t[1]);
await p.evaluate(() => document.querySelector(".rec-row").scrollIntoView()); await p.screenshot({ path: `/tmp/dl-${scheme}.png` });
await ctx.close(); }
console.log(fail ? "FAILED " + fail : "ALL OK"); await b.close();
