// Whole plans run day by day with random choices, and the rules checked after every day.
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
// (سجل الأوراد is not kept here: writing it again at every reading took two thirds of this test's time, which then
// ran past the runner's limit without anyone noticing; the plan's rules below do not read it)
const NOLOG = new Set(["tasmee.wlog", "tasmee.wdays"]);
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => { if (!NOLOG.has(k)) store[k] = String(v); }, removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { hifz: H, thabit: T, data: D } = await import("./bundle.mjs");
await D.loadData();
let now = new Date(2026, 0, 1, 10).getTime(); Date.now = () => now; const RealDate = Date;
globalThis.Date = class extends RealDate { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
let seed = 1; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rnd() * arr.length)];
let fails = 0; const bad = (m) => { fails++; if (fails <= 40) console.log("FAIL:", m); };
const dup = (a) => new Set(a).size !== a.length;

// (7.38: by juz, today's juz are today's whole, whatever was read before the settings changed)
function wholeJuz(p, tag) {
  const d = p.day; if (p.farBy !== "juz" || !d?.farJuz) return;
  const near = H.nearPages(p), nw = [...d.newPages, ...(d.heldPages ?? [])];
  for (const x of p.memorized) if (d.farJuz.includes(H.juzOfPage(x)) && !near.includes(x) && !nw.includes(x) && !d.farPages.includes(x)) return bad(`${tag} page ${x} of today's juz is left out`);
}
function check(p, tag, prevDay, memBefore) {
  const d = p.day; if (!d) return bad(tag + " no day");
  const mem = new Set(p.memorized), near = H.nearPages(p), held = d.heldPages ?? [];
  if (dup(p.memorized)) bad(tag + " memorized has a page twice");
  if (dup(d.newPages) || dup(held)) bad(tag + " a new page twice");
  for (const pg of [...d.newPages, ...held]) if (mem.has(pg)) bad(`${tag} page ${pg} is given as new but is memorized`);
  if (d.newPages.some((x) => held.includes(x))) bad(tag + " a page both new and held");
  for (const pg of near) { if (!mem.has(pg)) bad(`${tag} الجوار page ${pg} not memorized`); if (d.farPages.includes(pg)) bad(`${tag} page ${pg} in both الجوار and المراجعة`); }
  for (const pg of d.farPages) if (!mem.has(pg)) bad(`${tag} المراجعة page ${pg} not memorized`);
  if (dup(d.farPages)) bad(tag + " المراجعة has a page twice");
  for (const pg of [...d.nearDone, ...d.farDone]) if (!mem.has(pg)) bad(`${tag} done page ${pg} not memorized`);
  // (7.38) the count shown for a page and its being done are the same thing: a full count on a page still asked for
  // showed the day at 100% with a reading left
  for (const [r, pgs, done] of [["الجوار", near, d.nearDone], ["المراجعة", d.farPages, d.farDone]]) for (const pg of pgs)
    if ((H.revCount(p, pg) >= H.revTarget(p, r === "الجوار" ? "near" : "far")) !== done.includes(pg)) bad(`${tag} ${r} page ${pg}: counted ${H.revCount(p, pg)} of ${H.revTarget(p, r === "الجوار" ? "near" : "far")} but done is ${done.includes(pg)}`);
  { const g = H.dayProgress(p), all = d.newPages.every((x) => H.newDone(p, d, x)) && H.reviewDone(p); if ((g.done >= g.total) !== all) bad(`${tag} progress ${g.done}/${g.total} but everything done is ${all}`); }
  // the pages added today are the first ones in the plan's order that are not memorized
  if (prevDay !== undefined) {
    const carried = new Set([...(prevDay?.newPages ?? []), ...(prevDay?.heldPages ?? [])]);
    const today = [...d.newPages, ...held];
    const fresh = today.filter((x) => !carried.has(x));
    const rest = today.filter((x) => carried.has(x));
    const want = H.planOrder(p.dir, p.start).filter((pg) => !mem.has(pg) && !rest.includes(pg)).slice(0, fresh.length);
    if (fresh.join() !== want.join() && [...fresh].sort((a, b) => a - b).join() !== [...want].sort((a, b) => a - b).join()) bad(`${tag} new pages ${fresh} but the first not memorized are ${want}`);
    const size = p.perDay === 0.5 ? 1 : p.perDay;
    const free = H.planOrder(p.dir, p.start).filter((pg) => !mem.has(pg)).length;
    if (!d.late && today.length < Math.min(size, free)) bad(`${tag} only ${today.length} new pages of ${size} though ${free} are not memorized`);
  }
}
const doNew = (how) => { let p = H.loadPlan(); for (const pg of [...p.day.newPages]) { const n = how === "all" ? 99 : how === "some" ? ri(0, H.target(p)) : 0; for (let i = 0; i < n; i++) { const r = H.recordPass(H.loadPlan(), pg); if (r.done) break; } if (how === "all" || rnd() < 0.5) { const q = H.loadPlan(); if (H.needTest(q, pg)) H.markTested(q, pg); } } };
const doRevRead = (how) => { if (how === "all" || rnd() < 0.5) { const q = H.loadPlan(); for (let r; (r = H.quizOwed(H.loadPlan())); ) H.quizPassed(H.loadPlan(), r); } let p = H.loadPlan(); for (const pg of [...H.nearPages(p), ...p.day.farPages]) { if (how === "none" || (how === "some" && rnd() < 0.5)) continue; for (let i = 0; i < 25; i++) { const r = H.recordPass(H.loadPlan(), pg); if (r.role === null || r.done) break; } } };
const doRev = (how) => { doRevRead(how); if (how === "none") return; const q = H.loadPlan(); for (const pg of [...H.nearPages(q), ...q.day.farPages]) if ((how === "all" || rnd() < 0.5) && H.needTest(H.loadPlan(), pg)) H.markTested(H.loadPlan(), pg); for (let r; (how === "all" || rnd() < 0.5) && (r = H.quizOwed(H.loadPlan())) && H.readDone(H.loadPlan(), r); ) H.quizPassed(H.loadPlan(), r); };
/** single readings counted and taken back, page by page and by whole rounds */
const doBits = () => { for (let k = ri(0, 6); k > 0; k--) { const p = H.loadPlan(), role = rnd() < 0.5 ? "near" : "far", pgs = role === "near" ? H.nearPages(p) : p.day.farPages; if (!pgs.length) continue; const x = rnd(); if (x < 0.4) H.recordPass(p, pick(pgs)); else if (x < 0.6) H.unpassPage(p, role, pick(pgs)); else if (x < 0.8) H.bumpReview(p, role); else H.unbumpReview(p, role); } };
const span = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const randomMem = () => { const s = new Set(); for (let k = ri(0, 6); k > 0; k--) { const a = ri(1, 604); for (const x of span(a, Math.min(604, a + ri(0, 60)))) s.add(x); } return [...s]; };

// ---- A. every plan, done fully every day, memorizes exactly what was not memorized, in the plan's order ----
for (let run = 0; run < 60; run++) {
  seed = 1000 + run; reset(); now = new Date(2026, 0, 1, 10).getTime();
  const pre = randomMem(), dir = rnd() < 0.5 ? 1 : -1, start = ri(1, 604), perDay = pick([0.5, 1, 2, 3, 7, 20]);
  const p0 = H.loadPlan(); H.setMemorized(p0, pre, true); H.savePlan(p0);
  let p = H.setupPlan({ dir, start, perDay, reps: pick([0, 1, 3]), near: pick([0, 3, 5]), far: pick([0, 4, 10]), farBy: pick(["pages", "days", "juz"]), farJuz: pick([1, 2, 4]), revOrder: pick(["auto", "page", "round"]), farDays: 7, before: 0, gate: rnd() < 0.5, test: { new: rnd() < 0.5, near: pick(["off", "quiz"]), far: pick(["off", "quiz"]) }, method: "page" });
  const tag = `A${run}(dir ${dir}, start ${start}, ${perDay}/day, pre ${pre.length})`;
  check(p, tag + " d0", null);
  const preSet = new Set(pre), given = [];
  let days = 0, prev;
  while (days < 2600) {
    p = H.loadPlan();
    for (const pg of p.day.newPages) { if (preSet.has(pg)) bad(`${tag} day ${days}: page ${pg} was memorized before the plan and is given as new`); if (given[given.length - 1] !== pg && !given.includes(pg)) given.push(pg); }
    if (!p.day.newPages.length && !(p.day.heldPages ?? []).length) break;
    doRev("all"); doNew("all");
    prev = H.loadPlan().day; now += 86400000; days++;
    p = H.ensureDay(H.loadPlan()); check(p, `${tag} day ${days}`, prev);
  }
  p = H.loadPlan();
  if (p.memorized.length !== 604) bad(`${tag}: ended with ${p.memorized.length} pages memorized after ${days} days`);
  if (given.length !== 604 - preSet.size) bad(`${tag}: gave ${given.length} new pages, ${604 - preSet.size} were not memorized`);
  const want = H.planOrder(dir, start).filter((pg) => !preSet.has(pg));
  if (given.join() !== want.join()) bad(`${tag}: the new pages did not come in the plan's order (first difference at ${given.findIndex((x, i) => x !== want[i])})`);
  if (perDay >= 1 && days > Math.ceil((604 - preSet.size) / perDay) + 1) bad(`${tag}: took ${days} days`);
}
console.log("A done:", fails ? fails + " failures" : "ok");

// ---- B. chaos: random amounts done, days skipped, settings changed, pages added to and taken out of what is memorized ----
const f0 = fails;
for (let run = 0; run < 150; run++) {
  seed = 5000 + run; reset(); now = new Date(2026, 0, 1, 10).getTime();
  const p0 = H.loadPlan(); H.setMemorized(p0, randomMem(), true); H.savePlan(p0);
  const opt = () => ({ dir: rnd() < 0.5 ? 1 : -1, start: ri(1, 604), perDay: pick([0.5, 1, 1, 2, 3, 5]), reps: pick([0, 1, 2, 5]), near: pick([0, 2, 5, 10]), far: pick([0, 3, 10]), farBy: pick(["pages", "days", "juz"]), farJuz: pick([1, 2, 4]), revOrder: pick(["auto", "page", "round"]), farDays: pick([3, 7, 30]), before: 0, gate: rnd() < 0.5, strict: rnd() < 0.3, test: { new: rnd() < 0.4, near: pick(["off", "tasmee", "quiz"]), far: pick(["off", "off", "quiz"]), maxNear: 1, maxFar: 2, qn: 2, qlen: 2 }, revReps: pick([1, 1, 3]), nearReps: pick([1, 2]), method: "page" });
  let o = opt();
  let p = H.setupPlan(o);
  check(p, `B${run} d0`, null);
  for (let day = 1; day <= 120; day++) {
    const tag = `B${run} day ${day}`;
    doRev(pick(["all", "all", "some", "none"])); doNew(pick(["all", "all", "some", "none"]));
    doBits(); check(H.loadPlan(), `B${run} day ${day} after counting`, undefined);
    let prev = H.loadPlan().day;
    const r = rnd();
    if (r < 0.10) { // pages marked memorized (sometimes today's new page itself)
      p = H.loadPlan(); const a = rnd() < 0.3 && p.day.newPages.length ? p.day.newPages[0] : ri(1, 604);
      H.setMemorized(p, span(a, Math.min(604, a + ri(0, 12))), true); H.savePlan(p); check(H.loadPlan(), tag + " after adding", undefined); prev = undefined;
    } else if (r < 0.18) { // pages taken out
      p = H.loadPlan(); const m = p.memorized; if (m.length) { const a = pick(m); H.setMemorized(p, span(a, Math.min(604, a + ri(0, 8))), false); H.savePlan(p); check(H.loadPlan(), tag + " after removing", undefined); }
    } else if (r < 0.26) { // the plan's amounts changed
      const n = opt(); o = { ...o, perDay: n.perDay, reps: n.reps, near: n.near, far: n.far, farBy: n.farBy, farJuz: n.farJuz, revOrder: n.revOrder, farDays: n.farDays, gate: n.gate, strict: n.strict, test: n.test, revReps: n.revReps, nearReps: n.nearReps };
      const extra = rnd() < 0.4 ? (() => { const cur = H.loadPlan(); const a0 = rnd() < 0.4 && cur.day.newPages.length ? cur.day.newPages[0] : ri(1, 604); return span(a0, Math.min(604, a0 + ri(0, 6))); })() : undefined;
      p = H.setupPlan({ ...o, extra }, H.loadPlan()); check(p, tag + " after settings", undefined); wholeJuz(p, tag); prev = undefined;
      if (extra) for (const pg of extra) if (!p.memorized.includes(pg)) bad(`${tag}: page ${pg} added in the plan's settings is not memorized`);
    } else if (r < 0.29) { // a new start or direction
      const n = opt(); o = { ...o, dir: n.dir, start: n.start };
      p = H.setupPlan(o, H.loadPlan()); check(p, tag + " after a new start", undefined); prev = undefined;
    }
    if (prev === undefined) prev = H.loadPlan().day;
    now += 86400000 * (rnd() < 0.1 ? ri(2, 4) : 1);
    p = H.ensureDay(H.loadPlan()); check(p, tag, prev);
    const first = JSON.stringify(H.loadPlan().day), again = JSON.stringify(H.ensureDay(H.loadPlan()).day); if (again !== first) bad(tag + " the day changed when opened again");
  }
}
console.log("B done:", fails - f0 ? fails - f0 + " failures" : "ok");

// ---- C. المراجعة goes round fairly: done every day, no page waits much longer than a full round ----
const f1 = fails;
for (let run = 0; run < 12; run++) {
  seed = 9000 + run; reset(); now = new Date(2026, 0, 1, 10).getTime();
  const n = pick([40, 100, 250]), far = pick([3, 10]), near = pick([0, 5]);
  const p0 = H.loadPlan(); H.setMemorized(p0, span(1, n), true); H.savePlan(p0);
  let p = H.setupPlan({ dir: 1, start: n + 1, perDay: 1, reps: 1, near, far, before: 0 });
  const last = new Map(); let worst = 0;
  for (let day = 1; day <= 200; day++) {
    p = H.loadPlan(); for (const pg of p.day.farPages) { if (last.has(pg)) worst = Math.max(worst, day - last.get(pg)); last.set(pg, day); }
    doRev("all"); now += 86400000; H.ensureDay(H.loadPlan()); // (the new page is left: what is memorized stays the same size)
  }
  const pool = n - near, round = Math.ceil(pool / far);
  if (worst > round + 1) bad(`C${run}: ${n} pages, ${far} a day: a page waited ${worst} days, a round is ${round}`);
  if (last.size < pool) bad(`C${run}: only ${last.size} of ${pool} pages were ever reviewed`);
}
console.log("C done:", fails - f1 ? fails - f1 + " failures" : "ok");

// ---- D. ورد التثبيت: every page of what is memorized comes round, in order, and rounds are counted ----
const f2 = fails;
for (let run = 0; run < 40; run++) {
  seed = 12000 + run; reset(); now = new Date(2026, 0, 1, 10).getTime();
  let mem = [...new Set(randomMem().concat([ri(1, 604)]))];
  let t = T.cleanThabit({ enabled: true, perDay: pick([1, 3, 10, 40]), reps: pick([1, 3]), src: "mem" });
  const seen = new Map(); let givenN = 0, turns = 0;
  for (let day = 1; day <= 150; day++) {
    t = T.ensureThabit(t, mem);
    const pool = T.thabitPool(t, mem);
    if (dup(t.day.pages)) bad(`D${run} day ${day}: a page twice`);
    for (const pg of t.day.pages) { if (!pool.includes(pg)) bad(`D${run} day ${day}: page ${pg} is not memorized`); seen.set(pg, (seen.get(pg) ?? 0) + 1); }
    if (t.day.pages.length < Math.min(t.perDay, pool.length)) bad(`D${run} day ${day}: ${t.day.pages.length} pages of ${t.perDay}`);
    givenN += t.day.pages.length; turns += t.day.pages.length / Math.max(1, pool.length);
    for (const pg of t.day.pages) for (let i = 0; i < t.reps; i++) T.thabitPass(t, pg);
    if (rnd() < 0.05 && mem.length > 3) { const x = pick(mem); mem = mem.filter((y) => y !== x); if (T.thabitSync) T.thabitSync(t, mem); if (t.day.pages.includes(x)) bad(`D${run} day ${day}: page ${x} was taken out of what is memorized and is still in today's wird`); }
    now += 86400000;
  }
  const counts = [...seen.values()];
  const poolNow = T.thabitPool(t, mem);
  for (const pg of poolNow) if (!seen.has(pg) && givenN >= poolNow.length + t.perDay) bad(`D${run}: page ${pg} never came`);
  if (Math.max(...counts) - Math.min(...poolNow.map((pg) => seen.get(pg) ?? 0)) > 2) bad(`D${run}: uneven rounds (${Math.min(...counts)}–${Math.max(...counts)})`);
  const expect = Math.floor(turns);
  if (Math.abs(t.rounds - expect) > 2) bad(`D${run}: counted ${t.rounds} rounds, about ${expect} were done`);
}
console.log("D done:", fails - f2 ? fails - f2 + " failures" : "ok");
console.log(fails ? `${fails} FAILED` : "all passed");
