// Damaged or old stored data (a mistake that points nowhere, a bookmark out of range...) must not stop a screen from opening: node corrupt.mjs
import { chromium } from "playwright-core";
const cases = {
  badMistake: { "tasmee.sessions": [{ id: "1", start: Date.now(), ms: 60000, mode: "free", ayahs: [8, 9], mistakes: [{ s: 2, a: 999, w: 1, cls: "wrong" }, { s: 0, a: 1, w: 1, cls: "wrong" }] }] },
  noWord: { "tasmee.sessions": [{ id: "1", start: Date.now(), ms: 60000, mode: "free", ayahs: [8], mistakes: [{ s: 2, a: 3, cls: "wrong" }] }] },
  badBookmark: { "tasmee.bookmarks": [7000, 0, 8] },
  badWscore: { "tasmee.wscore": { "999:1:1": 3, "2:3:x": 2 } },
  badPage: { "tasmee.page": 0 },
  badSimilar: { "tasmee.similar": { "abc": 1, "9999": [1] } },
};
let bad = 0;
const b = await chromium.launch({ executablePath: process.env.CH });
for (const [name, data] of Object.entries(cases)) {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } }); const errs = [];
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript((d) => { if (sessionStorage.x) return; sessionStorage.x = 1; localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v)); }, data);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
  const open = async (f) => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(200); await p.click('[data-open="hifzhub"]').catch(() => {}); await p.waitForTimeout(300); await p.click(`[data-f="${f}"]`).catch((e) => errs.push("no " + f)); await p.waitForTimeout(700); };
  for (const f of ["history", "review", "map"]) await open(f);
  await p.click("#search-btn, [data-open=index]").catch(() => {}); await p.waitForTimeout(500);
  const log = await p.evaluate(() => localStorage.getItem("tasmee.errlog"));
  if (errs.length || log) bad++;
  console.log(name, errs.length ? errs : "ok", log ?? "");
  await p.close();
}
await b.close();
console.log(bad ? `${bad} FAILED` : "all passed");
