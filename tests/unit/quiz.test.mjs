globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" }; globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
const { quiz: Q } = await import("./bundle.mjs");
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
// a seeded generator, so the counts are the same on every run
let seed = 12345; const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const now = Date.UTC(2026, 11, 3), DAY = 86400000;
const range = (pg) => [pg * 10, pg * 10 + 9]; // ten ayahs a page
const pages = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
const lastAll = (d) => new Map(pages.map((p) => [p, now - d * DAY]));
const run = (o, n = 20000) => { const c = new Map(), w = { ayah: 0, page: 0, old: 0, "": 0 }, ids = new Map(); for (let i = 0; i < n; i++) { const q = Q.pickQuiz({ pages, range, asked: [], now, rnd, ...o }); c.set(q.page, (c.get(q.page) ?? 0) + 1); w[q.why]++; ids.set(q.id, (ids.get(q.id) ?? 0) + 1); } return { c, w, ids }; };
// 1. nothing known: every page about as often as the others
let r = run({ weak: new Map(), last: lastAll(0) });
ok([...r.c.values()].every((x) => Math.abs(x - 2000) < 200), `even pages when nothing is known: ${[...r.c.values()].join(" ")}`);
ok(r.w[""] === 20000, "no reason given when nothing is known");
// 2. one page with two weak ayahs: weight 5 against 1
r = run({ weak: new Map([[4, [42, 47]]]), last: lastAll(0) });
const exp = 20000 * 5 / 14;
ok(Math.abs(r.c.get(4) - exp) < exp * 0.06, `page with 2 weak ayahs asked ${r.c.get(4)} of 20000 (expected about ${Math.round(exp)}, an even draw gives 2000)`);
const onWeak = (r.ids.get(42) ?? 0) + (r.ids.get(47) ?? 0);
ok(onWeak / r.c.get(4) > 0.7 && onWeak / r.c.get(4) < 0.82, `on that page the weak ayahs are asked ${(100 * onWeak / r.c.get(4)).toFixed(0)}% of the time (0.7 + 0.3 x 2/10 = 76%)`);
ok(r.w.ayah === onWeak && r.w.page === r.c.get(4) - onWeak, "the reason says weak ayah or page with a mistake, as picked");
// 3. a page left for 21 days: weight 4 against 1; one never recited counts as 30 days but gives no "since" reason
const last = lastAll(0); last.set(7, now - 21 * DAY); last.delete(9);
r = run({ weak: new Map(), last });
ok(Math.abs(r.c.get(7) - 20000 * 4 / 16) < 400 && Math.abs(r.c.get(9) - 20000 * 4 / 16) < 400, `old page ${r.c.get(7)}, never recited ${r.c.get(9)} of 20000 (expected about ${Math.round(20000 * 4 / 16)} each)`);
ok(r.w.old === r.c.get(7), "the reason 'not recited since' only for the page with a known date");
// 4. the weight has a ceiling: 10 weak ayahs and a year away is 8, not more
ok(Q.quizWeight(10, 365) === 8 && Q.quizWeight(0, 0) === 1 && Q.quizWeight(1, 7) === 4, `weights: ${Q.quizWeight(10, 365)} ${Q.quizWeight(0, 0)} ${Q.quizWeight(1, 7)}`);
// 5. no repeat while the page has other ayahs; when all were asked, it still answers
const one = { pages: [3], weak: new Map([[3, [31]]]), last: new Map(), range, now, rnd };
const asked = []; const got = new Set();
for (let i = 0; i < 10; i++) { const q = Q.pickQuiz({ ...one, asked }); got.add(q.id); asked.push(q.id); }
ok(got.size === 10, `ten draws on a ten-ayah page give ten different ayahs (${got.size})`);
const q = Q.pickQuiz({ ...one, asked });
ok(q.id >= 30 && q.id <= 39, "when every ayah was asked it starts over");
// 6. a single page with a single ayah, and an empty weak map
const s = Q.pickQuiz({ pages: [5], weak: new Map(), last: new Map(), range: () => [77, 77], asked: [77], now, rnd });
ok(s.id === 77 && s.page === 5, "one page, one ayah");
console.log(fails ? `${fails} FAILED` : "all passed");
