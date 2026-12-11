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
// the headers of the printed mushaf of Madinah (read off the King Fahd Complex's page images, hafs-wasat), for every page
// that holds more than one surah
const HEAD = "106:5 221:11 235:11 255:14 267:16 293:17 312:20 359:24 385:27 396:28 404:29 434:34 440:36 458:39 467:40 489:43 502:46 515:49 520:50 523:51 528:53 531:55 534:56 537:56 545:59 551:61 554:63 564:68 566:68 568:69 570:71 575:73 577:75 578:75 580:77 583:78 587:82 589:84 591:86,87 592:88 594:90 595:91,92 596:93,94 597:95,96 598:97,98 599:99,100 600:101,102 601:103,104,105 602:106,107,108 603:109,110,111 604:112,113,114";
const head = new Map(HEAD.split(" ").map((x) => { const [p, s] = x.split(":"); return [Number(p), s]; }));
let bad = [], multi = 0;
for (let p = 1; p <= 604; p++) { const [a, b] = D.pageRange(p); const on = new Set(); for (let i = a; i <= b; i++) on.add(D.ayahAt(i).s); if (on.size > 1) multi++; const want = head.get(p) ?? (on.size === 1 ? String([...on][0]) : "?"); if (D.pageSurahs(p).join() !== want) bad.push(`${p}: ${D.pageSurahs(p)} ≠ ${want}`); }
ok(multi === 51 && head.size === 51 && !bad.length, `all 604 pages named as printed (51 with more than one surah)${bad.length ? ": " + bad.join(" | ") : ""}`);
ok(nm(604) === "الإخلاص" && D.pageNames(604).split(" و").length === 3 && D.pageHead(589).a === 1 && D.firstSurahOfPage(589) === 83, "604 names its three surahs; 589 is الانشقاق from its ayah 1");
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
ok(H.revStyle(p, "far") === "round" && H.revNext(p, "far") === f[0], "nothing read: rounds (the default), from the first");
H.recordPass(p, f[0]); ok(H.revStyle(p, "far") === "round" && H.revNext(p, "far") === f[1], "one page once: rounds, the next page");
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
