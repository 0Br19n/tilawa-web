// 7.38: the plan's day kept right when its settings change in the middle of it (the second review round)
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D, thabit: T, khatm: K } = await import(process.env.BUNDLE ?? "./bundle.mjs");
await D.loadData();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
const base = { dir: 1, start: 61, perDay: 1, reps: 2, near: 3, far: 5, before: 60 };
const plan = () => H.ensureDay(H.loadPlan());
const pass = (pg, n = 1) => { for (let i = 0; i < n; i++) H.recordPass(plan(), pg); };
const y = new Date(Date.now() - 864e5), YEST = `${y.getFullYear()}-${y.getMonth() + 1}-${y.getDate()}`;
const toYesterday = () => { const p = H.loadPlan(); p.day.key = YEST; H.savePlan(p); };
{ // المراجعة turned to juz after five pages of another juz were read
  reset(); let p = H.setupPlan({ ...base });
  for (let i = 1; i <= 41; i++) p.lastRev[i] = 1000; p.day = null; H.savePlan(p);
  const five = [...plan().day.farPages]; for (const x of five) pass(x);
  p = H.setupPlan({ ...base, farBy: "juz", farJuz: 1 }, H.loadPlan());
  const j = p.day.farJuz[0], all = p.memorized.filter((x) => H.juzOfPage(x) === j && !H.nearPages(p).includes(x)), due = p.day.farPages.filter((x) => H.juzOfPage(x) === j);
  ok(due.length === all.length, `turned to juz: the whole of juz ${j} is today's (${due.length} of ${all.length} pages)`);
  ok(five.every((x) => p.day.farPages.includes(x) && p.day.farDone.includes(x)), "…and the five read before stay read");
  for (const x of due.slice(0, 16)) pass(x);
  p = plan(); ok(!(p.juzDone ?? {})[j] || all.length <= 16, "sixteen pages of it read: the juz is not counted as read whole");
  for (const x of due.slice(16)) pass(x);
  p = plan(); ok(!!(p.juzDone ?? {})[j], "all of it read: now it is");
}
{ // the parts of a page being learnt
  reset(); let p = H.setupPlan({ ...base, method: "link" }); p.day.drill = { 61: { s: 3, n: 1 } }; H.savePlan(p);
  p = H.setupPlan({ ...base, method: "link", perDay: 2 }, H.loadPlan());
  ok(p.day.newPages.join() === "61,62" && p.day.drill?.[61]?.s === 3 && p.day.drill[61].n === 1, "one page a day made two: both are today's, and the parts learnt of the first are kept: " + JSON.stringify([p.day.newPages, p.day.drill]));
  p = H.setupPlan({ ...base, method: "link", perDay: 0.5 }, H.loadPlan());
  ok(p.day.drill?.[61]?.s === 3 && p.day.half === undefined, "made half a page: the page begun is finished as it was begun (the halves from tomorrow): " + JSON.stringify([p.day.newPages, p.day.half, p.day.drill]));
}
{ // «لا جديد قبل المراجعة» and another start
  reset(); H.setupPlan({ ...base, gate: true }); pass(61, 2); toYesterday();
  let p = plan(); ok(p.day.heldPages?.length === 1 && !p.day.newPages.length, "yesterday's review was not done: today's new page is held back");
  p = H.setupPlan({ ...base, gate: true, start: 100 }, H.loadPlan());
  ok(p.day.heldPages?.join() === "100" && !p.day.newPages.length, "another start chosen: its new page is held back too: " + JSON.stringify([p.day.newPages, p.day.heldPages]));
  for (const x of [...H.nearPages(p), ...p.day.farPages]) pass(x);
  p = plan(); ok(p.day.newPages.join() === "100" && !p.day.heldPages?.length, "the review done: it is given");
}
for (const rule of ["gate", "strict"]) { // the app left open past midnight, and the settings saved before anything else
  reset(); H.setupPlan({ ...base, [rule]: true });
  if (rule === "gate") pass(61, 2);
  toYesterday();
  const p = H.setupPlan({ ...base, [rule]: true, perDay: 2 }, H.loadPlan());
  if (rule === "gate") ok(p.day.heldPages?.length === 2 && !p.day.newPages.length, "past midnight, the amount changed: today's new pages are still held for yesterday's review: " + JSON.stringify([p.day.newPages, p.day.heldPages]));
  else ok(p.day.late === true, "past midnight, the amount changed: yesterday's wird still comes first: late " + p.day.late);
}
{ // today's page finished, then marked memorized by hand
  reset(); let p = H.setupPlan({ ...base }); pass(61, 2);
  p = plan(); H.setMemorized(p, [61], true); H.savePlan(p); p = plan();
  ok(p.memorized.includes(61) && !p.day.newPages.length, "a new page finished today and marked memorized: no second new page today: " + p.day.newPages);
  reset(); p = H.setupPlan({ ...base }); H.setMemorized(p, [61], true);
  ok(p.day.newPages.join() === "62", "one not begun: the next takes its place");
}
{ // ورد التثبيت: everything of today's taken out of what is memorized
  reset(); const t = T.cleanThabit ? T.loadThabit("") : T.loadThabit(""); Object.assign(t, { enabled: true, perDay: 2, reps: 1, src: "mem" });
  T.ensureThabit(t, [1, 2, 3, 4]); const was = [...t.day.pages];
  T.thabitSync(t, [1, 2, 3, 4].filter((x) => !was.includes(x)));
  T.ensureThabit(t, [1, 2, 3, 4].filter((x) => !was.includes(x)));
  ok(t.day?.pages.length === 2 && !t.day.pages.some((x) => was.includes(x)), "today's pages of ورد التثبيت taken out: others come: " + t.day?.pages);
}
{ // ids of the added wirds from a file
  reset(); store["tasmee.thabits"] = JSON.stringify({ '"><img src=x>': {}, 2: { enabled: true, perDay: 1 }, "0": {} }); store["tasmee.khatms"] = store["tasmee.thabits"];
  ok(T.thabitIds().join() === ",2" || T.thabitIds().join() === "2", "ids of ورد التثبيت: numbers only: " + JSON.stringify(T.thabitIds()));
  ok(!K.khatmIds().some((x) => /\D/.test(x)), "ids of ورد الختمة: numbers only: " + JSON.stringify(K.khatmIds()));
}
if (D.onDay) { // the day held: what was begun on a day is counted for it past midnight (data.ts)
  reset(); H.setupPlan({ ...base, near: 2, far: 0, gate: true, test: { new: false, near: "quiz", far: "off" } }); pass(61, 2);
  { const p = plan(); for (const x of H.nearPages(p)) pass(x); }
  toYesterday();
  let p = D.onDay(YEST, () => { const q = H.ensureDay(H.loadPlan()); H.quizPassed(q, "near"); return q; });
  ok(p.day.key === YEST && p.day.quizOk.includes("near"), "a quiz ended after midnight: passed for the day it was begun on");
  p = plan();
  ok(p.day.key !== YEST && p.day.newPages.join() === "62" && !p.day.heldPages?.length && !(p.day.quizOk ?? []).length, "…then the new day: its new page given, its own quiz still to come: " + JSON.stringify([p.day.newPages, p.day.heldPages, p.day.quizOk]));
}
{ // (7.39) المراجعة of what was marked memorized at the plan's start goes through it in the mushaf's order, a run each day
  reset(); const rng = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
  let p = H.setupPlan({ dir: -1, start: 604, perDay: 1, reps: 1, near: 5, far: 31, before: 0, extra: [...rng(293, 331), ...rng(458, 604)] });
  const days = [];
  for (let d = 0; d < 3; d++) { days.push([...p.day.farPages]); for (const x of p.day.farPages) H.recordPass(H.loadPlan(), x); p = H.loadPlan(); p.day.key = "x" + d; H.savePlan(p); p = H.ensureDay(H.loadPlan()); }
  const pool = [...rng(293, 331), ...rng(458, 604)].filter((x) => days.flat().includes(x));
  ok(days[0].join() === rng(293, 323).join(), "day 1: الكهف to the start of الأنبياء, in a run: " + days[0][0] + "–" + days[0].at(-1));
  ok(days[1][0] === 324 && days[1].slice(0, 8).join() === rng(324, 331).join(), "day 2 goes on with the rest of الأنبياء: " + days[1].slice(0, 9).join(" "));
  ok(days.flat().join() === pool.sort((a, b) => a - b).join(), "three days: each goes on where the one before ended, nothing out of its place");
}
console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
