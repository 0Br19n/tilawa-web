// pages taken out of the memorized that were today's المراجعة: the day's review is filled again (7.16)
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
const { hifz: H } = await import("./bundle.mjs");
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
H.setupPlan({ dir: 1, start: 101, perDay: 1, reps: 1, near: 3, far: 20, before: 100 });
let p = H.ensureDay(H.loadPlan());
const far0 = [...p.day.farPages];
ok(far0.length === 20, `review today: ${far0.length} pages`);
// one page of it read, then 12 of the others taken out of the memorized
p.day.farDone.push(far0[0]); H.savePlan(p); p = H.loadPlan();
const out = far0.slice(5, 17);
const n = H.setMemorized(p, out, false); H.savePlan(p); p = H.loadPlan();
ok(n === 12 && out.every((x) => !p.memorized.includes(x)), "12 pages taken out");
ok(p.day.farPages.length === 20, `review is 20 pages again (was left at 8): ${p.day.farPages.length}`);
ok(out.every((x) => !p.day.farPages.includes(x)) && p.day.farPages.every((x) => p.memorized.includes(x)), "none of the pages taken out is in it, and all of it is memorized");
ok(far0.filter((x) => !out.includes(x)).every((x) => p.day.farPages.includes(x)) && p.day.farDone.includes(far0[0]), "what was left of today's review stays, with what was read of it");
ok(new Set(p.day.farPages).size === 20 && !p.day.farPages.some((x) => H.nearPages(p).includes(x)), "no page twice, none of الجوار");
// more taken out than there is left to give: as many as there are
H.setMemorized(p, p.memorized.slice(0, 70), false); H.savePlan(p); p = H.loadPlan();
ok(p.day.farPages.length <= 20 && p.day.farPages.every((x) => p.memorized.includes(x)), `after taking 70 more out: ${p.day.farPages.length} pages, all memorized`);
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
