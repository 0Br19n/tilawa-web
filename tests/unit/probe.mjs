// probes of the plan logic as it is in 6.38 (or, with NEW=1, as it is now)
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v2/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D } = await import(process.env.NEW ? "./bundle.mjs" : "./bundle638.mjs");
await D.loadData();
let now = new Date(2026, 11, 1, 10).getTime(); Date.now = () => now; const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
const nextDay = () => (now += 86400000);
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const base = { reps: 1, near: 5, far: 10, before: 0, perDay: 1 };
// the way «المحفوظ» adds pages before a plan (6.38: unshift, one page at a time, ascending)
const record = (pgs) => { const p = H.loadPlan(); for (const pg of pgs) if (!p.memorized.includes(pg)) p.memorized.unshift(pg); H.savePlan(p); };

// P1: forwards, pages 1–100 recorded, start at the first page not memorized
reset(); record(span(1, 100));
let p = H.setupPlan({ ...base, dir: 1, start: 101 });
console.log("P1 forwards, 1–100 recorded → الجوار:", H.nearPages(p).join(","), "| new:", p.day.newPages.join(","));
// P2: backwards, الزمر→الناس recorded (458–604), start at ص
reset(); record(span(458, 604));
p = H.setupPlan({ ...base, dir: -1, start: 453 });
console.log("P2 backwards, 458–604 recorded → الجوار:", H.nearPages(p).join(","), "| new:", p.day.newPages.join(","));
// P3: a memorized page taken out of what is memorized: does it come back as new?
reset(); p = H.setupPlan({ ...base, dir: 1, start: 1, near: 0, far: 0 });
for (let d = 0; d < 10; d++) { H.recordPass(H.loadPlan(), H.loadPlan().day.newPages[0]); nextDay(); H.ensureDay(H.loadPlan()); }
p = H.loadPlan(); p.memorized = p.memorized.filter((x) => x !== 4); H.savePlan(p);
const given = [];
for (let d = 0; d < 4; d++) { nextDay(); p = H.ensureDay(H.loadPlan()); given.push(p.day.newPages.join("+")); for (const pg of p.day.newPages) H.recordPass(H.loadPlan(), pg); }
console.log("P3 page 4 taken out after ten days → the next days' new pages:", given.join(" , "));
// P4: start in the middle forwards: what happens at the end of the mushaf
reset(); p = H.setupPlan({ ...base, dir: 1, start: 603, near: 0, far: 0 });
const g4 = [];
for (let d = 0; d < 5; d++) { p = H.ensureDay(H.loadPlan()); g4.push(p.day.newPages.join("+") || "—"); for (const pg of p.day.newPages) H.recordPass(H.loadPlan(), pg); nextDay(); }
console.log("P4 forwards from page 603 → new pages day by day:", g4.join(" , "));
// P5: a start page that is already memorized
reset(); record(span(1, 20));
p = H.setupPlan({ ...base, dir: 1, start: 10 });
console.log("P5 start on a memorized page (10, with 1–20 memorized) → new:", p.day.newPages.join(","), "| الجوار:", H.nearPages(p).join(","));
// P6: scattered memorized ahead: new pages skip them
reset(); record([3, 4, 7]);
p = H.setupPlan({ ...base, dir: 1, start: 1, perDay: 2, near: 0, far: 0 });
const g6 = [];
for (let d = 0; d < 4; d++) { p = H.ensureDay(H.loadPlan()); g6.push(p.day.newPages.join("+")); for (const pg of p.day.newPages) H.recordPass(H.loadPlan(), pg); nextDay(); }
console.log("P6 pages 3,4,7 memorized, two a day from page 1 →", g6.join(" , "));
