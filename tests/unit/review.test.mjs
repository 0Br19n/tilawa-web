// what the review of 6.52 fixed in the plan's logic
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v2/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D, thabit: T, store: S } = await import("./bundle.mjs");
await D.loadData();
let now = new Date(2026, 11, 1, 10).getTime(); Date.now = () => now; const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const base = { reps: 2, near: 3, far: 4, before: 0, perDay: 1, dir: 1, start: 51 };
const record = (pgs) => { const p = H.loadPlan(); H.setMemorized(p, pgs, true); H.savePlan(p); };
const NT = { new: true, near: "tasmee", far: "quiz", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 };

// V1: a day with junk in it (a backup file edited by hand) is made safe
reset(); record(span(1, 50));
let p = H.setupPlan({ ...base, test: NT });
const raw = JSON.parse(store["tasmee.hifz"]);
raw.day.tested = [51, "x", 9999, 51]; raw.day.mustRead = "no"; raw.day.quizOk = ["far", "zzz", "far"]; raw.day.late = "yes"; raw.day.reps = { 51: 7, 700: 3, abc: 2, 52: -1 }; raw.day.half = 9;
raw.lastRev = { 3: 1700000000000, 900: 5, 4: "soon", x: 1 }; raw.startSurah = 300;
store["tasmee.hifz"] = JSON.stringify(raw);
p = H.loadPlan();
ok(p.day.tested.join() === "51" && p.day.mustRead.length === 0 && p.day.quizOk.join() === "far" && p.day.late === undefined, "V1 the day's recital fields are cleaned: " + JSON.stringify([p.day.tested, p.day.mustRead, p.day.quizOk, p.day.late]));
ok(JSON.stringify(p.day.reps) === '{"51":7}' && p.day.half === undefined, "V1 repetitions only of real pages, and a real half: " + JSON.stringify(p.day.reps));
ok(JSON.stringify(p.lastRev) === '{"3":1700000000000}' && p.startSurah === undefined, "V1 lastRev and the start surah are cleaned");

// V2: changing the amounts in the middle of the day keeps what was read and recited
reset(); record(span(1, 50));
p = H.setupPlan({ ...base, nearReps: 3, revReps: 2, test: NT });
const near0 = H.nearPages(p), far0 = [...p.day.farPages];
H.recordPass(H.loadPlan(), near0[0]); H.recordPass(H.loadPlan(), near0[0]);           // two of three readings
H.recordPass(H.loadPlan(), far0[0]);                                                    // one of two
p = H.loadPlan(); H.setMustRead(p, [near0[1]], true);
p = H.loadPlan();
ok((p.day.rrep?.[near0[0]] ?? 0) === 2 && (p.day.rrep?.[far0[0]] ?? 0) === 1, "V2 readings counted before the change");
p = H.setupPlan({ ...base, perDay: 2, nearReps: 3, revReps: 2, test: NT }, H.loadPlan());   // (untouched new page: today is built again)
ok(p.day.newPages.length === 2, "V2 today rebuilt with two new pages: " + p.day.newPages);
ok((p.day.rrep?.[near0[0]] ?? 0) === 2 && (p.day.rrep?.[far0[0]] ?? 0) === 1, "V2 the readings of الجوار and المراجعة stay: " + JSON.stringify(p.day.rrep));
ok(H.mustRead(p).includes(near0[1]), "V2 a page that must be reviewed first stays so");

// V3: a page taken out of what is memorized leaves the day's recital lists
reset(); record(span(1, 50));
p = H.setupPlan({ ...base, test: NT });
p.day.tested = [50, 49]; p.day.mustRead = [48, 50]; H.savePlan(p);
p = H.loadPlan(); H.setMemorized(p, [50], false); H.savePlan(p); p = H.loadPlan();
ok(!p.day.tested.includes(50) && !p.day.mustRead.includes(50) && p.day.tested.includes(49) && p.day.mustRead.includes(48), "V3 removed page out of tested / mustRead");

// V4: «لا ورد قبل إتمام السابق»: the late wird, once all done, lets today's own wird be opened on request
reset(); record(span(1, 50));
p = H.setupPlan({ ...base, reps: 1, near: 2, far: 2, strict: true });
const first = p.day.newPages[0];
now += 86400000; p = H.ensureDay(H.loadPlan());
ok(p.day.late === true && p.day.newPages[0] === first && !H.lateDone(p), "V4 next day: the same wird, late, not done");
ok(H.openToday(p).day.late === true, "V4 not opened while the late wird is unfinished");
H.recordPass(H.loadPlan(), first);
for (const pg of H.nearPages(H.loadPlan())) H.recordPass(H.loadPlan(), pg);
for (const pg of H.loadPlan().day.farPages) H.recordPass(H.loadPlan(), pg);
p = H.ensureDay(H.loadPlan());
ok(H.lateDone(p) && p.day.newPages[0] === first, "V4 all done: still shown as the late wird, and can be opened");
p = H.openToday(p);
ok(!p.day.late && p.day.newPages[0] !== first && p.memorized.includes(first) && p.day.key === H.todayKey(), "V4 opened: today's own wird, the late page memorized: " + p.day.newPages);
ok(!H.lateDone(p) && H.openToday(p).day.newPages[0] === p.day.newPages[0], "V4 opening again changes nothing");
// the rule turned off: the note goes
now += 86400000; p = H.ensureDay(H.loadPlan());
ok(p.day.late === true, "V4 again late the day after");
p = H.setupPlan({ ...base, reps: 1, near: 2, far: 2, strict: false }, H.loadPlan());
ok(p.day.late === undefined, "V4 the rule off: no late note");

// V5: ورد التثبيت: a page's own work done is counted as done, though the day's quiz is still owed
let th = { ...T.loadThabit(), enabled: true, perDay: 2, reps: 1, test: false, quiz: true, max: -1, src: "range", from: 5, to: 9, at: 4, rounds: 0, day: null };
th = T.ensureThabit(th, []);
T.thabitPass(th, th.day.pages[0]); T.thabitPass(th, th.day.pages[1]);
let pr = T.thabitProgress(th);
ok(pr.pagesDone === 2 && pr.done === 2 && pr.total === 3 && T.thabitQuizOwed(th), "V5 two pages read: «أتممت ٢ من ٢», the quiz still owed: " + JSON.stringify(pr));

// V6: a recital's forced view is not what gets saved
S.settings.veil = false; S.settings.blind = false; S.saveSettings();
S.holdVeil({ veil: false, blind: false }); S.settings.veil = true; S.settings.blind = true; S.settings.tier = "lite"; S.saveSettings();
let sv = JSON.parse(store["tasmee.settings"]);
ok(sv.veil === false && sv.blind === false && sv.tier === "lite", "V6 saved during a recital: the reciter's own view, the other change kept");
S.holdVeil(null); S.saveSettings(); sv = JSON.parse(store["tasmee.settings"]);
ok(sv.veil === true, "V6 afterwards the settings save as they are");
// V7: a backup is described before it replaces anything
const bi = S.backupInfo(S.backupJson());
ok(bi && typeof bi.at === "string" && bi.pages === H.loadPlan().memorized.length, "V7 backupInfo: " + JSON.stringify(bi));
ok(S.backupInfo("{}") === null && S.backupInfo("not json") === null && S.backupInfo('{"app":"other","data":{}}') === null, "V7 not a backup: null");
console.log(fails ? `${fails} FAILED` : "all passed");
