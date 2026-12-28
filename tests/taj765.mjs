// 7.65: the tajweed mushaf's letters are coloured as in the printed one («بعضها ملوّن لون في المصحف وعندك لون ثاني»)
import { chromium } from "playwright-core"; import assert from "assert";
const b = await chromium.launch({ executablePath: process.env.CH });
const open = async (page, set = {}, theme = "light") => { const p = await (await b.newContext({ viewport: { width: 420, height: 900 }, deviceScaleFactor: 3 })).newPage(); p.errs = []; p.on("pageerror", (e) => p.errs.push(e.message));
  await p.addInitScript(([page, set, theme]) => { if (!localStorage.getItem("tasmee.settings")) for (const [k, v] of Object.entries({ "tasmee.page": page, "tasmee.settings": { showSummary: false, mushaf: "tajweed", theme, ...set }, "tasmee.v4": true, "tasmee.tour": 1, "tasmee.tjKey": 1 })) localStorage.setItem(k, JSON.stringify(v)); }, [page, set, theme]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForFunction((n) => document.querySelector(".page.ready .qlines .w"), 0, { timeout: 30000 }).catch(() => {}); await p.waitForTimeout(1500); return p; };
/** the colours a word shows: "blue", "sky", "orange", … (strong pixels only) */
const seen = async (p, k) => { const r = await p.evaluate((k) => { const e = document.querySelector(`.w[data-k="${k}"]`).getBoundingClientRect(); return { x: e.x, y: e.y, width: e.width, height: e.height }; }, k);
  const png = (await p.screenshot({ clip: r })).toString("base64");
  return p.evaluate(async (png) => { const i = new Image(); i.src = "data:image/png;base64," + png; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d"); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data;
    const T = { ink: [26, 34, 32], blue: [31, 74, 133], sky: [34, 114, 208], orange: [233, 113, 47], cumin: [160, 118, 40], green: [47, 110, 72], grey: [140, 143, 147], red: [232, 50, 58], err: [192, 57, 43] }, n = {};
    for (let j = 0; j < d.length; j += 4) for (const t in T) if (Math.abs(d[j] - T[t][0]) + Math.abs(d[j + 1] - T[t][1]) + Math.abs(d[j + 2] - T[t][2]) < 14) n[t] = (n[t] ?? 0) + 1;
    return Object.keys(n).filter((t) => n[t] > (t === "grey" ? 60 : 12)).sort().join(","); }, png); };
let p = await open(562);
const words = await p.evaluate(() => [...document.querySelectorAll(".page.ready .w[data-k^='67:']")].filter((e) => { const r = e.getBoundingClientRect(); return r.x > 0 && r.right < 420; }).map((e) => e.dataset.k)); const got = {};
for (const k of words) got[k] = await seen(p, k);
const txt = JSON.parse(await (await fetch("http://127.0.0.1:8766/v1/words-v3.json")).text()).a.map((x) => x.split("|")); const t = (k) => { const [s, a, w] = k.split(":"); return txt.find((x) => x[0] === s && x[1] === a)[2].split(" ")[w - 1]; };
const is = (w, c) => { const ks = words.filter((k) => t(k).normalize("NFC") === w.normalize("NFC")); assert(ks.length, "no " + w); for (const k of ks) assert.equal(got[k], c, `${k} ${w}`); };
is("خَلَقَ", "ink"); is("ٱللَّهُ", "ink"); is("ٱلۡغَيۡظِ", "ink"); is("ٱلۡمَوۡتَ", "ink"); is("ٱلۡبَصَرَ", "blue,ink"); is("ٱلۡغَفُورُ", "blue,ink,orange"); is("قَدِيرٌ", "ink,orange"); is("وَٱلۡحَيَوٰةَ", "cumin,grey,ink"); is("سَبۡعَ", "ink,sky"); is("رَبَّهُم", "blue,green,ink"); is("تَبَٰرَكَ", "blue,cumin,ink");
console.log("1 page 562 as printed: heavy ra alone is blue, wasl black, no stop colours at a waqf mark");
const two = await p.evaluate(() => { const e = [...document.querySelectorAll(".w.two")].filter((x) => x.getBoundingClientRect().x > 0 && x.getBoundingClientRect().right < 420); return [e.length, e.every((x) => x.querySelectorAll(":scope > .tj").length === 2 && x.textContent.length <= 2)]; }); assert(two[0] > 3 && two[1]); console.log("2 two-colour words are two parts, and the text is written once", two[0]);
assert.equal(await p.evaluate(() => document.querySelectorAll(".ql.qb.own .two, .ql.qb.own span").length > 3), true); console.log("3 the basmala has its colours");
// a mistake, hidden words
await p.evaluate(() => { document.querySelector('.w[data-k="67:3:14"]').classList.add("m", "wrong_word"); [...document.querySelectorAll(".w.two")].find((x) => x.getBoundingClientRect().x > 0 && x.getBoundingClientRect().right < 420).classList.add("m", "wrong_word"); });
const tk = await p.evaluate(() => document.querySelectorAll(".w.two.m")[0].dataset.k); await p.waitForTimeout(600); const e = await seen(p, tk); assert(e.includes("err") && e.includes("blue") && !e.includes("ink"), e); console.log("4 a mistake: red ink, the ra still blue", e);
await p.evaluate(() => document.body.classList.add("veiled")); await p.waitForTimeout(500);
assert.equal(await p.evaluate(() => getComputedStyle([...document.querySelectorAll(".w.two")].find((x) => !x.classList.contains("m"))).filter.startsWith("blur")), true); await p.screenshot({ path: "/tmp/taj-veil.png" }); console.log("5 hidden: both parts are blurred with the word");
assert.deepEqual(p.errs, []); await p.close();
// chosen from the settings, and the other colour sets
p = await open(50, { mushaf: "madina" }); assert.equal(await p.evaluate(() => document.querySelectorAll(".tj, .t1").length), 0); await p.close();
for (const s of ["soft", "bold"]) { p = await open(562, { tjScheme: s }, "dark"); const c = await p.evaluate(() => document.getElementById("tj-palettes").textContent.includes("--tj-d-ta7")); assert(c); await p.screenshot({ path: `/tmp/taj-${s}.png` }); assert.deepEqual(p.errs, []); await p.close(); } console.log("6 Madina is untouched; the soft and bold sets work");
await b.close(); console.log("taj765 ok");
