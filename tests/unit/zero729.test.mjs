// 7.29 (the owner: «اريد اقدر في الجديدة او الجوار او المراجعة اخلي الكمية 0 صفحة»): each part of the memorization wird
// can be zero. الجديد at zero is a wird of review only; المراجعة goes to zero whichever way it is counted.
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D } = await import("./bundle.mjs");
await D.loadData();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
const mem = Array.from({ length: 20 }, (_, i) => 562 + i); // 562..581 memorized, the new pages would start at 582
const base = { dir: 1, reps: 3, near: 3, far: 5, before: 0, start: 582, extra: mem };

// 1. الجديد at zero from the start: no new page, الجوار and المراجعة as usual
reset();
let p = H.setupPlan({ ...base, perDay: 0 });
ok(p.perDay === 0 && p.day.newPages.length === 0 && !p.day.heldPages?.length, "الجديد 0: the day has no new page");
ok(H.nearPages(p).join() === "581,580,579", `الجوار is still the last memorized pages before where the new would be: ${H.nearPages(p)}`);
ok(p.day.farPages.length === 5 && p.day.farPages.every((x) => mem.includes(x) && ![579, 580, 581].includes(x)), `المراجعة has its five pages: ${p.day.farPages}`);
let g = H.dayProgress(p);
ok(g.total > 0 && g.done === 0, `the day's progress counts the review alone (${g.done} of ${g.total})`);
ok(!/الجديد/.test(H.summaryLine(p)) && /الجوار/.test(H.summaryLine(p)), "the day's line names no الجديد: " + H.summaryLine(p));
// kept when the plan is read again, and the next day has none either
p = H.loadPlan();
ok(p.perDay === 0, "read again: still zero (not put back to one)");
p = H.ensureDay(p, "next-day", false);
ok(p.day.newPages.length === 0 && p.memorized.length === 20, "the next day: no new page, and what is memorized is as it was");

// 2. a plan with a new page begun today, then الجديد set to zero: the new page goes, the review stays as it was
reset();
p = H.setupPlan({ ...base, perDay: 1 });
ok(p.day.newPages.join() === "582", "one page a day: today's new page is 582");
p.day.reps[582] = 2; p.day.nearDone = [581]; p.day.farDone = [p.day.farPages[0]]; H.savePlan(p);
const far0 = [...p.day.farPages], fd = p.day.farDone[0];
p = H.setupPlan({ ...base, perDay: 0, extra: [] }, H.loadPlan());
ok(p.day.newPages.length === 0 && !p.day.heldPages?.length && !p.memorized.includes(582), "set to zero with the page begun: it is no longer today's, and is not counted memorized");
ok(p.day.nearDone.join() === "581" && p.day.farDone.join() === String(fd) && p.day.farPages.join() === far0.join(), "what was reviewed today stays ticked, and المراجعة keeps its pages");
// …and back to one: the same page comes again (the next one not memorized)
p = H.setupPlan({ ...base, perDay: 1, extra: [] }, H.loadPlan());
ok(p.day.newPages.join() === "582" && !(p.day.reps[582] > 0), "back to one a day: page 582 again, from its first reading");

// 3. a new page finished today, then zero: it is memorized (finished is finished)
reset();
p = H.setupPlan({ ...base, perDay: 1 });
p.day.reps[582] = 3; H.savePlan(p);
p = H.setupPlan({ ...base, perDay: 0, extra: [] }, H.loadPlan());
ok(p.day.newPages.length === 0 && p.memorized.includes(582), "a new page finished before the change joins what is memorized");

// 4. المراجعة at zero whichever way it is counted; الجوار at zero
reset();
p = H.setupPlan({ ...base, perDay: 1, far: 0 });
ok(p.day.farPages.length === 0 && H.farCount(p) === 0, "by pages, zero: no المراجعة");
reset();
p = H.setupPlan({ ...base, perDay: 1, farBy: "days", farDays: 0 });
ok(p.day.farPages.length === 0 && H.farCount(p) === 0, "by days, zero: no المراجعة");
p = H.loadPlan(); ok(p.farDays === 0, "…and it stays zero when read again");
reset();
p = H.setupPlan({ ...base, perDay: 1, farBy: "juz", farJuz: 0 });
ok(p.day.farPages.length === 0 && H.farCount(p) === 0 && !p.day.farJuz?.length, "by juz, zero: no المراجعة");
p = H.loadPlan(); ok(p.farJuz === 0, "…and it stays zero when read again");
reset();
p = H.setupPlan({ ...base, perDay: 1, near: 0 });
ok(H.nearPages(p).length === 0, "الجوار at zero: none");
// a wird of الجوار alone
reset();
p = H.setupPlan({ ...base, perDay: 0, far: 0 });
g = H.dayProgress(p);
ok(p.day.newPages.length === 0 && p.day.farPages.length === 0 && H.nearPages(p).length === 3 && g.total > 0, `الجديد and المراجعة at zero: a wird of الجوار alone (${g.total} to do)`);
// by days and by juz still work when they are not zero
reset();
p = H.setupPlan({ ...base, perDay: 0, farBy: "days", farDays: 4 });
ok(p.day.farPages.length === Math.ceil(17 / 4), `by days (4): ${p.day.farPages.length} pages a day of the 17 older ones`);
console.log(fails ? `${fails} FAILED` : "all passed");
process.exit(fails ? 1 : 0);
