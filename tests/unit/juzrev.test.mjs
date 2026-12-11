// 7.18: the page's surah by most of the page; المراجعة بالأجزاء; the order pages read several times are gone through
globalThis.location = { href: "http://x/" }; globalThis.document = { baseURI: "http://x/" };
const store = {}; globalThis.localStorage = { getItem: (k) => store[k] ?? null, setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] };
import fs from "fs";
globalThis.fetch = async () => ({ ok: true, json: async () => JSON.parse(fs.readFileSync("/home/claude/app/web2/public/v3/reference/ref-v3.json", "utf8")) });
const { hifz: H, data: D } = await import("./bundle.mjs");
await D.loadData();
let fails = 0; const ok = (c, m) => { if (!c) { fails++; console.log("FAIL:", m); } else console.log("ok  :", m); };
// ---- the page's surah
const bare = (s) => s.replace(/[\u064B-\u0652\u0670]/g, ""), nm = (p) => bare(D.surahName(D.surahOfPage(p)));
// page 589 begins with the end of المطففين (83) and is mostly الانشقاق (84); 604 has three surahs, الفلق the longest
ok(D.firstSurahOfPage(589) === 83 && D.surahOfPage(589) === 84 && D.pageHead(589).a === 1, `page 589: ${nm(589)} ${D.pageHead(589).a}`);
ok(D.surahOfPage(604) === 113 && D.surahOfPage(590) === 85, `pages 590, 604: ${nm(590)}, ${nm(604)}`);
ok(nm(2) === "البقرة" && nm(1) === "الفاتحة", `pages 1, 2: ${nm(1)}, ${nm(2)}`);
let diff = 0; for (let p = 1; p <= 604; p++) { const h = D.pageHead(p), [a, b] = D.pageRange(p); let found = false; for (let i = a; i <= b; i++) { const y = D.ayahAt(i); if (y.s === h.s && y.a === h.a) found = true; } if (!found) fails++, console.log("FAIL: head not on page", p); if (h.s !== D.firstSurahOfPage(p)) diff++; }
ok(diff > 20 && diff < 120, `pages named by a surah other than the one they begin in: ${diff}`);
// ---- by juz: memorized from the end, juz 30 and 29 whole, half of 28 (pages 552..561), الجوار 3
const mem = []; for (let p = 604; p >= 552; p--) mem.push(p);
const mk = (o = {}) => { delete store["tasmee.hifz"]; H.setupPlan({ dir: -1, start: 551, perDay: 1, reps: 1, near: 3, far: 5, farBy: "juz", farJuz: 1, before: 0, extra: mem, fresh: true, ...o }); return H.ensureDay(H.loadPlan()); };
let p = mk();
const jz = (pl) => [...new Set(pl.day.farPages.map(H.juzOfPage))];
ok(jz(p).join() === "30" && p.day.farPages.length === 23, `first day: juz ${jz(p)} alone, ${p.day.farPages.length} pages`);
const again = H.ensureDay(H.loadPlan()); ok(again.day.farPages.join() === p.day.farPages.join(), "the same when asked again");
// part of it read: still today's, whole
for (const x of p.day.farPages.slice(0, 5)) H.recordPass(p, x);
p = H.setupPlan({ dir: -1, start: p.start, perDay: 1, reps: 1, near: 3, far: 5, farBy: "juz", farJuz: 1, before: 0 }, H.loadPlan());
ok(jz(p).join() === "30" && p.day.farPages.length === 23 && p.day.farDone.length === 5, "after 5 pages read and the plan saved again: the same juz, 5 done");
// the next days
const next = (pl) => { for (const x of [...pl.day.farPages]) H.recordPass(pl, x); const q = H.loadPlan(); q.day.key = "2000-1-1"; for (const k in q.lastRev) q.lastRev[k] -= 864e5; for (const k in q.juzDone ?? {}) q.juzDone[k] -= 1; H.savePlan(q); return H.ensureDay(H.loadPlan()); };
p = next(p); ok(jz(p).join() === "29", `second day: juz ${jz(p)}`);
p = next(p); const d3 = jz(p).join();
ok(d3 === "28" && p.day.farPages.every((x) => p.memorized.includes(x) && !H.nearPages(p).includes(x)) && p.day.farPages.length < 12, `third day: juz ${d3}, only what is memorized of it (${p.day.farPages.length} pages)`);
p = next(p); ok(jz(p).join() === "30", `fourth day: back to juz ${jz(p)}`);
// two a day; an unfinished juz comes back
p = mk({ farJuz: 2 }); ok(jz(p).sort().join() === "29,30", `two a day: ${jz(p).sort()}`);
p = mk(); H.recordPass(p, p.day.farPages[0]); { const q = H.loadPlan(); q.day.key = "2000-1-1"; for (const k in q.lastRev) q.lastRev[k] -= 864e5; for (const k in q.juzDone ?? {}) q.juzDone[k] -= 1; H.savePlan(q); p = H.ensureDay(H.loadPlan()); }
ok(jz(p).join() === "30", `a juz left unfinished is the next day's again: ${jz(p)}`);
// the default is untouched
p = mk({ farBy: "pages" }); ok(p.day.farPages.length === 5 && !p.day.farJuz, "by pages: 5 pages as before");
// ---- the order
const mk2 = (o = {}) => { delete store["tasmee.hifz"]; H.setupPlan({ dir: 1, start: 21, perDay: 1, reps: 1, near: 2, far: 4, revReps: 3, before: 20, ...o }); return H.ensureDay(H.loadPlan()); };
p = mk2(); const f = [...p.day.farPages];
ok(H.revStyle(p, "far") === "page" && H.revNext(p, "far") === f[0], "nothing read: page by page, from the first");
H.recordPass(p, f[0]); ok(H.revStyle(p, "far") === "page" && H.revNext(p, "far") === f[0], "one page once: still page by page, the same page");
H.recordPass(p, f[1]); ok(H.revStyle(p, "far") === "round" && H.loadPlan().revSeen === "round", "then the next page once: rounds");
ok(H.revNext(p, "far") === f[2] && H.revNext(p, "far", f[1]) === f[2], "continue from the third page");
H.recordPass(p, f[2]); H.recordPass(p, f[3]); ok(H.revNext(p, "far") === f[0] && H.revStyle(p, "far") === "round", "a round done: the first page again, still rounds");
p = mk2(); H.recordPass(p, f[0]); H.recordPass(p, f[0]);
ok(H.revStyle(p, "far") === "page" && H.revNext(p, "far") === f[0], "a page twice, others unread: page by page, same page");
H.recordPass(p, f[0]); ok(H.revNext(p, "far") === f[1], "its times done: the next page");
p = mk2({ revOrder: "round" }); H.recordPass(p, f[0]); ok(H.revStyle(p, "far") === "round" && H.revNext(p, "far") === f[1], "chosen: rounds, whatever was read");
p = mk2({ revOrder: "page" }); H.recordPass(p, f[0]); H.recordPass(p, f[1]); ok(H.revStyle(p, "far") === "page" && H.revNext(p, "far") === f[0], "chosen: page by page");
// the whole-round button teaches nothing; one reading less of a page
p = mk2(); H.bumpReview(p, "far"); ok(!H.loadPlan().revSeen, "a round counted by hand is not taken as the reciter's way");
H.unpassPage(p, "far", f[1]); ok(H.revCount(p, f[1]) === 0 && H.revCount(p, f[0]) === 1, "one less of one page");
H.recordPass(p, f[0]); H.recordPass(p, f[0]); ok(p.day.farDone.includes(f[0]), "three readings: done");
H.unpassPage(p, "far", f[0]); ok(!p.day.farDone.includes(f[0]) && H.revCount(p, f[0]) === 2 && !p.lastRev[f[0]], "one less of a finished page: 2 of 3, not done");
console.log(fails ? `${fails} FAILED` : "all passed"); process.exit(fails ? 1 : 0);
