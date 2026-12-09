globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
const { khatm: K } = await import("./bundle.mjs");
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
const run = (days, per, from = 1) => { const g = []; for (let p = from; p <= 604; ) { const n = K.khatmGoal({ perDay: per, days }, p); g.push(Math.min(n, 604 - p + 1)); p += n; } return g; };
let g = run(30, 20); ok(g.length === 30 && g.slice(0, 26).every((x) => x === 20) && g.slice(26).join() === "21,21,21,21" && g.reduce((a, b) => a + b) === 604, "30 days: 26 days of 20, then four of 21: " + g.slice(24).join());
g = run(60, 10); ok(g.length === 60 && g.slice(0, 56).every((x) => x === 10) && g.slice(56).join() === "11,11,11,11", "60 days: 56 of 10, then four of 11");
for (const d of [7, 10, 15, 20]) { g = run(d, Math.floor(604 / d)); ok(g.length === d && g.reduce((a, b) => a + b) === 604, `${d} days: ${g[0]}…${g.at(-1)} a day, ${g.length} days`); }
g = run(undefined, 20); ok(g.length === 31 && g.at(-1) === 4, "by pages only (no days): as before, 31 days");
ok(K.daysLeft({ perDay: 20, days: 30, pos: 1 }) === 30 && K.daysLeft({ perDay: 20, days: 30, pos: 301 }) === 15, "daysLeft follows it");
K.startKhatm(20, 1, 30); let k = K.khatmToday(K.loadKhatm());
ok(k.days === 30 && K.khatmDay(k).goal === 20, "started: today's goal 20");
k.pos = 521; k.dayStart = 521; ok(K.khatmDay(k).goal === 21 && K.khatmDay(k).to === 541, "a day starting on page 521: 21 pages");
console.log(fails ? fails + " FAILED" : "all passed");
