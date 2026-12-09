import fs from "fs";
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v2/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D } = await import("./bundle.mjs"); await D.loadData();
let now = new Date(2026, 11, 1, 10).getTime(); const RD = Date; globalThis.Date = class extends RD { constructor(...a) { super(...(a.length ? a : [now])); } static now() { return now; } };
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const reset = () => { for (const k of Object.keys(store)) delete store[k]; };
// preview = reality, new plan with pages before + scattered (overlapping) + pages marked on the map earlier
reset(); store["tasmee.hifz"] = JSON.stringify({ enabled: false, memorized: [10, 11, 600] });
const o = { start: 562, dir: -1, perDay: 1, reps: 1, near: 5, far: 10, farBy: "days", farDays: 6, before: 40, extra: [1, 2, 3, 600, 601] };
const pv = H.previewReview(o);
let p = H.setupPlan(o);
const realPool = p.memorized.length - H.nearPages(p).length;
ok(pv.mem === p.memorized.length && pv.pool === realPool, `preview ${JSON.stringify(pv)} = real mem ${p.memorized.length}, pool ${realPool}`);
ok(H.farCount(p) === Math.ceil(realPool / 6) && p.day.farPages.length === H.farCount(p), `by days: ${H.farCount(p)} pages a day = ceil(${realPool}/6)`);
// a full pass really takes farDays days: every pool page reviewed once within 6 days
const seen = new Set(); const pool0 = new Set(p.memorized.filter((x) => !H.nearPages(p).includes(x)));
for (let d = 0; d < 6; d++) { for (const pg of p.day.farPages) { seen.add(pg); H.recordPass(H.loadPlan(), pg); } now += 86400000; p = H.ensureDay(H.loadPlan()); }
ok([...pool0].every((x) => seen.has(x)), `all ${pool0.size} review pages seen in 6 days (saw ${seen.size})`);
// it grows with what is memorized
const c0 = H.farCount(p); for (let d = 0; d < 12; d++) { for (const pg of p.day.newPages) H.recordPass(H.loadPlan(), pg); now += 86400000; p = H.ensureDay(H.loadPlan()); }
ok(H.farCount(p) > c0 || Math.ceil((p.memorized.length - 5) / 6) === H.farCount(p), `after 12 more pages: ${c0} → ${H.farCount(p)} a day (pool ${p.memorized.length - 5})`);
// preview when editing: adding scattered pages, today's page not counted
const pv2 = H.previewReview({ ...o, extra: [300, 301] }, H.loadPlan()); const p2 = H.setupPlan({ ...o, before: 0, extra: [300, 301] }, H.loadPlan());
ok(pv2.mem === p2.memorized.length, `edit preview mem ${pv2.mem} = real ${p2.memorized.length}`);
// by pages: days = ceil(pool / far)
const p3 = H.setupPlan({ ...o, farBy: "pages", far: 10, before: 0 }, H.loadPlan()); ok(H.farCount(p3) === 10 && p3.day.farPages.length === 10, "by pages: 10 a day");
// nothing memorized
reset(); const pv0 = H.previewReview({ start: 1, dir: 1, near: 5, before: 0 }); ok(pv0.pool === 0 && pv0.mem === 0, "empty: pool 0");
console.log(fails ? fails + " FAILED" : "all passed");
