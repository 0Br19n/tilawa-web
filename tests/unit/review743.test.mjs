// 7.43 (the other conversation's review of 7.42): the log cut at its size keeps «الأيام المتتالية»; «مسح السجل»
// takes المتشابهات too.
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {};
globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
const { store: S } = await import(process.env.BUNDLE ?? "./bundle.mjs");
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
const DAY = 864e5, noon = new Date(); noon.setHours(12, 0, 0, 0);
const take = (t) => ({ start: t, ms: 60000, ayahs: [1, 2, 3], mistakes: [] });
// 101 days in a row, 20 takes a day: 2020 takes, over the 1500 kept
const all = [];
for (let d = 100; d >= 0; d--) for (let i = 0; i < 20; i++) all.push(take(noon.getTime() - d * DAY + i * 1000));
S.state.sessions = all;
const kept = S.state.sessions;
ok(kept.length === 1500, "the log is kept to 1500 takes: " + kept.length);
ok(S.stats().streak === 101, "and the days in a row are still 101: " + S.stats().streak);
// one more take today: nothing changes
S.addSession(take(noon.getTime() + 60000));
ok(S.stats().streak === 101, "after one more take: " + S.stats().streak);
// under the size: nothing is cut and nothing remembered
for (const k of Object.keys(store)) delete store[k];
S.state.sessions = all.slice(-300);
ok(S.state.sessions.length === 300 && !store["tasmee.streak0"], "a log under its size is left as it is");
// the storage full: the cut to 80 keeps the days too
for (const k of Object.keys(store)) delete store[k];
S.state.sessions = all.slice(-1000);
const was = S.stats().streak;
let fullOnce = true; const set0 = localStorage.setItem;
localStorage.setItem = (k, v) => { if (k === "tasmee.x" && fullOnce) { fullOnce = false; throw new Error("full"); } return set0(k, v); };
ok(S.safeSet("tasmee.x", "1") === true && JSON.parse(store["tasmee.sessions"]).length === 80, "storage full: the log is cut to 80 takes and the write goes through");
localStorage.setItem = set0;
ok(S.stats().streak === was && was === 50, "and the days in a row stay " + was + ": " + S.stats().streak);
// «مسح السجل»
store["tasmee.similar"] = JSON.stringify({ a: 1 });
S.clearAll();
ok(!("tasmee.similar" in store) && !("tasmee.sessions" in store), "«مسح السجل» takes المتشابهات with the rest");
store["tasmee.similar"] = JSON.stringify({ a: 1 });
S.forgetAllMistakes();
ok(!("tasmee.similar" in store), "and so does forgetting every mistake");
console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
