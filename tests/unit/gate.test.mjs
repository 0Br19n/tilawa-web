globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v2/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D } = await import("./bundle.mjs");
await D.loadData();
let now = new Date(2026, 11, 1, 10).getTime(); const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
const nextDay = (n = 1) => (now += 86400000 * n);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; now = new Date(2026, 11, 1, 10).getTime(); };
const pass = (pg, n = 1) => { for (let i = 0; i < n; i++) H.recordPass(H.loadPlan(), pg); };
const day = () => H.ensureDay(H.loadPlan()).day;
const reviewAll = () => { const p = H.ensureDay(H.loadPlan()); for (const x of [...H.nearPages(p), ...p.day.farPages]) pass(x); };
// 20 pages memorized before page 21; near 3, far 2, 1 page a day, 2 repetitions
const base = { dir: 1, start: 21, perDay: 1, reps: 2, near: 3, far: 2, before: 20 };

// G1: the rule off (the default): new comes the next day whatever the review
reset(); H.setupPlan({ ...base });
ok(day().newPages.join() === "21", "G1 day one: page 21");
pass(21, 2); nextDay();
ok(day().newPages.join() === "22" && !day().heldPages?.length, "G1 rule off: review skipped, still page 22 the next day");

// G2: the rule on, new finished, review skipped → next day no new, page 22 held; the review is done → 22 appears
reset(); H.setupPlan({ ...base, gate: true });
ok(H.loadPlan().gate === true, "G2 the setting is saved");
ok(day().newPages.join() === "21", "G2 day one is not held (nothing owed before it)");
pass(21, 2); nextDay();
let d = day();
ok(d.newPages.length === 0 && d.heldPages.join() === "22", `G2 next day: new held (${d.heldPages})`);
ok(H.loadPlan().memorized.includes(21), "G2 page 21 was memorized all the same");
ok(H.summaryLine(H.loadPlan()).includes("الجديد بعد المراجعة"), "G2 summary: " + H.summaryLine(H.loadPlan()));
const near = H.nearPages(H.loadPlan());
ok(near[0] === 21, `G2 الجوار holds yesterday's page: ${near}`);
const tot = H.dayProgress(H.loadPlan()).total;
const p0 = H.loadPlan(); pass(H.nearPages(p0)[0]);
ok(day().newPages.length === 0, "G2 one review page done: still held");
reviewAll();
d = day();
ok(d.newPages.join() === "22" && !d.heldPages.length, `G2 review done the same day → new appears: ${d.newPages}`);
ok(H.dayProgress(H.loadPlan()).total === tot + 2, "G2 the day's total grows by the new page's repetitions");
pass(22, 2); reviewAll(); nextDay();
ok(day().newPages.join() === "23", "G2 everything done → normal next day");

// G3: new NOT finished and review skipped → the begun page stays (with its count), nothing new added
reset(); H.setupPlan({ ...base, gate: true });
pass(21, 1); nextDay();
d = day();
ok(d.newPages.join() === "21" && d.reps[21] === 1 && !d.heldPages?.length, "G3 a begun page is kept, not held");

// G4: an untouched carried page (0 repetitions) and review skipped → it is held
reset(); H.setupPlan({ ...base, gate: true }); nextDay();
d = day();
ok(d.newPages.length === 0 && d.heldPages.join() === "21", "G4 page given but never started: held");
nextDay(3);
d = day();
ok(d.heldPages.join() === "21" && d.newPages.length === 0, "G4 days missed: still the same page, held, nothing lost");
reviewAll();
ok(day().newPages.join() === "21", "G4 review done → page 21 back");

// G5: turning the rule off in the settings releases a held page at once
reset(); H.setupPlan({ ...base, gate: true }); pass(21, 2); nextDay(); day();
H.setupPlan({ ...base, gate: false }, H.loadPlan());
d = H.loadPlan().day;
ok(d.newPages.join() === "22" && !d.heldPages.length, "G5 rule turned off: held page released");

// G6: the rule on, review set to nothing at all → never holds
reset(); H.setupPlan({ ...base, gate: true, near: 0, far: 0 }); pass(21, 2); nextDay();
ok(day().newPages.join() === "22", "G6 no review in the plan: nothing to wait for");

// G7: half pages
reset(); H.setupPlan({ ...base, gate: true, perDay: 0.5 });
d = day(); const pg = d.newPages[0];
ok(d.half === 1, `G7 day one: first half of ${pg}`);
pass(pg, 2); nextDay(); d = day();
ok(d.newPages.length === 0 && d.heldPages.join() === String(pg) && d.half === 2, "G7 second half held after skipped review");
reviewAll(); d = day();
ok(d.newPages.join() === String(pg) && d.half === 2, "G7 review done → second half");
pass(pg, 2); reviewAll(); nextDay(); d = day();
ok(d.newPages.length === 1 && d.newPages[0] === pg + 1 && H.loadPlan().memorized.includes(pg), `G7 page ${pg} memorized, next page ${d.newPages}`);

// G8: editing the plan amount on a held day keeps it held
reset(); H.setupPlan({ ...base, gate: true }); pass(21, 2); nextDay(); day();
H.setupPlan({ ...base, gate: true, perDay: 2 }, H.loadPlan());
d = H.loadPlan().day;
ok(d.newPages.length === 0 && d.heldPages.join() === "22,23", `G8 changed to 2 pages a day on a held day: still held (${d.heldPages})`);
reviewAll();
ok(day().newPages.join() === "22,23", "G8 released together");

// G9: the backup/sanitizer keeps held pages
const raw = JSON.parse(store["tasmee.hifz"]); raw.day.heldPages = [5, 9999, "x"]; store["tasmee.hifz"] = JSON.stringify(raw);
ok(H.loadPlan().day.heldPages.join() === "5", "G9 damaged held list cleaned");

console.log(fails ? `${fails} FAILED` : "all passed");
