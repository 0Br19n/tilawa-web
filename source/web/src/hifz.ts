// ورد الحفظ: الجديد (new pages repeated N times), الجوار (the last N memorized pages), المراجعة (a rotating window over older memorized pages).
import { safeSet } from "./store";
import { snapDay, logW } from "./wlog";
import { TOTAL_PAGES, arNum, ayahId, dayKey, itemAt, juzOf, layoutVersion, pageOf, pageRange, pageSplit, surahFirstPage, surahs, surahAt, few, isHeldDay } from "./data";

export interface Day {
  key: string;
  late?: boolean;
  tested?: number[]; // new pages recited from memory (القيود)
  quizOk?: ("near" | "far")[]; // the quizzes passed today
  mustRead?: number[]; // pages to read with the mushaf before reciting them (or the quiz) again // (the strict rule) a wird of an earlier day, kept until it is done
  newPages: number[];
  reps: Record<number, number>;
  nearDone: number[];
  farPages: number[];
  farDone: number[];
  /** المراجعة بالأجزاء: the juz that are today's (kept for the day, whatever is read of them) */
  farJuz?: number[];
  /** half-page plans: 1 / 2 = which half of newPages[0] is today's; 0 = the page could not be halved, the whole page */
  half?: 0 | 1 | 2;
  /** «لا جديد قبل المراجعة»: today's new pages, held back until the review owed from an earlier day is done */
  heldPages?: number[];
  /** readings of today's الجوار and المراجعة pages so far, when each is read more than once */
  rrep?: Record<number, number>;
  /** a new page learnt by linking or by listening: the step it is at, and the readings of that step */
  drill?: Record<number, { s: number; n: number }>;
}
export interface Plan {
  enabled: boolean;
  start: number;
  startBy?: "surah" | "page"; // how the start was chosen (for the settings screen)
  startSurah?: number; // the surah that was picked (several short surahs can begin on the start page)
  dir: 1 | -1; // 1: from the start of the mushaf onwards, -1: from the end backwards (e.g. juz ʿAmma first)
  perDay: number; // pages of الحفظ per day (0.5 = half a page; 0 = no new pages: a wird of review only, 7.29)
  reps: number; // repetitions for each new page (0 = once)
  /** times each page of المراجعة is read (1 = once) */
  revReps?: number;
  /** times each page of الجوار is read (1 = once) */
  nearReps?: number;
  /** how a new page is learnt before its repetitions: as a whole, by linking its parts (ربط), or by listening
   *  to each part first and repeating it (تلقين) */
  method?: "page" | "link";
  talqin?: boolean; // every new page or part is heard from the reciter before it is read
  partReps?: number; joinReps?: number; // ربط: times for each part, and for the parts so far together
  test?: Test;
  near: number; // الجوار: how many of the latest memorized pages (0 = off)
  far: number; // المراجعة: pages per day from the older memorized ones (0 = off)
  farBy?: "pages" | "days" | "juz"; // المراجعة by a number of pages a day, by how many days a full pass over the memorized takes, or juz by juz
  farJuz?: number; // "juz": how many juz a day (1 to 4), each with only what is memorized of it
  juzDone?: Record<number, number>; // "juz": juz → the day (counted from 1970) it was last read whole in المراجعة
  revOrder?: "auto" | "page" | "round"; // pages read several times: each page all its times then the next, or all the pages then again
  revSeen?: "page" | "round"; // "auto": the way last seen in how the pages were read
  farDays?: number; // "days": go through all of the older memorized pages once every so many days
  memorized: number[]; // in the order they were memorized
  cursor: number; // the next page that will be given as new (0: nothing is left). Worked out, never the source of truth.
  lastRev: Record<number, number>; // page → when it was last reviewed (for fair rotation in المراجعة)
  day: Day | null;
  reminder: { on: boolean; h: number; m: number };
  /** no new page on a day after one whose الجوار and المراجعة were left unfinished, until they are done */
  gate?: boolean;
  strict?: boolean; // no new day's wird (new, الجوار, المراجعة) until the last one is done in full
}

const KEY = "tasmee.hifz";
export const DEFAULT_PLAN: Plan = {
  enabled: false, start: 1, dir: 1, perDay: 1, reps: 20, near: 5, far: 10,
  memorized: [], cursor: 1, lastRev: {}, day: null, reminder: { on: false, h: 20, m: 0 },
};

const int = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(+(v as number)) ? Math.min(hi, Math.max(lo, Math.round(+(v as number)))) : d);
const pages = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.filter((x) => Number.isInteger(x) && x >= 1 && x <= TOTAL_PAGES))] : []);
/** What was saved (or restored from a backup file) made safe to work with: a damaged plan must not break the app. */
function clean(raw: Partial<Plan> & Record<string, unknown>, own = false): Plan {
  const p: Plan = { ...DEFAULT_PLAN, ...raw, reminder: { ...DEFAULT_PLAN.reminder, ...((raw.reminder as object) ?? {}) } };
  delete (p as unknown as Record<string, unknown>).farPtr; // older versions kept a counter nothing read
  delete (p as unknown as Record<string, unknown>).pos; // …and a place in the order: the new pages are now found from what is memorized
  p.enabled = !!p.enabled;
  p.dir = p.dir === -1 ? -1 : 1;
  p.start = int(p.start, 1, TOTAL_PAGES, 1);
  p.perDay = p.perDay === 0.5 ? 0.5 : p.perDay === 0 ? 0 : int(p.perDay, 1, 20, 1); // (zero is a choice: no new pages; anything else unusable is one page)
  p.reps = int(p.reps, 0, 200, 20);
  p.near = int(p.near, 0, 60, 5);
  p.far = int(p.far, 0, 60, 10);
  p.farBy = p.farBy === "days" || p.farBy === "juz" ? p.farBy : "pages";
  p.farJuz = int(p.farJuz, 0, 4, 1); // (0: no المراجعة, as with pages)
  p.revOrder = p.revOrder === "page" || p.revOrder === "round" ? p.revOrder : "auto";
  if (p.revSeen !== "page" && p.revSeen !== "round") delete p.revSeen;
  if (p.juzDone) { const jd: Record<number, number> = {}; if (typeof p.juzDone === "object" && !Array.isArray(p.juzDone)) for (const [k, v] of Object.entries(p.juzDone)) { const j = Number(k); if (Number.isInteger(j) && j >= 1 && j <= 30 && typeof v === "number" && isFinite(v)) jd[j] = v; } p.juzDone = jd; }
  p.farDays = int(p.farDays, 0, 365, 7); // (0: no المراجعة)
  p.cursor = int(p.cursor, 0, TOTAL_PAGES, p.start);
  p.memorized = pages(p.memorized);
  { // (when each page was last reviewed: a time for a page of the mushaf, nothing else. Kept cheap: the plan is read often)
    const lr: Record<number, number> = p.lastRev && typeof p.lastRev === "object" && !Array.isArray(p.lastRev) ? { ...p.lastRev } : {};
    if (!own) for (const k in lr) { const t = lr[k]; if (typeof t !== "number" || !(t > 0) || !(+k >= 1 && +k <= TOTAL_PAGES) || !Number.isInteger(+k)) delete lr[k]; }
    p.lastRev = lr;
  }
  if (p.startBy !== undefined) p.startBy = p.startBy === "page" ? "page" : "surah";
  if (p.startSurah !== undefined && !(Number.isInteger(p.startSurah) && p.startSurah >= 1 && p.startSurah <= 114)) delete p.startSurah;
  p.gate = !!p.gate;
  p.strict = !!p.strict;
  p.revReps = int(p.revReps, 1, 20, 1);
  p.nearReps = int(p.nearReps, 1, 20, 1);
  // (التلقين was a method of its own: it is the linking method with listening turned on)
  if ((p.method as string) === "talqin") { p.method = "link"; p.talqin = true; }
  p.method = p.method === "link" ? "link" : "page";
  p.talqin = !!p.talqin;
  const cnt = (v: unknown, lo: number, d: number) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(10, Math.round(Number(v)))) : d);
  p.partReps = cnt(p.partReps, 1, 5); p.joinReps = cnt(p.joinReps, 0, 2);
  p.test = cleanTest(p.test);
  p.reminder = { on: !!p.reminder.on, h: int(p.reminder.h, 0, 23, 20), m: int(p.reminder.m, 0, 59, 0) };
  const d = p.day as Day | null;
  if (!d || typeof d !== "object" || typeof d.key !== "string" || !Array.isArray(d.newPages)) p.day = null;
  else p.day = { ...d, newPages: pages(d.newPages), reps: d.reps && typeof d.reps === "object" ? d.reps : {}, nearDone: pages(d.nearDone), farPages: pages(d.farPages), farDone: pages(d.farDone), heldPages: pages(d.heldPages), rrep: counts(d.rrep), drill: drills(d.drill) };
  if (p.day && !own) {
    // (what a backup file or an older version left in the day is made safe, like the rest)
    const dd = p.day, rp: Record<number, number> = {};
    for (const [k, n] of Object.entries(dd.reps)) if (Number.isInteger(+k) && +k >= 1 && +k <= TOTAL_PAGES && typeof n === "number" && n > 0) rp[+k] = Math.min(200, Math.round(n));
    dd.reps = rp;
    if (dd.half !== undefined && dd.half !== 0 && dd.half !== 1 && dd.half !== 2) delete dd.half;
    if (dd.tested !== undefined) dd.tested = pages(dd.tested);
    if (dd.mustRead !== undefined) dd.mustRead = pages(dd.mustRead);
    // (an older version kept one «passed» for both quizzes)
    if (dd.quizOk !== undefined) dd.quizOk = (dd.quizOk as unknown) === true ? ["near", "far"] : Array.isArray(dd.quizOk) ? [...new Set(dd.quizOk.filter((x) => x === "near" || x === "far"))] : [];
    if (dd.late !== undefined) { if (dd.late === true && p.strict) dd.late = true; else delete dd.late; }
  }
  return p;
}
function drills(v: unknown): Record<number, { s: number; n: number }> {
  const r: Record<number, { s: number; n: number }> = {};
  if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) {
    const o = x as { s?: unknown; n?: unknown };
    if (Number(k) >= 1 && Number(k) <= TOTAL_PAGES && typeof o?.s === "number" && typeof o?.n === "number") r[Number(k)] = { s: Math.max(0, Math.round(o.s)), n: Math.max(0, Math.round(o.n)) };
  }
  return r;
}
function counts(v: unknown): Record<number, number> {
  const r: Record<number, number> = {};
  if (v && typeof v === "object") for (const [k, n] of Object.entries(v)) if (Number(k) >= 1 && Number(k) <= TOTAL_PAGES && typeof n === "number" && n > 0) r[Number(k)] = Math.min(20, Math.round(n));
  return r;
}
/** the readings a page of الجوار or of المراجعة needs */
export const revTarget = (p: Plan, role: "near" | "far") => (role === "near" ? p.nearReps : p.revReps) ?? 1;
/** readings of a review page today (a page ticked done counts as all of them) */
export function revCount(p: Plan, page: number): number {
  const d = p.day;
  if (!d) return 0;
  const t = revTarget(p, d.farPages.includes(page) && !nearPages(p).includes(page) ? "far" : "near");
  if (d.nearDone.includes(page) || d.farDone.includes(page)) return t;
  return Math.min(t, d.rrep?.[page] ?? 0);
}
/** the plan as this session last wrote it: read back unchanged, its pages need no second look one by one (the plan is
 *  read very often; what comes from a backup file, an older version or anything else is always looked at in full) */
let ownJson = "";
export function loadPlan(): Plan {
  try {
    const v = localStorage.getItem(KEY);
    const p = JSON.parse(v ?? "null");
    return clean(p && typeof p === "object" ? p : {}, v !== null && v === ownJson);
  } catch { return clean({}); }
}
export function savePlan(p: Plan) {
  try { const v = JSON.stringify(p); if (safeSet(KEY, v)) ownJson = v; } catch {}
  // سجل الأوراد: the day as it now stands
  try { if (p.enabled && p.day) snapDay(daySnap(p)); } catch {}
}
function daySnap(p: Plan) {
  const d = p.day!, t = target(p);
  const part = (r: "near" | "far") => { const ts = tasmeeOf(p, r); return { pages: [...(r === "near" ? nearPages(p) : d.farPages)], done: [...(r === "near" ? d.nearDone : d.farDone)], ...(ts.all.length ? { test: ts.all, tested: ts.all.filter((x) => !ts.left.includes(x)) } : {}) }; };
  const quiz: { near?: boolean; far?: boolean } = {};
  for (const r of ["near", "far"] as const) if (hasQuiz(p, r)) quiz[r] = quizOk(p, r);
  return { key: d.key, nw: d.newPages.map((pg) => ({ p: pg, reps: d.reps[pg] ?? 0, of: t, ...(p.test?.new ? { test: true, tested: !!d.tested?.includes(pg) } : {}) })), near: part("near"), far: part("far"), quiz, ...(d.half ? { half: d.half } : {}) };
}

export const todayKey = dayKey;
export const target = (p: Plan) => Math.max(1, p.reps);

// ---- the order pages are memorized in ----
// forwards: page 1 to 604. backwards (from الناس): surah by surah from the end, but each surah from its first page
// to its last. A page shared by two surahs appears in both; it is memorized once, with whichever comes first.
let backSeq: number[] | null = null;
let backBlock: number[] = []; // for each entry of backSeq: the index where its surah's pages begin
let backFor = -1; // the page layout the order was built for (a printed mushaf can start a surah one page off)
const FORWARD = Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1);
function sequence(dir: 1 | -1): number[] {
  if (dir === 1) return FORWARD;
  if (!backSeq || backFor !== layoutVersion) {
    backFor = layoutVersion;
    backSeq = []; backBlock = [];
    for (let su = surahs.length; su >= 1; su--) {
      const from = backSeq.length;
      for (let pg = surahFirstPage(su); pg <= pageOf(ayahId(su, surahAt(su).n)); pg++) { backSeq.push(pg); backBlock.push(from); }
    }
  }
  return backSeq;
}
/** where a plan starting on `start` begins: backwards, the first surah (from the end) that begins on that page */
function startIndex(dir: 1 | -1, start: number): number {
  const seq = sequence(dir);
  if (dir === 1) return start - 1;
  const i = seq.findIndex((pg, j) => pg === start && backBlock[j] === j);
  return i >= 0 ? i : Math.max(0, seq.indexOf(start));
}
/**
 * The order a plan gives its new pages in, each page once: from the start to the end of the order, then round to what
 * comes before the start. Backwards from a page in the middle of a surah: that surah to its last page, then its
 * earlier pages, then the surah before it.
 */
let orderFor = "", orderIs: number[] = [];
export function planOrder(dir: 1 | -1, start: number): number[] {
  const seq = sequence(dir);
  const k = `${dir}:${start}:${layoutVersion}`;
  if (orderFor === k) return orderIs;
  const si = startIndex(dir, start), idx: number[] = [];
  const span = (a: number, b: number) => { for (let i = a; i < b; i++) idx.push(i); };
  if (dir === -1) {
    const bs = itemAt(backBlock, si);
    let be = si; while (be + 1 < seq.length && backBlock[be + 1] === bs) be++;
    span(si, be + 1); span(bs, si); span(be + 1, seq.length); span(0, bs);
  } else { span(si, seq.length); span(0, si); }
  const seen = new Set<number>(), out: number[] = [];
  for (const i of idx) { const pg = itemAt(seq, i); if (!seen.has(pg)) { seen.add(pg); out.push(pg); } }
  orderFor = k; orderIs = out;
  return orderIs;
}
/** the first page a plan from `start` would give as new, with these pages memorized (0: none is left) */
export function firstFree(dir: 1 | -1, start: number, memorized: Iterable<number>): number {
  const have = new Set(memorized);
  return planOrder(dir, start).find((pg) => !have.has(pg)) ?? 0;
}
/** what is memorized before a plan starts, put in the order the plan would have memorized it: الجوار is the latest
 * ones, so it is the pages next to where the new ones begin (those before the first new page, the nearest last) */
function orderForPlan(pgs: number[], dir: 1 | -1, start: number): number[] {
  // where the first new page is (the start itself may be memorized already)
  return orderAround(pgs, dir, start, firstFree(dir, start, new Set(pgs)));
}
/** …the same around a given page `anchor` (0: the plan's start) */
function orderAround(pgs: number[], dir: 1 | -1, start: number, anchor: number): number[] {
  const set = new Set(pgs);
  const seq = sequence(dir), s0 = startIndex(dir, start);
  let ai = anchor ? seq.indexOf(anchor, s0) : s0;
  if (ai < 0) ai = startIndex(dir, anchor);
  const seen = new Set<number>();
  const take = (a: number, b: number) => { const out: number[] = []; for (let i = a; i < b; i++) { const pg = itemAt(seq, i); if (set.has(pg) && !seen.has(pg)) { seen.add(pg); out.push(pg); } } return out; };
  const behind = take(0, ai), ahead = take(ai, seq.length);
  return [...ahead.reverse(), ...behind]; // further on: the farthest first; then what is before, the nearest last
}
/** today's new pages that were finished join the memorized ones; returns those still to do */
function settle(p: Plan, d: Day | null): number[] {
  const left: number[] = [];
  // a half-page day: the page is memorized once its second half (or an unsplittable whole) is done
  for (const pg of d?.newPages ?? []) {
    if (newDone(p, d!, pg) && d!.half !== 1) { if (!p.memorized.includes(pg)) p.memorized.push(pg); }
    else left.push(pg);
  }
  return left;
}
/** the `n` pages just before `start` in this order (for "memorized before the start") */
export function pagesBefore(dir: 1 | -1, start: number, n: number): number[] {
  const seq = sequence(dir), i = startIndex(dir, start), out: number[] = [];
  for (let j = i - 1; j >= 0 && out.length < n; j--) { const pg = itemAt(seq, j); if (!out.includes(pg) && pg !== start) out.unshift(pg); }
  return out;
}

/** The next `n` pages to memorize: the first ones in the plan's order that are not memorized (nor in `skip`, the
 * pages of the day). Looked for from the start every time, so a page taken out of what is memorized is given again,
 * and a page marked memorized is never given. */
function nextNew(p: Plan, n: number, skip: number[] = []): number[] {
  const out: number[] = [];
  if (n <= 0) return out;
  const have = new Set([...p.memorized, ...skip]);
  for (const pg of planOrder(p.dir, p.start)) {
    if (have.has(pg)) continue;
    out.push(pg);
    if (out.length >= n) break;
  }
  return out;
}
/** the page that comes after today's (kept in the plan for whoever reads it; nothing is decided from it) */
function setCursor(p: Plan) {
  p.cursor = nextNew(p, 1, [...(p.day?.newPages ?? []), ...(p.day?.heldPages ?? [])])[0] ?? 0;
}

/**
 * الجوار: the memorized pages next to today's new page, the nearest first: those just before it in the plan's order
 * (the surah's earlier pages, then what was memorized before them), and only when these are fewer than asked, the
 * nearest after it. By where the pages are, not by when each was added to what is memorized: the owner, memorizing
 * from the middle of الزمر with فصّلت marked memorized later, was given فصّلت instead of the pages before his new one.
 */
let nearFor = "", nearIs: number[] = [];
export function nearPages(p: Plan): number[] {
  if (!p.near || !p.memorized.length) return [];
  const news = p.day?.newPages ?? [], held = p.day?.heldPages ?? [];
  // where the new pages are: today's first one, else the next one the plan would give
  const anchor = news[0] ?? held[0] ?? (p.cursor || firstFree(p.dir, p.start, p.memorized));
  // (asked for again and again while a day is worked out: redone only when what it rests on has changed)
  let h = 0;
  for (const x of p.memorized) h = (h * 31 + x) | 0;
  const key = `${p.dir}:${p.start}:${anchor}:${p.near}:${layoutVersion}:${p.memorized.length}:${h}:${news.join()}:${held.join()}`;
  if (key !== nearFor) {
    const today = new Set([...news, ...held]);
    nearFor = key;
    nearIs = orderAround(p.memorized.filter((x) => !today.has(x)), p.dir, p.start, anchor).slice(-p.near).reverse();
  }
  return [...nearIs];
}

/** the older memorized pages, the ones المراجعة goes round */
function farPool(p: Plan) {
  const near = new Set(nearPages(p));
  const today = new Set(p.day?.newPages ?? []);
  return p.memorized.filter((x) => !near.has(x) && !today.has(x));
}
/** how many pages المراجعة gives a day: as set, or what it takes to go through them all in the chosen number of days
 *  (so it grows as more is memorized) */
export function farCount(p: Plan): number {
  if (p.farBy === "juz") return farWindow(p).length;
  if (p.farBy !== "days") return p.far;
  if (p.farDays === 0) return 0;
  const n = farPool(p).length;
  return n ? Math.ceil(n / Math.max(1, p.farDays ?? 7)) : 0;
}
/**
 * For the settings screen, before anything is saved: how many pages would be memorized with these choices, how many
 * of them الجوار takes, and how many are left for المراجعة to go round. Counted the way setupPlan builds the list.
 */
export function previewReview(o: { start: number; dir: 1 | -1; near: number; before: number; extra?: number[]; fresh?: boolean }, keep?: Plan): { mem: number; near: number; pool: number } {
  const set = new Set<number>(o.extra ?? []);
  if (keep) keep.memorized.forEach((x) => set.add(x));
  else {
    pagesBefore(o.dir, o.start, o.before).forEach((x) => set.add(x));
    const prior = loadPlan(); // pages marked on the map before there was a plan
    if (!prior.enabled && !o.fresh) prior.memorized.forEach((x) => set.add(x));
  }
  for (const x of keep?.day?.newPages ?? []) if (!keep!.memorized.includes(x)) set.delete(x); // today's new page is not memorized yet
  const mem = set.size, near = Math.min(Math.max(0, o.near), mem);
  return { mem, near, pool: mem - near };
}
/** the juz a page is of (by its first ayah) */
export const juzOfPage = (pg: number) => juzOf(pageRange(pg)[0]);
/**
 * المراجعة بالأجزاء: today's juz, and what is memorized of them. The juz come in turn: the one read whole longest ago
 * first (one left unfinished is not counted as read, so it comes again), and those never read in the order of
 * memorizing (from the end of the mushaf back, or from its beginning). Today's juz stay today's.
 */
const dayNum = (t = Date.now()) => Math.floor((t - new Date(t).getTimezoneOffset() * 60000) / 864e5);
/** (after any change in what was read of المراجعة) which of today's juz are read whole */
function syncJuzDone(p: Plan) {
  const d = p.day;
  if (!d?.farJuz || p.farBy !== "juz") return;
  const today = dayNum(), done = { ...(p.juzDone ?? {}) };
  for (const j of d.farJuz) {
    const pgs = d.farPages.filter((x) => juzOfPage(x) === j);
    if (pgs.length && pgs.every((x) => d.farDone.includes(x))) done[j] = today;
    else if (done[j] === today) delete done[j];
  }
  p.juzDone = done;
}
/**
 * (7.38) What is done of today's الجوار and المراجعة, worked out again after the plan or what is memorized changed: a
 * page read today stays done when it passes from one of the two to the other, and a page read as many times as is now
 * asked is done. Until 7.38 such a page kept its full count and was still asked for: the day at 100% with a reading
 * left, and a plan with «لا ورد قبل إتمام السابق» and one with «لا جديد قبل المراجعة» seeing it differently.
 * `was`: the pages that were done before the change.
 */
function syncDone(p: Plan, was: Iterable<number>) {
  const d = p.day;
  if (!d) return;
  const had = new Set(was), near = nearPages(p);
  const full = (x: number, role: "near" | "far") => {
    if (had.has(x)) return true;
    if ((d.rrep?.[x] ?? 0) < revTarget(p, role)) return false;
    markReviewed(p, x);
    return true;
  };
  d.nearDone = near.filter((x) => full(x, "near"));
  d.farDone = d.farPages.filter((x) => full(x, "far"));
  syncJuzDone(p);
}
function juzWindow(p: Plan): number[] {
  const pool = farPool(p), done = p.juzDone ?? {};
  const by = new Map<number, number[]>();
  for (const pg of pool) { const j = juzOfPage(pg); by.set(j, [...(by.get(j) ?? []), pg]); }
  if (p.farJuz === 0) { if (p.day) delete p.day.farJuz; return []; }
  const n = Math.max(1, Math.min(4, p.farJuz ?? 1));
  const age = (j: number) => done[j] ?? 0;
  const keep = (p.day?.farJuz ?? []).filter((j) => by.has(j)).slice(0, n);
  const rest = [...by.keys()].filter((j) => !keep.includes(j)).sort((a, b) => age(a) - age(b) || (p.dir === -1 ? b - a : a - b));
  const juz = [...keep, ...rest.slice(0, n - keep.length)];
  if (p.day) p.day.farJuz = juz;
  return juz.flatMap((j) => by.get(j)!).sort((a, b) => a - b);
}
function farWindow(p: Plan): number[] {
  if (p.farBy === "juz") return juzWindow(p);
  if (p.day?.farJuz) delete p.day.farJuz;
  const count = farCount(p);
  if (!count) return [];
  const pool = farPool(p);
  // The pages that have waited longest come first, and among those that have waited alike, in the mushaf's own order.
  // (7.39, the owner: «المراجعة فيها تخبيص»: until then, by the order they were put in the memorized list, which for
  // what was marked memorized at the plan's start goes back and forth: a day was الكهف to طه, then the last page of
  // الأنبياء and one of النازعات, and the next day the rest of الأنبياء.)
  const rev = p.lastRev ?? {};
  return pool
    .sort((a, b) => (rev[a] ?? 0) - (rev[b] ?? 0) || a - b)
    .slice(0, count)
    .sort((a, b) => a - b);
}

/** today's المراجعة filled up to its amount, `keep` kept in it. By juz the amount is the juz whole: nothing of them is
 *  left out for what was read of others (until 7.38 the pages left out were never asked for, and the juz counted read) */
function fillFar(p: Plan, keep: number[]): number[] {
  const more = farWindow(p).filter((x) => !keep.includes(x)), all = [...keep, ...more];
  return (p.farBy === "juz" ? all : all.slice(0, Math.max(farCount(p), keep.length))).sort((a, b) => a - b);
}

/** Roll the plan over to today: finished new pages join the memorized list, unfinished ones carry over. */
/** «لا ورد قبل إتمام السابق»: the late wird is all done, so today's own wird can be opened (asked for, not by itself:
 * the reciter who just caught up is told so first) */
export const lateDone = (p: Plan): boolean => { if (!p.day?.late) return false; const g = dayProgress(p); return g.done >= g.total && !p.day.heldPages?.length; };
export function openToday(p: Plan): Plan {
  if (!lateDone(p)) return p;
  p.day = { ...p.day!, key: "" }; delete p.day.late; // (a day that is over: today's is built after it, as on any morning)
  return ensureDay(p);
}
export function ensureDay(p: Plan, forKey?: string, save = true): Plan {
  if (!p.enabled) return p;
  if (forKey === undefined && isHeldDay(p.day?.key)) return p;
  const key = forKey ?? todayKey();
  if (p.day?.key === key) return p;
  // the strict rule: a wird left unfinished stays, whole, as today's — nothing new opens until it is done
  if (p.strict && p.day) {
    const g = dayProgress(p);
    if (g.done < g.total || p.day.heldPages?.length) {
      p.day = { ...p.day, key, late: true };
      if (save) savePlan(p);
      return p;
    }
  }
  // was the review of the last day left unfinished? (looked at as that day was, before its pages are settled)
  const owe = !!p.gate && !!p.day && !reviewDone(p);
  // pages held back on that day were given out (the cursor is past them) but not started: they are carried like
  // unfinished pages
  const prev: Day | null = p.day?.heldPages?.length ? { ...p.day, newPages: [...p.day.newPages, ...p.day.heldPages], heldPages: [] } : p.day;
  if (p.perDay === 0.5) { halfDay(p, key, prev); return finishDay(p, prev, owe, save); }
  // (only the first half of a page done, then the plan changed to whole pages: the page carries over)
  // (a page marked memorized in the meantime is not carried)
  let carry = settle(p, prev).filter((pg) => !p.memorized.includes(pg));
  // (الجديد set to zero: what was finished is memorized, and nothing unfinished is carried: no new pages at all)
  if (p.perDay === 0) carry = [];
  const reps: Record<number, number> = {};
  if (prev && prev.half === undefined) for (const pg of carry) reps[pg] = prev.reps[pg] ?? 0;
  if (carry.length < p.perDay) carry = [...carry, ...nextNew(p, p.perDay - carry.length, carry)];
  p.day = { key, newPages: carry, reps, nearDone: [], farPages: [], farDone: [] };
  // a page learnt by linking or by listening goes on from the step it reached
  if (prev?.drill && prev.half === undefined) { const dr: Record<number, { s: number; n: number }> = {}; for (const pg of carry) if (prev.drill[pg]) dr[pg] = prev.drill[pg]; if (Object.keys(dr).length) p.day.drill = dr; }
  p.day.farPages = farWindow(p);
  return finishDay(p, prev, owe, save);
}
/** «لا جديد قبل المراجعة»: on a day after unfinished review, the pages that would start fresh wait; a page already
 * begun (some repetitions done, or the same half carried over) stays, since it is not new any more. */
function finishDay(p: Plan, prev: Day | null, owe: boolean, save: boolean): Plan {
  const d = p.day!;
  if (owe) {
    const begun = (pg: number) => (prev?.reps[pg] ?? 0) > 0 && (d.half === undefined || (prev?.half === d.half && prev?.newPages[0] === pg));
    const held = d.newPages.filter((pg) => !begun(pg));
    if (held.length) {
      d.newPages = d.newPages.filter((pg) => !held.includes(pg));
      d.heldPages = held;
      for (const pg of held) delete d.reps[pg];
      d.farPages = farWindow(p); // (الجوار and المراجعة as they are without the held pages)
    }
  }
  setCursor(p);
  if (save) savePlan(p);
  return p;
}
/** the day's الجوار and المراجعة are all done (nothing to do counts as done) */
export function reviewDone(p: Plan): boolean {
  const d = p.day;
  if (!d) return true;
  return nearPages(p).every((x) => d.nearDone.includes(x)) && d.farPages.every((x) => d.farDone.includes(x)) && !quizOwed(p)
    && !tasmeeOf(p, "near").left.length && !tasmeeOf(p, "far").left.length;
}
/** The review owed is done (or the rule was turned off): the held pages become today's new pages. Returns whether
 * any were released. */
export function releaseHeld(p: Plan): boolean {
  const d = p.day;
  if (!d?.heldPages?.length) return false;
  if (p.gate && !reviewDone(p)) return false;
  d.newPages = [...d.newPages, ...d.heldPages];
  d.heldPages = [];
  // الجوار is the latest memorized pages apart from today's new ones: unchanged by this
  savePlan(p);
  return true;
}
/** What the wird will be on the next day if nothing more is done today (for the reminder, which fires while the app is closed). */
export function nextDaySummary(p: Plan): string {
  if (!p.enabled) return "";
  const c: Plan = JSON.parse(JSON.stringify(p));
  return summaryLine(ensureDay(c, "next", false));
}

/** Half a page a day: the first half, then the second half the next day, then the page joins the memorized ones. */
function halfDay(p: Plan, key: string, prev: Day | null): Plan {
  let page: number | undefined, half: 0 | 1 | 2 = 1, n = 0;
  if (prev?.half !== undefined && prev.newPages.length) {
    const pg = itemAt(prev.newPages, 0);
    const done = newDone(p, prev, pg);
    if (p.memorized.includes(pg)) { /* marked memorized in the meantime: the next page */ }
    else if (!done) { page = pg; half = prev.half; n = prev.reps[pg] ?? 0; }
    else if (prev.half === 1) { page = pg; half = 2; }
    else p.memorized.push(pg);
  } else if (prev) {
    // coming from whole pages: what was finished is memorized, the first unfinished page restarts as halves
    // (any other unfinished page is not memorized, so it is found again as the next one)
    page = settle(p, prev).filter((pg) => !p.memorized.includes(pg))[0];
  }
  if (page === undefined) { page = nextNew(p, 1)[0]; half = 1; }
  if (page !== undefined && half === 1 && !pageSplit(page)) { half = 0; n = 0; } // reps of a half don't count for the whole page
  p.day = { key, newPages: page !== undefined ? [page] : [], reps: page !== undefined && n ? { [page]: n } : {}, nearDone: [], farPages: [], farDone: [], half };
  const drill = page !== undefined ? prev?.drill?.[page] : undefined;
  if (page !== undefined && drill && prev?.half === half) p.day.drill = { [page]: drill };
  p.day.farPages = farWindow(p);
  return p;
}
export const halfName = (h?: number) => (h === 1 ? "النصف الأول" : h === 2 ? "النصف الثاني" : "");

/** Start (or restart) a plan; `before` pages just before the start count as already memorized. */
export function setupPlan(o: { start: number; startBy?: "surah" | "page"; startSurah?: number; dir: 1 | -1; perDay: number; reps: number; near: number; far: number; farBy?: "pages" | "days" | "juz"; farDays?: number; farJuz?: number; revOrder?: "auto" | "page" | "round"; before: number; extra?: number[]; gate?: boolean; revReps?: number; nearReps?: number; method?: "page" | "link"; talqin?: boolean; partReps?: number; joinReps?: number; test?: Partial<Test>; fresh?: boolean; strict?: boolean }, keep?: Plan): Plan {
  // (7.38: the app left open past midnight: today's wird is made first, by the plan's old amounts, so that what
  // yesterday owes is seen — «لا جديد قبل المراجعة» and «لا ورد قبل إتمام السابق» were passed by otherwise)
  if (keep) keep = ensureDay(keep);
  const p: Plan = { ...(keep ?? DEFAULT_PLAN), enabled: true, start: o.start, startBy: o.startBy ?? "surah", startSurah: o.startSurah, dir: o.dir, perDay: o.perDay, reps: o.reps, near: o.near, far: o.far, farBy: o.farBy ?? "pages", farDays: o.farDays ?? 7, farJuz: o.farJuz ?? keep?.farJuz ?? 1, revOrder: o.revOrder ?? keep?.revOrder ?? "auto" };
  p.gate = o.gate ?? keep?.gate ?? false;
  p.strict = o.strict ?? keep?.strict ?? false;
  p.revReps = Math.max(1, Math.min(20, Math.round(o.revReps ?? keep?.revReps ?? 1)));
  p.nearReps = Math.max(1, Math.min(20, Math.round(o.nearReps ?? keep?.nearReps ?? 1)));
  p.method = o.method ?? keep?.method ?? "page";
  p.talqin = o.talqin ?? keep?.talqin ?? false;
  p.partReps = o.partReps ?? keep?.partReps ?? 5; p.joinReps = o.joinReps ?? keep?.joinReps ?? 2;
  p.test = cleanTest(o.test ?? keep?.test);
  p.memorized = [...p.memorized]; p.lastRev = { ...p.lastRev };
  let wasHeld = false; // today's new pages were held back for the review, and today is rebuilt: they stay held
  const old = keep?.day ?? null; // today as it was: what was already reviewed stays ticked whatever is rebuilt
  // pages marked memorized on the map before there was a plan: memorized from elsewhere too
  const prior = keep ? null : loadPlan();
  // (unless what is memorized was chosen afresh in the plan: then it replaces them)
  if (prior && !prior.enabled && prior.memorized.length && !o.fresh) o = { ...o, extra: [...new Set([...(o.extra ?? []), ...prior.memorized])] };
  if (!keep) {
    // what is memorized already, in the order this plan would have memorized it: الجوار is the latest ones, so it
    // is next to where the new pages begin. The new pages skip them all.
    p.memorized = orderForPlan([...(o.extra ?? []), ...pagesBefore(o.dir, o.start, o.before)], o.dir, o.start);
    // (when each page was last reviewed, and the reminder, stay as they were before the plan)
    if (prior) { p.reminder = { ...prior.reminder }; for (const pg of p.memorized) if (prior.lastRev[pg]) p.lastRev[pg] = prior.lastRev[pg]; }
    p.day = null;
  } else if (keep.start !== o.start || keep.dir !== o.dir) {
    // a new place to memorize from: what was finished today is memorized, the rest is dropped
    wasHeld = !!p.day?.heldPages?.length; // (held back for the review: the pages of the new place are too)
    settle(p, p.day);
    p.day = null;
  } else if (p.day) {
    // (ربط: a part learnt is a beginning as well. The day is built again with it, but not where the page would be cut
    // in other parts: whole or halves)
    const flips = (p.perDay === 0.5) !== (p.day.half !== undefined), parts = Object.values(p.day.drill ?? {}).some((x) => x.s > 0 || x.n > 0);
    const untouched = !Object.values(p.day.reps).some((n) => n > 0) && !(flips && parts);
    const wantLen = p.perDay === 0.5 ? 1 : p.perDay;
    const all = [...p.day.newPages, ...(p.day.heldPages ?? [])];
    if (p.perDay === 0 && all.length) {
      // الجديد set to zero: today's new pages go, begun or not (one finished today is memorized first); the rest of
      // the day, with what was reviewed, stays
      settle(p, p.day);
      p.day = { ...p.day, newPages: [], reps: {} };
      delete p.day.heldPages; delete p.day.half; delete p.day.drill;
    } else if (untouched && (all.length !== wantLen || flips)) {
      wasHeld = !!p.day.heldPages?.length;
      p.day = null; // rebuild today with the new amount (its pages are not memorized: they are found again)
    }
  }
  // memorized from elsewhere, added later: the oldest of what is memorized (into المراجعة, not الجوار). One that was
  // today's new page stops being new, like any page marked memorized.
  if (keep && o.extra?.length) setMemorized(p, o.extra, true);
  savePlan(p);
  ensureDay(p);
  if (wasHeld && p.day) { p.day.heldPages = [...p.day.newPages]; p.day.newPages = []; p.day.reps = {}; }
  if (p.day && old && old.key === p.day.key) {
    // the amounts may have changed: keep what was already reviewed today, fill the rest
    const near = nearPages(p), was = [...old.nearDone, ...old.farDone];
    p.day.nearDone = old.nearDone.filter((x) => near.includes(x));
    const done = old.farDone.filter((x) => p.memorized.includes(x) && !near.includes(x) && !p.day!.newPages.includes(x));
    p.day.farDone = done;
    p.day.farPages = fillFar(p, done);
    if (p.day !== old) {
      // today was built again: the readings counted, the recitals passed and what must be reviewed stay as they were
      const mine = new Set([...p.day.newPages, ...(p.day.heldPages ?? []), ...near, ...p.day.farPages]);
      const rr: Record<number, number> = {};
      for (const [k, n] of Object.entries(old.rrep ?? {})) if (mine.has(+k)) rr[+k] = n;
      if (Object.keys(rr).length) p.day.rrep = rr;
      const tested = (old.tested ?? []).filter((x) => mine.has(x)); if (tested.length) p.day.tested = tested;
      const must = (old.mustRead ?? []).filter((x) => mine.has(x)); if (must.length) p.day.mustRead = must;
      if (old.quizOk?.length) p.day.quizOk = [...old.quizOk];
      if (old.late && p.strict) p.day.late = true;
      // (the parts learnt of a page that is still today's: until 7.38 a change of the amount began the page anew)
      for (const [k, x] of Object.entries(old.drill ?? {})) if (p.day.half === old.half && (p.day.newPages.includes(+k) || p.day.heldPages?.includes(+k))) (p.day.drill ??= {})[+k] = x;
    }
    syncDone(p, was);
    savePlan(p);
  }
  if (p.day?.late && !p.strict) delete p.day.late; // (the rule was turned off: this is simply today's wird)
  releaseHeld(p); // (the rule turned off, or the review is done after all)
  setCursor(p); savePlan(p);
  return p;
}

/**
 * Pages added to what is memorized, or taken out of it (from «المحفوظ»). Returns how many changed.
 * Added: memorized earlier, elsewhere, so they are the oldest (into المراجعة, not الجوار); one that was today's new
 * page stops being new, and the next page takes its place. Taken out: out of الجوار and المراجعة too, and given as new
 * again when its turn comes.
 */
export function setMemorized(p: Plan, pgs: number[], on: boolean): number {
  let n = 0, refill = false;
  const d = p.day;
  const held = !!d?.heldPages?.length;
  for (const pg of pgs) {
    if (!(pg >= 1 && pg <= TOTAL_PAGES)) continue;
    const i = p.memorized.indexOf(pg);
    if (!on) {
      if (i < 0) continue;
      p.memorized.splice(i, 1); delete p.lastRev[pg]; n++;
      if (d) {
        d.farPages = d.farPages.filter((x) => x !== pg); d.farDone = d.farDone.filter((x) => x !== pg); d.nearDone = d.nearDone.filter((x) => x !== pg);
        if (d.rrep) delete d.rrep[pg];
        if (d.tested) d.tested = d.tested.filter((x) => x !== pg);
        if (d.mustRead) d.mustRead = d.mustRead.filter((x) => x !== pg);
      }
    } else if (i < 0) {
      if (d && (d.newPages.includes(pg) || d.heldPages?.includes(pg))) {
        // (one finished today is today's amount done: until 7.38 another new page came in its place, the same day)
        if (!(d.newPages.includes(pg) && newDone(p, d, pg))) refill = true;
        d.newPages = d.newPages.filter((x) => x !== pg);
        if (d.heldPages) d.heldPages = d.heldPages.filter((x) => x !== pg);
        delete d.reps[pg]; if (d.drill) delete d.drill[pg];
        if (d.tested) d.tested = d.tested.filter((x) => x !== pg);
        if (d.mustRead) d.mustRead = d.mustRead.filter((x) => x !== pg);
      }
      p.memorized.unshift(pg); n++;
    }
  }
  if (p.enabled && d) {
    if (refill) {
      // today's new page was memorized already: the next one takes its place (held back like it, if it was)
      const cur = [...d.newPages, ...(d.heldPages ?? [])];
      const fresh = nextNew(p, (p.perDay === 0.5 ? 1 : p.perDay) - cur.length, cur); // (zero a day: none)
      if (fresh.length) {
        if (p.perDay === 0.5) d.half = pageSplit(itemAt(fresh, 0)) ? 1 : 0;
        if (held && p.gate && !reviewDone(p)) d.heldPages = [...(d.heldPages ?? []), ...fresh];
        else d.newPages = [...d.newPages, ...fresh];
      }
    }
    setCursor(p); // (الجوار is found from where the next new page is: first that)
    // الجوار is the latest memorized pages: with some taken out it reaches further back, onto pages that were
    // today's المراجعة. A page is in one of the two only (what was done of it stays done).
    const near = nearPages(p), was = [...d.nearDone, ...d.farDone];
    d.farPages = d.farPages.filter((x) => !near.includes(x));
    // pages taken out were often today's المراجعة itself (that is where one notices a page is not really known):
    // the day's amount is filled again from the pages that have waited longest, as when the day was made
    if (!on && n && !held) {
      d.farPages = fillFar(p, d.farPages);
    }
    syncDone(p, was);
    setCursor(p);
  }
  return n;
}

/** القيود: reciting from memory (the ayahs hidden) before going on. `new`: each new page, after its repetitions.
 * `rev`: الجوار and المراجعة count only when recited from memory, or are followed by a quiz of `qn` questions of about
 * `qlen` lines each. `max`: the mistakes allowed (in a page, or in the whole quiz). */
export type TestMode = "off" | "tasmee" | "quiz";
/** `qnNear`/`qnFar`: the questions of each quiz (0: by how many pages it covers); `qlenNear`/`qlenFar`: each
 * question's length in quarters of a page */
export interface Test { new: boolean; near: TestMode; far: TestMode; maxNew: number; maxNear: number; maxFar: number; qnNear: number; qnFar: number; qlenNear: number; qlenFar: number }
export const NO_TEST: Test = { new: false, near: "off", far: "off", maxNew: -1, maxNear: -1, maxFar: -1, qnNear: 0, qnFar: 0, qlenNear: 2, qlenFar: 2 };
/** The mistakes allowed (-1 in the settings: one for each half page). In a recital: of a page (or of a half page in
 * a half-page plan); in a quiz: of all its questions together. */
export function testMax(p: Plan, kind: "new" | "near" | "far", quiz = false): number {
  const t = p.test ?? NO_TEST;
  const set = kind === "new" ? t.maxNew : kind === "near" ? t.maxNear : t.maxFar;
  if (set >= 0) return set;
  if (quiz && kind !== "new") { const q = quizSize(p, kind); return Math.max(1, Math.ceil((q.n * q.len) / 2)); }
  return kind === "new" && p.perDay === 0.5 ? 1 : 2;
}
/** pages a failed recital or quiz sends back to be read with the mushaf before it is tried again (the reading done
 * before stays counted) */
export function mustRead(p: Plan): number[] { return p.day?.mustRead ?? []; }
export function setMustRead(p: Plan, pages: number[], on: boolean) {
  if (!p.day) return;
  const cur = new Set(p.day.mustRead ?? []);
  for (const x of pages) if (on) cur.add(x); else cur.delete(x);
  p.day.mustRead = [...cur];
  savePlan(p);
}
/** questions by how many pages the quiz covers: under 5 two, to 15 three, to 30 four, more five */
export const autoQn = (pages: number) => (pages < 5 ? 2 : pages <= 15 ? 3 : pages <= 30 ? 4 : 5);
/** how many questions a quiz of today has, and how long each is (in quarters of a page) */
export function quizSize(p: Plan, role: "near" | "far"): { n: number; len: number } {
  const t = p.test ?? NO_TEST, pages = role === "near" ? nearPages(p).length : p.day?.farPages.length ?? 0;
  const qn = role === "near" ? t.qnNear : t.qnFar;
  return { n: qn || autoQn(pages), len: role === "near" ? t.qlenNear : t.qlenFar };
}
export function cleanTest(t0: Partial<Test> | undefined): Test {
  const t = (t0 ?? {}) as Partial<Test> & { rev?: TestMode; max?: number }; // (6.42 had one mode and one limit for both)
  const n = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(Number(v)) ? Math.max(lo, Math.min(hi, Math.round(Number(v)))) : d);
  const mode = (v: unknown): TestMode => (v === "tasmee" || v === "quiz" ? v : "off");
  return { new: !!t.new, near: mode(t.near ?? t.rev), far: mode(t.far ?? t.rev), maxNew: n(t.maxNew ?? t.max, -1, 20, -1), maxNear: n(t.maxNear ?? t.max, -1, 20, -1), maxFar: n(t.maxFar ?? t.max, -1, 20, -1), qnNear: n(t.qnNear, 0, 40, 0), qnFar: n(t.qnFar, 0, 40, 0), qlenNear: n(t.qlenNear, 1, 12, 2), qlenFar: n(t.qlenFar, 1, 12, 2) };
}
/** The wird itself is always reading (with the mushaf, counted by the mic or ticked by hand). A recital from memory
 * («تسميع») is a step of its own after it. This page has been read as asked and still owes that step. */
export function needTest(p: Plan, page: number): boolean {
  const d = p.day;
  if (!d || !p.test || d.tested?.includes(page)) return false;
  if (d.newPages.includes(page)) return p.test.new && (d.reps[page] ?? 0) >= target(p);
  const r = roleOf(p, page);
  if (r === "near") return p.test.near === "tasmee" && d.nearDone.includes(page);
  if (r === "far") return p.test.far === "tasmee" && d.farDone.includes(page);
  return false;
}
/** the pages of الجوار or المراجعة whose recital from memory is asked, and those of them still to recite */
export function tasmeeOf(p: Plan, role: "near" | "far"): { all: number[]; left: number[] } {
  const d = p.day;
  if (!d || p.test?.[role] !== "tasmee") return { all: [], left: [] };
  // (in the mushaf's order, as the part is read: الجوار is kept latest-first)
  const all = [...(role === "near" ? nearPages(p) : d.farPages)].sort((x, y) => x - y);
  return { all, left: all.filter((x) => !d.tested?.includes(x)) };
}
/** the reading of الجوار or المراجعة is all done (its recital or quiz comes after it) */
export function readDone(p: Plan, role: "near" | "far"): boolean {
  const d = p.day;
  if (!d) return false;
  return role === "near" ? nearPages(p).every((x) => d.nearDone.includes(x)) : d.farPages.every((x) => d.farDone.includes(x));
}
/** how many whole rounds of الجوار or المراجعة were read today (the least any of its pages was read) */
export function roundsRead(p: Plan, role: "near" | "far"): number {
  const pg = role === "near" ? nearPages(p) : p.day?.farPages ?? [];
  return pg.length ? Math.min(...pg.map((x) => revCount(p, x))) : 0;
}
/** a round counted by mistake taken back: one reading less of every page that has any */
export function unbumpReview(p: Plan, role: "near" | "far") {
  const d = p.day;
  if (!d) return;
  for (const pg of role === "near" ? nearPages(p) : [...d.farPages]) {
    const n = revCount(p, pg);
    if (!n) continue;
    d.rrep ??= {};
    if (n > 1) d.rrep[pg] = n - 1; else delete d.rrep[pg];
    // (a page of المراجعة that was done and is so no more has waited as long as before: its turn comes first again)
    if (role === "near") d.nearDone = d.nearDone.filter((x) => x !== pg); else if (d.farDone.includes(pg)) { d.farDone = d.farDone.filter((x) => x !== pg); delete p.lastRev[pg]; }
    if (d.tested) d.tested = d.tested.filter((x) => x !== pg);
  }
  syncJuzDone(p);
  savePlan(p);
}
/** one more reading of every page of الجوار or المراجعة that is not done (ticked by hand, a whole round at once).
 * Returns whether new pages were released by it. */
export function bumpReview(p: Plan, role: "near" | "far"): boolean {
  const d = p.day;
  if (!d) return false;
  let released = false;
  for (const pg of role === "near" ? nearPages(p) : [...d.farPages]) {
    if ((role === "near" ? d.nearDone : d.farDone).includes(pg)) continue;
    if (recordPass(p, pg, false).released) released = true;
  }
  return released;
}
/** one reading less of one page of الجوار or المراجعة (counted by mistake, or to read it once more) */
export function unpassPage(p: Plan, role: "near" | "far", page: number) {
  const d = p.day;
  if (!d || !(role === "near" ? nearPages(p) : d.farPages).includes(page)) return;
  const n = revCount(p, page), list = role === "near" ? d.nearDone : d.farDone, i = list.indexOf(page);
  if (!n) return;
  if (i >= 0) { list.splice(i, 1); if (role === "far") delete p.lastRev[page]; if (d.tested) d.tested = d.tested.filter((x) => x !== page); }
  d.rrep = { ...(d.rrep ?? {}) };
  if (n > 1) d.rrep[page] = n - 1; else delete d.rrep[page];
  syncJuzDone(p);
  savePlan(p);
}
/** recited from memory and passed. Returns whether new pages were released by it. */
export function markTested(p: Plan, page: number): boolean {
  if (!p.day || p.day.tested?.includes(page)) return false;
  p.day.tested = [...(p.day.tested ?? []), page];
  savePlan(p);
  return releaseHeld(p);
}
/** a new page is done: its repetitions, and its recital from memory when that is asked */
export const newDone = (p: Plan, d: Day, page: number) => (d.reps[page] ?? 0) >= target(p) && (!p.test?.new || !!d.tested?.includes(page));
/** today's review has a quiz to pass */
const quizDone = (d: Day, role: "near" | "far") => Array.isArray(d.quizOk) ? d.quizOk.includes(role) : !!d.quizOk;
/** the quiz of الجوار or of المراجعة is asked for today */
export const hasQuiz = (p: Plan, role: "near" | "far") => p.test?.[role] === "quiz" && !!p.day && (role === "near" ? nearPages(p).length : p.day.farPages.length) > 0;
export const quizOk = (p: Plan, role: "near" | "far") => !!p.day && quizDone(p.day, role);
/** which quiz is still owed today, if any */
export const quizOwed = (p: Plan): "near" | "far" | null => (hasQuiz(p, "near") && !quizOk(p, "near") ? "near" : hasQuiz(p, "far") && !quizOk(p, "far") ? "far" : null);
/** a quiz passed. Returns whether new pages were released by it. */
export function quizPassed(p: Plan, role: "near" | "far"): boolean {
  if (!p.day) return false;
  p.day.quizOk = [...new Set([...(Array.isArray(p.day.quizOk) ? p.day.quizOk : p.day.quizOk ? (["near", "far"] as const) : []), role])];
  savePlan(p);
  return releaseHeld(p);
}
export type PageRole = "new" | "near" | "far" | null;
export function roleOf(p: Plan, page: number): PageRole {
  if (!p.enabled || !p.day) return null;
  if (p.day.newPages.includes(page)) return "new";
  if (nearPages(p).includes(page)) return "near";
  if (p.day.farPages.includes(page)) return "far";
  return null;
}

/** A full pass over `page` was recited. Returns what happened, for the reciter's feedback. */
/** the pages of الجوار or المراجعة in the mushaf's order */
const revPages = (p: Plan, role: "near" | "far") => [...(role === "near" ? nearPages(p) : p.day?.farPages ?? [])].sort((x, y) => x - y);
/**
 * How pages read several times are gone through: "page" = each page all its times, then the next; "round" = all the
 * pages once, then all again. As chosen in the plan, or seen in today's counts: two pages each read part of its times
 * is a round; a page read twice or more beside one not read at all is page by page. Nothing to tell from → as last seen, and before anything was seen: rounds (the owner's choice).
 */
export function revStyle(p: Plan, role: "near" | "far"): "page" | "round" {
  if (p.revOrder === "page" || p.revOrder === "round") return p.revOrder;
  return seenStyle(p, role) ?? p.revSeen ?? "round";
}
function seenStyle(p: Plan, role: "near" | "far"): "page" | "round" | null {
  const t = revTarget(p, role), c = revPages(p, role).map((x) => revCount(p, x));
  if (t < 2 || c.length < 2) return null;
  if (c.filter((n) => n > 0 && n < t).length >= 2) return "round";
  if (c.some((n) => n >= 2) && c.some((n) => n === 0)) return "page";
  return null;
}
/** The page to read next of الجوار or المراجعة: where the reading stopped, by the way it is gone through. */
export function revNext(p: Plan, role: "near" | "far", after?: number): number | undefined {
  const d = p.day;
  if (!d) return undefined;
  const left = revPages(p, role).filter((x) => !(role === "near" ? d.nearDone : d.farDone).includes(x));
  if (!left.length) return undefined;
  if (after !== undefined) return left.find((x) => x > after) ?? left[0];
  if (revStyle(p, role) === "round") { const least = Math.min(...left.map((x) => revCount(p, x))); return left.find((x) => revCount(p, x) === least); }
  return left.find((x) => revCount(p, x) > 0) ?? left[0];
}
export function recordPass(p: Plan, page: number, learn = true): { role: PageRole; reps?: number; done?: boolean; released?: boolean } {
  ensureDay(p);
  const role = roleOf(p, page);
  if (!role || !p.day) return { role: null };
  if (role === "new") {
    const n = (p.day.reps[page] ?? 0) + 1;
    p.day.reps[page] = n;
    savePlan(p);
    logW(`قراءة الجديد · صفحة ${arNum(page)} (${arNum(n)} من ${arNum(target(p))})`, { day: p.day.key, ...(n >= target(p) ? { ok: true } : {}) });
    return { role, reps: n, done: n >= target(p) };
  }
  const list = role === "near" ? p.day.nearDone : p.day.farDone;
  if (list.includes(page)) return { role: null }; // already done today: a further reading is not counted
  const t = revTarget(p, role);
  const n = (p.day.rrep?.[page] ?? 0) + 1;
  p.day.rrep = { ...(p.day.rrep ?? {}), [page]: n };
  const learnt = () => { const s = learn ? seenStyle(p, role) : null; if (s) p.revSeen = s; };
  const nm = role === "near" ? "الجوار" : "المراجعة";
  logW(`قراءة ${nm} · صفحة ${arNum(page)}${t > 1 ? ` (${arNum(n)} من ${arNum(t)})` : ""}`, { day: p.day.key, ...(n >= t ? { ok: true } : {}) });
  if (n < t) { learnt(); savePlan(p); return { role, reps: n, done: false }; }
  list.push(page);
  learnt();
  syncJuzDone(p);
  markReviewed(p, page);
  savePlan(p);
  return { role, reps: n, done: true, released: releaseHeld(p) };
}

export function dayProgress(p: Plan) {
  if (!p.enabled || !p.day) return { done: 0, total: 0 };
  const near = nearPages(p);
  const t = target(p);
  // (each recital from memory owed, and the review quiz, count as one more thing to do)
  const tn = p.test?.new ? p.day.newPages.length : 0;
  const qs = (["near", "far"] as const).filter((r) => hasQuiz(p, r));
  const ts = [tasmeeOf(p, "near"), tasmeeOf(p, "far")];
  const total = p.day.newPages.length * t + near.length * revTarget(p, "near") + p.day.farPages.length * revTarget(p, "far") + tn + qs.length + ts.reduce((n, x) => n + x.all.length, 0);
  const done = p.day.newPages.reduce((n, pg) => n + Math.min(t, p.day!.reps[pg] ?? 0), 0)
    + [...near, ...p.day.farPages].reduce((n, pg) => n + revCount(p, pg), 0)
    + (tn ? p.day.newPages.filter((pg) => p.day!.tested?.includes(pg)).length : 0) + qs.filter((r) => quizOk(p, r)).length + ts.reduce((n, x) => n + x.all.length - x.left.length, 0);
  return { done, total };
}

/** «٣ من ٥ صفحات»: after «من» */
export const ofPages = (n: number) => (n === 1 ? "صفحة واحدة" : n === 2 ? "صفحتين" : pagesN(n));
export const pagesN = (n: number) => (n === 1 ? "صفحة واحدة" : n === 2 ? "صفحتان" : few(n) ? `${arNum(n)} صفحات` : `${arNum(n)} صفحة`);
export function summaryLine(p: Plan) {
  if (!p.enabled || !p.day) return "";
  const parts: string[] = [];
  if (p.day.newPages.length) parts.push(`الجديد: ${p.day.half ? `${halfName(p.day.half)} من ` : ""}صفحة ${p.day.newPages.map(arNum).join(" و")}`);
  else if (p.day.heldPages?.length) parts.push("الجديد بعد المراجعة");
  const near = nearPages(p);
  if (near.length) parts.push(`الجوار: ${pagesN(near.length)}`);
  if (p.day.farPages.length) parts.push(`المراجعة: ${pagesN(p.day.farPages.length)}`);
  return parts.join(" · ");
}

export function markReviewed(p: Plan, page: number) {
  p.lastRev = { ...(p.lastRev ?? {}), [page]: Date.now() };
}
