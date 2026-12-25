globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { hifz: H, khatm: K, data: D } = await import("./bundle.mjs");
await D.loadData();
let now = new Date(2026, 11, 1, 10).getTime(); Date.now = () => now; const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
const nextDay = () => (now += 86400000);
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
const base = { dir: 1, reps: 1, near: 3, far: 2, before: 0 };
const pass = (pg, n = 1) => { for (let i = 0; i < n; i++) H.recordPass(H.loadPlan(), pg); };

// T1: whole pages → half pages with two unfinished pages: neither is lost
reset(); let p = H.setupPlan({ ...base, start: 1, perDay: 3 });
ok(p.day.newPages.join() === "1,2,3", "T1 day one gives 1,2,3");
pass(1);
p = H.setupPlan({ ...base, start: 1, perDay: 0.5 }, H.loadPlan());
ok(p.day.newPages.join() === "1,2,3", "T1 today is kept once something was recited");
const seq = [];
for (let d = 0; d < 7; d++) { nextDay(); p = H.ensureDay(H.loadPlan()); seq.push(`${p.day.newPages[0]}h${p.day.half}`); pass(p.day.newPages[0]); }
console.log("      halves:", seq.join(" "));
ok(seq.join(" ").startsWith("2h1 2h2 3h1 3h2 4h1"), "T1 pages 2 then 3 come as halves (3 is not skipped)");
ok(H.loadPlan().memorized.join() === "1,2,3,4", "T1 memorized in order: " + H.loadPlan().memorized);

// T2: changing where the plan starts keeps the page finished today
reset(); p = H.setupPlan({ ...base, start: 1, perDay: 1 }); pass(1);
p = H.setupPlan({ ...base, start: 50, perDay: 1 }, H.loadPlan());
ok(p.memorized.includes(1), "T2 page finished today is memorized after the start moved");
ok(p.day.newPages.join() === "50", "T2 today's new page is the new start: " + p.day.newPages);
// ...and an unfinished one is simply dropped
reset(); p = H.setupPlan({ ...base, start: 1, perDay: 1, reps: 3 }); pass(1);
p = H.setupPlan({ ...base, start: 50, perDay: 1, reps: 3 }, H.loadPlan());
ok(!p.memorized.includes(1) && p.day.newPages.join() === "50", "T2 an unfinished page is not counted as memorized");

// T3: what was reviewed today stays ticked when the amounts change
reset(); p = H.setupPlan({ ...base, start: 11, perDay: 1, before: 10, near: 3, far: 2 });
const near0 = H.nearPages(p), far0 = p.day.farPages;
pass(near0[0]); pass(far0[0]);
p = H.setupPlan({ ...base, start: 11, perDay: 1, before: 0, near: 4, far: 3 }, H.loadPlan());
ok(p.day.nearDone.includes(near0[0]), `T3 near tick kept (near ${near0} → ${H.nearPages(p)})`);
ok(p.day.farDone.includes(far0[0]) && p.day.farPages.includes(far0[0]), `T3 far tick kept (far ${far0} → ${p.day.farPages})`);
ok(p.day.farPages.length === 3, "T3 the review grew to 3 pages");
p = H.setupPlan({ ...base, start: 11, perDay: 2, before: 0, near: 4, far: 3 }, H.loadPlan());
ok(p.day.newPages.join() === "11,12" && p.day.nearDone.includes(near0[0]) && p.day.farDone.includes(far0[0]), "T3 ticks survive rebuilding today with two new pages: " + JSON.stringify(p.day));

// T4: memorized from elsewhere goes to the review, not الجوار
reset(); p = H.setupPlan({ ...base, start: 300, perDay: 1, before: 3, extra: [1, 2, 50, 298] });
ok(p.memorized.join() === "1,2,50,297,298,299", "T4 order: scattered first, then the pages before the start: " + p.memorized);
ok(H.nearPages(p).join() === "299,298,297", "T4 الجوار is the pages next to the start: " + H.nearPages(p));
p = H.setupPlan({ ...base, start: 300, perDay: 1, before: 0, extra: [10, 11, 300] }, H.loadPlan());
ok([...p.memorized].sort((x, y) => x - y).join() === "1,2,10,11,50,297,298,299,300" && p.memorized.slice(-3).join() === "297,298,299", "T4 added later: the oldest; today's page, said to be memorized, is memorized: " + p.memorized);
// (7.27: الجوار is the memorized pages just before the new one, by where they are: 300, now memorized, is next to 301)
ok(H.nearPages(p).join() === "300,299,298", "T4 الجوار is the pages before the new one: " + H.nearPages(p));
ok(p.day.newPages.join() === "301", "T4 the next page takes the place of today's: " + p.day.newPages);
// the new pages skip what is memorized
reset(); p = H.setupPlan({ ...base, start: 1, perDay: 2, extra: [2, 3] });
ok(p.day.newPages.join() === "1,4", "T4 new pages skip the scattered ones: " + p.day.newPages);

// T5: the reminder's text for the next day does not touch the plan
reset(); p = H.setupPlan({ ...base, start: 5, perDay: 1, reps: 2 });
let before = JSON.stringify(H.loadPlan());
let nx = H.nextDaySummary(H.loadPlan());
ok(JSON.stringify(H.loadPlan()) === before, "T5 nextDaySummary leaves the saved plan alone");
ok(/صفحة ٥/.test(nx), "T5 unfinished page 5 carries to the next day: " + nx);
pass(5, 2); nx = H.nextDaySummary(H.loadPlan());
ok(/صفحة ٦/.test(nx) && /الجوار/.test(nx), "T5 after finishing page 5 the next day is page 6 with الجوار: " + nx);
ok(H.loadPlan().day.newPages.join() === "5", "T5 today still shows page 5");

// T6: a damaged saved plan loads without breaking
store["tasmee.hifz"] = JSON.stringify({ enabled: 1, memorized: "x", perDay: -2, reps: "many", day: { key: 3 }, dir: 7, cursor: 99999, lastRev: null, reminder: { on: "yes", h: 99 } });
p = H.loadPlan();
ok(Array.isArray(p.memorized) && p.perDay === 1 && p.dir === 1 && p.day === null && p.cursor === 604 && p.reminder.h === 23 && typeof p.lastRev === "object", "T6 cleaned: " + JSON.stringify({ perDay: p.perDay, reps: p.reps, cursor: p.cursor, rem: p.reminder }));
p = H.ensureDay(p); ok(!!p.day, "T6 the cleaned plan rolls to today");
store["tasmee.hifz"] = "{broken"; ok(H.loadPlan().enabled === false, "T6 unreadable plan → no plan");
const a = H.loadPlan(), b2 = H.loadPlan(); a.memorized.push(5); a.reminder.on = true;
ok(b2.memorized.length === 0 && H.loadPlan().reminder.on === false && H.DEFAULT_PLAN.memorized.length === 0, "T6 loaded plans do not share arrays with the defaults");

// T7: backwards from الملك, then the settings sheet saved unchanged: the order holds
reset(); p = H.setupPlan({ ...base, start: 562, dir: -1, perDay: 1 });
const order = [];
for (let d = 0; d < 6; d++) { order.push(p.day.newPages[0]); pass(p.day.newPages[0]); if (d === 2) H.setupPlan({ ...base, start: 562, dir: -1, perDay: 1 }, H.loadPlan()); nextDay(); p = H.ensureDay(H.loadPlan()); }
ok(order.join() === "562,563,564,560,561,558", "T7 backwards order: " + order);

// T8: khatm across the end of the mushaf
reset(); let k = K.startKhatm(20, 590);
for (let pg = 590; pg <= 604; pg++) K.khatmPass(K.loadKhatm(), pg);
k = K.loadKhatm(); const kd = K.khatmDay(K.khatmToday(k));
ok(k.done === 1 && k.pos === 1 && kd.met && kd.read === 15 && kd.goal === 15, "T8 finishing the mushaf: " + JSON.stringify({ done: k.done, pos: k.pos, ...kd }));
store["tasmee.khatm"] = JSON.stringify({ enabled: "y", perDay: 0, pos: 9999, dayStart: -4, done: "x" });
k = K.loadKhatm(); ok(k.perDay === 20 && k.pos === 604 && k.dayStart >= 1 && k.done === 0 && k.enabled === true, "T8 damaged khatm cleaned: " + JSON.stringify(k));
console.log(fails ? `\n${fails} FAILED` : "\nall passed");
