globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
const { hifz: H, data: D } = await import("./bundle.mjs");
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
// review read three times each
H.setupPlan({ dir: 1, start: 21, perDay: 1, reps: 1, near: 2, far: 2, before: 20, revReps: 3, nearReps: 3 });
let p = H.ensureDay(H.loadPlan());
ok(p.revReps === 3, "saved: 3 readings for review");
const near = H.nearPages(p), far = p.day.farPages;
ok(near.length === 2 && far.length === 2, `near ${near} far ${far}`);
let pr = H.dayProgress(p);
ok(pr.total === 1 + 4 * 3 && pr.done === 0, `total = new 1 + 4 review pages × 3: ${pr.total}`);
let r = H.recordPass(H.loadPlan(), near[0]);
ok(r.role === "near" && r.reps === 1 && r.done === false, "first reading of a الجوار page: 1, not done");
H.recordPass(H.loadPlan(), near[0]); r = H.recordPass(H.loadPlan(), near[0]);
p = H.loadPlan();
ok(r.done === true && p.day.nearDone.includes(near[0]) && H.revCount(p, near[0]) === 3, "third reading: done");
ok(H.recordPass(H.loadPlan(), near[0]).role === null, "a fourth reading is not counted");
ok(H.dayProgress(H.loadPlan()).done === 3, "progress counts the three readings");
// a page ticked by hand counts as all its readings
p = H.loadPlan(); p.day.farDone.push(far[0]); H.savePlan(p);
ok(H.revCount(H.loadPlan(), far[0]) === 3 && H.dayProgress(H.loadPlan()).done === 6, "ticked by hand = 3");
// gate: review not finished with readings pending → next day held
for (const k of Object.keys(store)) delete store[k];
H.setupPlan({ dir: 1, start: 21, perDay: 1, reps: 1, near: 1, far: 0, before: 20, nearReps: 2, gate: true });
p = H.ensureDay(H.loadPlan()); H.recordPass(H.loadPlan(), 21); H.recordPass(H.loadPlan(), H.nearPages(p)[0]);
ok(!H.reviewDone(H.loadPlan()), "one of two readings: review not done");
// default stays one reading
for (const k of Object.keys(store)) delete store[k];
H.setupPlan({ dir: 1, start: 21, perDay: 1, reps: 1, near: 1, far: 0, before: 20 });
p = H.ensureDay(H.loadPlan()); r = H.recordPass(H.loadPlan(), H.nearPages(p)[0]);
ok(H.loadPlan().revReps === 1 && r.done === true, "default: one reading finishes the page");
// cleaned
const raw = JSON.parse(store["tasmee.hifz"]); raw.revReps = 999; raw.day.rrep = { 5: 3, 9999: 2, 7: "x" }; store["tasmee.hifz"] = JSON.stringify(raw);
p = H.loadPlan(); ok(p.revReps === 20 && JSON.stringify(p.day.rrep) === '{"5":3}', "sanitizer: " + p.revReps + " " + JSON.stringify(p.day.rrep));
// the Madina text conversion
ok(D.madinaText("أُو۟لَـٰٓئِكَ") === "أُوْلَٰٓئِكَ".replace("ْ", "ْ"), "silent waw: round mark, no tatweel: " + [...D.madinaText("أُو۟لَـٰٓئِكَ")].map((c) => c.codePointAt(0).toString(16)).join(" "));
ok(D.madinaText("لَمْ") === "لَمۡ", "sukun → the Madina sukun");
ok(D.madinaText("تَأْمَ۫نَّا") === "تَأۡمَ۬نَّا" || D.madinaText("تَأْمَ۫نَّا").includes("۬"), "ishmam mark");
ok(D.normalize(D.madinaText("ٱلرَّحْمَـٰنِ")) === D.normalize("ٱلرَّحْمَـٰنِ"), "search sees the same word");
// الجوار and المراجعة counted apart
for (const k of Object.keys(store)) delete store[k];
H.setupPlan({ dir: 1, start: 21, perDay: 1, reps: 1, near: 1, far: 1, before: 20, revReps: 4, nearReps: 2 });
p = H.ensureDay(H.loadPlan());
const n0 = H.nearPages(p)[0], f0 = p.day.farPages[0];
ok(p.nearReps === 2 && p.revReps === 4 && H.dayProgress(p).total === 1 + 2 + 4, "near ×2, far ×4: total " + H.dayProgress(p).total);
H.recordPass(H.loadPlan(), n0); r = H.recordPass(H.loadPlan(), n0);
ok(r.done === true, "الجوار done after 2");
H.recordPass(H.loadPlan(), f0); H.recordPass(H.loadPlan(), f0); r = H.recordPass(H.loadPlan(), f0);
ok(r.done === false && H.revCount(H.loadPlan(), f0) === 3, "المراجعة not done after 3 of 4");
r = H.recordPass(H.loadPlan(), f0); ok(r.done === true, "المراجعة done after 4");
console.log(fails ? `${fails} FAILED` : "all passed");
