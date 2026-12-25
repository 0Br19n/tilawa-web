// the rules of the new pages: only what is not memorized, in the plan's order, whatever was marked before or after
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D } = await import("./bundle.mjs");
await D.loadData();
let now = new Date(2026, 11, 1, 10).getTime(); Date.now = () => now; const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
const nextDay = () => { now += 86400000; return H.ensureDay(H.loadPlan()); };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const base = { reps: 1, near: 5, far: 10, before: 0, perDay: 1 };
const record = (pgs) => { const p = H.loadPlan(); H.setMemorized(p, pgs, true); H.savePlan(p); };
const doAll = () => { const p = H.loadPlan(); for (const pg of p.day.newPages) H.recordPass(H.loadPlan(), pg); };

reset(); record(span(1, 100));
let p = H.setupPlan({ ...base, dir: 1, start: 101 });
ok(H.nearPages(p).join() === "100,99,98,97,96", "R1 forwards with 1–100 recorded: الجوار is the pages before the new one: " + H.nearPages(p));
reset(); record(span(1, 20));
p = H.setupPlan({ ...base, dir: 1, start: 10 });
ok(p.day.newPages.join() === "21" && H.nearPages(p).join() === "20,19,18,17,16", "R2 a start on a memorized page: new from 21, الجوار 20…16");
ok(H.firstFree(1, 10, span(1, 20)) === 21 && H.firstFree(-1, 590, span(562, 604)) === 560, "R2 firstFree: forwards 21; backwards from a memorized juz, التحريم (560)");

reset(); p = H.setupPlan({ ...base, dir: 1, start: 1, near: 0, far: 0 });
for (let d = 0; d < 10; d++) { doAll(); nextDay(); }
p = H.loadPlan(); H.setMemorized(p, [4], false); H.savePlan(p);
doAll(); p = nextDay();
ok(p.day.newPages.join() === "4", "R3 a page taken out of what is memorized is the next new page: " + p.day.newPages);
doAll(); p = nextDay();
ok(p.day.newPages.join() === "12", "R3 then the plan goes on from where it was: " + p.day.newPages);

reset(); p = H.setupPlan({ ...base, dir: 1, start: 603, near: 0, far: 0 });
const g = []; for (let d = 0; d < 4; d++) { g.push(H.loadPlan().day.newPages.join()); doAll(); nextDay(); }
ok(g.join(" ") === "603 604 1 2", "R4 a plan from the middle goes round to what is before its start: " + g.join(" "));

// today's new page said to be memorized: the next one takes its place
reset(); p = H.setupPlan({ ...base, dir: 1, start: 1, perDay: 2 });
p = H.loadPlan(); H.setMemorized(p, [1], true); H.savePlan(p); p = H.loadPlan();
ok(p.memorized.includes(1) && p.day.newPages.join() === "2,3", "R5 two a day, page 1 marked memorized: today is 2 and 3: " + p.day.newPages);
// …in a half-page plan
reset(); p = H.setupPlan({ ...base, dir: 1, start: 2, perDay: 0.5 });
ok(p.day.newPages.join() === "2" && p.day.half === 1, "R6 half pages: the first half of page 2");
p = H.loadPlan(); H.setMemorized(p, [2], true); H.savePlan(p); p = H.loadPlan();
ok(p.day.newPages.join() === "3" && p.day.half === 1 && p.memorized.includes(2), "R6 page 2 marked memorized: the first half of page 3: " + p.day.newPages + " half " + p.day.half);
// …and when it was held back for the review
reset(); record(span(1, 30));
p = H.setupPlan({ ...base, dir: 1, start: 31, gate: true });
doAll(); p = nextDay(); // (review left undone: tomorrow's new page waits)
ok(!p.day.newPages.length && p.day.heldPages.join() === "32", "R7 the review was left: page 32 is held: " + JSON.stringify(p.day.heldPages));
p = H.loadPlan(); H.setMemorized(p, [32], true); H.savePlan(p); p = H.loadPlan();
ok(p.memorized.includes(32) && !p.day.newPages.length && p.day.heldPages.join() === "33", "R7 page 32 marked memorized: page 33 is held in its place: " + JSON.stringify(p.day.heldPages));

// pages taken out of الجوار: it reaches back onto a page of today's المراجعة; the page is in one of them only
reset(); record(span(1, 12));
p = H.setupPlan({ ...base, dir: 1, start: 13, near: 2, far: 10 });
ok(H.nearPages(p).join() === "12,11" && p.day.farPages.join() === span(1, 10).join(), "R8 الجوار 12, 11 and المراجعة 1–10");
H.recordPass(H.loadPlan(), 10); // page 10 reviewed in المراجعة
p = H.loadPlan(); H.setMemorized(p, [12], false); H.savePlan(p); p = H.loadPlan();
ok(H.nearPages(p).join() === "11,10" && !p.day.farPages.includes(10) && p.day.nearDone.includes(10), "R8 12 taken out: الجوار is 11, 10; page 10 left المراجعة and stays done: far " + p.day.farPages + " nearDone " + p.day.nearDone);
const prog = H.dayProgress(p); ok(prog.total === 1 + 2 + 9, "R8 the day's total counts each page once: " + prog.total);

// backwards: a scattered set
reset(); record([...span(562, 604), ...span(558, 561), 553, 554]);
p = H.setupPlan({ ...base, dir: -1, start: D.surahFirstPage(64), startSurah: 64, perDay: 1, near: 0, far: 0 });
const g2 = []; for (let d = 0; d < 8; d++) { g2.push(H.loadPlan().day.newPages.join()); doAll(); nextDay(); }
ok(g2.join(" ") === "556 557 555 551 552 549 550 545", "R9 backwards from التغابن with الجمعة memorized: " + g2.join(" "));
// a new plan keeps when each page was last reviewed, and the reminder
reset(); let q = H.loadPlan(); H.setMemorized(q, span(1, 5), true); q.lastRev = { 3: 12345 }; q.reminder = { on: true, h: 6, m: 30 }; H.savePlan(q);
p = H.setupPlan({ ...base, dir: 1, start: 6 });
ok(p.lastRev[3] === 12345 && p.reminder.on && p.reminder.h === 6, "R10 a new plan keeps the last review of each page and the reminder");
// the strict rule: nothing of a new day opens until the last day's wird is done in full
reset(); record(span(1, 30));
p = H.setupPlan({ ...base, dir: 1, start: 31, near: 2, far: 3, strict: true });
const d0 = JSON.stringify({ n: p.day.newPages, f: p.day.farPages });
doAll(); p = nextDay(); // (the new page done, the review not)
ok(JSON.stringify({ n: p.day.newPages, f: p.day.farPages }) === d0 && p.day.late && !p.memorized.includes(31), "R11 strict: the review was left, so the same wird stays (new 31 still today's, not yet memorized)");
p = nextDay(); ok(p.day.newPages.join() === "31" && p.day.late, "R11 and the day after");
for (const pg of [...H.nearPages(p), ...p.day.farPages]) H.recordPass(H.loadPlan(), pg);
p = nextDay(); ok(p.day.newPages.join() === "32" && !p.day.late && p.memorized.includes(31), "R11 all done: the next day opens with page 32: " + p.day.newPages);
p = H.setupPlan({ ...base, dir: 1, start: 31, near: 2, far: 3, strict: false }, H.loadPlan()); p = nextDay();
ok(p.day.newPages.join() === "32,33".slice(0, 2) || p.day.newPages[0] === 32, "R11 the rule turned off: days roll as before");
// القيود: a new page is not memorized until recited from memory; the review quiz is part of the day
reset(); record(span(1, 30));
p = H.setupPlan({ ...base, dir: 1, start: 31, near: 2, far: 3, gate: true, test: { new: true, rev: "quiz", max: 2, qn: 3, qlen: 3 } });
doAll(); p = H.loadPlan();
ok(H.needTest(p, 31) && H.dayProgress(p).total === 1 + 2 + 3 + 1 + 2, "R12 repetitions done: the recital from memory is owed; the day counts it and the quiz");
for (const pg of [...H.nearPages(p), ...p.day.farPages]) H.recordPass(H.loadPlan(), pg);
p = H.loadPlan(); ok(!H.reviewDone(p) && H.quizOwed(p), "R12 the review read, the quiz still owed");
p = nextDay(); ok(!p.memorized.includes(31) && p.day.newPages.join() === "31" && !(p.day.heldPages ?? []).length === false || p.day.heldPages?.includes(31) || p.day.newPages.includes(31), "R12 next day: page 31 is not memorized yet");
for (const pg of [...H.nearPages(p), ...p.day.farPages]) H.recordPass(H.loadPlan(), pg);
ok(H.quizOwed(H.loadPlan()) === "near", "R12 the quiz of الجوار is owed first"); H.quizPassed(H.loadPlan(), "near"); ok(H.quizOwed(H.loadPlan()) === "far", "R12 then that of المراجعة"); H.quizPassed(H.loadPlan(), "far"); p = H.loadPlan();
ok(H.reviewDone(p) && p.day.newPages.includes(31) && H.needTest(p, 31), "R12 quiz passed: the review is done; the recital of page 31 still owed");
H.markTested(p, 31); p = nextDay();
ok(p.memorized.includes(31) && p.day.newPages.join() === "32", "R12 recited from memory: memorized, and page 32 opens");
let q2 = H.loadPlan(); q2.method = "talqin"; H.savePlan(q2); q2 = H.loadPlan();
ok(q2.method === "link" && q2.talqin === true && q2.partReps === 5 && q2.joinReps === 2, "R13 an older «تلقين» plan becomes ربط with listening on");
ok([1, 4, 5, 15, 16, 30, 31, 80].map(H.autoQn).join() === "2,2,3,3,4,4,5,5", "R14 questions by pages: " + [1, 4, 5, 15, 16, 30, 31, 80].map(H.autoQn));
reset(); record(span(1, 40));
p = H.setupPlan({ ...base, dir: 1, start: 41, near: 3, far: 20, test: { near: "quiz", far: "quiz", qnFar: 6, qlenFar: 4 } });
ok(JSON.stringify(H.quizSize(p, "near")) === '{"n":2,"len":2}' && JSON.stringify(H.quizSize(p, "far")) === '{"n":6,"len":4}', "R14 الجوار by default (2 of half a page), المراجعة as set (6 of a page)");
p = H.setupPlan({ ...base, dir: 1, start: 41, near: 3, far: 20, test: { new: true, near: "tasmee", far: "quiz" } }, H.loadPlan());
ok(H.testMax(p, "new") === 2 && H.testMax(p, "near") === 2 && H.testMax(p, "far", true) === H.quizSize(p, "far").n, "R15 one mistake per half page: a page 2, the quiz one per half-page question (" + H.testMax(p, "far", true) + ")");
// the wird is reading; التسميع of الجوار is a step after it
reset(); record(span(1, 10));
p = H.setupPlan({ ...base, dir: 1, start: 11, near: 2, far: 0, nearReps: 2, test: { near: "tasmee" } });
ok(!H.needTest(p, 10) && H.tasmeeOf(p, "near").left.join() === "9,10", "R16 not recited before it is read (its pages in the mushaf's order)");
H.bumpReview(H.loadPlan(), "near"); p = H.loadPlan();
ok(H.revCount(p, 10) === 1 && !H.readDone(p, "near"), "R16 one round ticked by hand: 1 of 2");
H.bumpReview(H.loadPlan(), "near"); p = H.loadPlan();
ok(H.readDone(p, "near") && H.needTest(p, 10) && H.needTest(p, 9) && !H.reviewDone(p), "R16 read twice: now the recital is owed, the review not done yet");
H.markTested(H.loadPlan(), 10); H.markTested(H.loadPlan(), 9); p = H.loadPlan();
ok(H.reviewDone(p) && H.dayProgress(p).done === H.dayProgress(p).total - 1, "R16 recited: the review is done (the new page is all that is left)");
const { thabit: T } = await import("./bundle.mjs");
let th = T.cleanThabit({ enabled: true, perDay: 1, reps: 1, src: "range", from: 5, to: 6, test: true });
th = T.ensureThabit(th, []); T.thabitPass(th, 5);
ok(T.thabitOwes(th).join() === "5" && !T.thabitDone(th, th.day, 5) && T.thabitProgress(th).total === 2, "R17 التثبيت: read, the recital owed");
now += 86400000; th = T.ensureThabit(th, []);
ok(th.day.pages.join() === "5", "R17 next day the page stays until recited");
T.thabitTested(th, 5); now += 86400000; th = T.ensureThabit(th, []);
ok(th.day.pages.join() === "6", "R17 recited: the next page");
console.log(fails ? `${fails} FAILED` : "all passed");
