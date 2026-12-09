globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
const { thabit: T, hifz: H } = await import("./bundle.mjs");
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
let day = 1; const key = () => `2026-12-${day}`;
const mem = [5, 6, 7, 8, 9, 300, 301, 600]; // scattered: not a finished memorizer
const mk = (o) => T.cleanThabit({ enabled: true, perDay: 3, reps: 2, src: "mem", at: 0, ...o });
const ens = (t, m = mem) => T.ensureThabit(t, m, key(), false);
const passAll = (t) => { for (const p of t.day.pages) for (let i = 0; i < t.reps; i++) T.thabitPass(t, p); };

// 1. first day: the first three memorized pages
let t = ens(mk({}));
ok(t.day.pages.join() === "5,6,7", "day 1: " + t.day.pages);
// 2. counting: twice each, then done; a third time and other pages are not counted
ok(T.thabitPass(t, 5).reps === 1 && T.thabitPass(t, 5).done === true, "page 5 counted twice → done");
ok(T.thabitPass(t, 5) === null && T.thabitPass(t, 300) === null, "no count past the target, nor for a page not today's");
ok(T.thabitProgress(t).pagesDone === 1 && T.thabitProgress(t).total === 6 && T.thabitProgress(t).done === 2, "progress 1 page, 2/6");
// 3. next day: unfinished 6 and 7 carry with their counts; nothing new added (3 a day)
T.thabitPass(t, 6); day++; t = ens(t);
ok(t.day.pages.join() === "6,7,8" && t.day.reps[6] === 1 && !t.day.reps[8], "unfinished pages carried first, the day filled up to 3: " + t.day.pages + " reps6=" + t.day.reps[6]);
// hmm: carried pages fill the day; the new ones wait
passAll(t); day++; t = ens(t);
ok(t.day.pages.join() === "9,300,301", "then on round the pool: " + t.day.pages);
passAll(t); day++; t = ens(t);
ok(t.day.pages.join() === "600,5,6" && t.rounds === 1, `wraps to the start and counts a round: ${t.day.pages} rounds=${t.rounds}`);
// 4. a page unmarked from memorized leaves (carried or not)
passAll(t); day++; t = ens(t, [5, 6, 7]);
ok(t.day.pages.every((p) => [5, 6, 7].includes(p)), "only pages still memorized: " + t.day.pages);
// 5. range source, more pages a day than the range holds
t = ens(mk({ src: "range", from: 582, to: 583, perDay: 5, at: 581 }));
ok(t.day.pages.join() === "582,583", "a range smaller than the day: each page once " + t.day.pages);
// 6. nothing memorized: an empty day, no crash
t = ens(mk({}), []);
ok(t.day.pages.length === 0 && T.thabitProgress(t).total === 0, "nothing memorized: empty day");
// 7. same day again: unchanged
t = ens(mk({})); const before = JSON.stringify(t.day); t = ens(t); ok(JSON.stringify(t.day) === before, "same day: same set");
// 8. damaged data cleaned
const c = T.cleanThabit({ enabled: 1, perDay: 999, reps: -3, src: "x", from: 700, to: 2, day: { key: "k", pages: [1, 0, 9999, "a", 3], reps: { 1: 99, 9999: 1 } } });
ok(c.perDay === 60 && c.reps === 1 && c.src === "mem" && c.from === 2 && c.to === 604 && c.day.pages.join() === "1,3" && c.day.reps[1] === 50 && !(9999 in c.day.reps), "sanitizer: " + JSON.stringify(c).slice(0, 140));
// 9. the memorization plan with more than two new pages a day
for (const k of Object.keys(store)) delete store[k];
H.setupPlan({ dir: 1, start: 21, perDay: 5, reps: 1, near: 0, far: 0, before: 0 });
ok(H.loadPlan().perDay === 5 && H.ensureDay(H.loadPlan()).day.newPages.join() === "21,22,23,24,25", "5 new pages a day: " + H.loadPlan().day?.newPages);
console.log(fails ? `${fails} FAILED` : "all passed");
