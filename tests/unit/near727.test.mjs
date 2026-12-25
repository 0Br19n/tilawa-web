// 7.27: الجوار is the memorized pages next to the new page (by where they are, not by when they were added)
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async (u) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D } = await import("./bundle.mjs");
await D.loadData();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
const zumar = D.surahFirstPage(39), ghafir = D.surahFirstPage(40), fussilat = D.surahFirstPage(41);
const mid = zumar + 5;
const first5 = [zumar, zumar + 1, zumar + 2, zumar + 3, zumar + 4];
const fus = Array.from({ length: 6 }, (_, i) => fussilat + i);
for (const dir of [1, -1]) {
  // the owner's case: new from the middle of الزمر, its first pages memorized, and فصّلت added to what is memorized later
  reset();
  let p = H.setupPlan({ dir, reps: 1, near: 5, far: 2, before: 0, start: mid, perDay: 1, extra: first5 });
  ok(p.day.newPages[0] === mid, `dir ${dir}: the new page is the middle of الزمر (${mid})`);
  p.memorized = [...p.memorized, ...fus]; H.savePlan(p); // (as the map does: added at the end)
  p = H.loadPlan();
  ok(H.nearPages(p).join() === [...first5].reverse().join(), `dir ${dir}: الجوار is the five pages before the new one, nearest first: ${H.nearPages(p)}`);
  // …in whatever order they were added
  p.memorized = [...fus, ...first5.slice().reverse()]; H.savePlan(p); p = H.loadPlan();
  ok(H.nearPages(p).join() === [...first5].reverse().join(), `dir ${dir}: whatever the order they were added in`);
  // fewer before it than asked: the rest are the nearest memorized ones after it
  p.memorized = [zumar + 3, zumar + 4, ...fus]; H.savePlan(p); p = H.loadPlan();
  const n = H.nearPages(p);
  ok(n.length === 5 && n[0] === zumar + 4 && n[1] === zumar + 3, `dir ${dir}: two before, then the nearest others: ${n}`);
  ok(!n.includes(mid), "today's new page is never its own جوار");
}
// the usual run of a plan is as it was: the latest pages memorized
reset();
let p = H.setupPlan({ dir: 1, reps: 1, near: 3, far: 2, before: 0, start: 1, perDay: 1 });
for (let d = 0; d < 6; d++) { H.recordPass(H.loadPlan(), H.loadPlan().day.newPages[0]); const pl = H.loadPlan(); pl.day.key = "x"; H.savePlan(pl); p = H.ensureDay(H.loadPlan()); }
ok(H.nearPages(p).join() === "6,5,4" && p.day.newPages[0] === 7, "a plan from page 1 after six days: " + H.nearPages(p) + " new " + p.day.newPages);
console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
