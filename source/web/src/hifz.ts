// ورد الحفظ: الجديد (new pages repeated N times), الجوار (the last N memorized pages), المراجعة (a rotating window over older memorized pages).
import { TOTAL_PAGES, arNum, ayahId, pageOf, pageSplit, surahFirstPage, surahs } from "./data";

export interface Day {
  key: string;
  newPages: number[];
  reps: Record<number, number>;
  nearDone: number[];
  farPages: number[];
  farDone: number[];
  /** half-page plans: 1 / 2 = which half of newPages[0] is today's; 0 = the page could not be halved, the whole page */
  half?: 0 | 1 | 2;
}
export interface Plan {
  enabled: boolean;
  start: number;
  startBy?: "surah" | "page"; // how the start was chosen (for the settings screen)
  dir: 1 | -1; // 1: from the start of the mushaf onwards, -1: from the end backwards (e.g. juz ʿAmma first)
  perDay: number; // pages of الحفظ per day (0.5 = half a page)
  reps: number; // repetitions for each new page (0 = once)
  near: number; // الجوار: how many of the latest memorized pages (0 = off)
  far: number; // المراجعة: pages per day from the older memorized ones (0 = off)
  memorized: number[]; // in the order they were memorized
  cursor: number; // next page to memorize
  pos?: number; // backwards plans: the cursor's place in the order (a page shared by two surahs appears twice)
  farPtr: number;
  lastRev: Record<number, number>; // page → when it was last reviewed (for fair rotation in المراجعة)
  day: Day | null;
  reminder: { on: boolean; h: number; m: number };
}

const KEY = "tasmee.hifz";
export const DEFAULT_PLAN: Plan = {
  enabled: false, start: 1, dir: 1, perDay: 1, reps: 20, near: 5, far: 10,
  memorized: [], cursor: 1, farPtr: 0, lastRev: {}, day: null, reminder: { on: false, h: 20, m: 0 },
};

export function loadPlan(): Plan {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return p ? { ...DEFAULT_PLAN, ...p, reminder: { ...DEFAULT_PLAN.reminder, ...(p.reminder ?? {}) } } : { ...DEFAULT_PLAN };
  } catch { return { ...DEFAULT_PLAN }; }
}
export function savePlan(p: Plan) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
}

export const todayKey = (t = Date.now()) => {
  const d = new Date(t);
  return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
};
export const target = (p: Plan) => Math.max(1, p.reps);

// ---- the order pages are memorized in ----
// forwards: page 1 to 604. backwards (from الناس): surah by surah from the end, but each surah from its first page
// to its last. A page shared by two surahs appears in both; it is memorized once, with whichever comes first.
let backSeq: number[] | null = null;
let backBlock: number[] = []; // for each entry of backSeq: the index where its surah's pages begin
function sequence(dir: 1 | -1): number[] {
  if (dir === 1) return Array.from({ length: TOTAL_PAGES }, (_, i) => i + 1);
  if (!backSeq) {
    backSeq = []; backBlock = [];
    for (let su = surahs.length; su >= 1; su--) {
      const from = backSeq.length;
      for (let pg = surahFirstPage(su); pg <= pageOf(ayahId(su, surahs[su - 1].n)); pg++) { backSeq.push(pg); backBlock.push(from); }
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
/** where to look from: the saved position, or (older plans) the start of the cursor's surah, so a surah started from its middle is finished */
function fromIndex(p: Plan): number {
  const seq = sequence(p.dir);
  if (p.dir === -1 && p.pos !== undefined && seq[p.pos] === p.cursor) return p.pos;
  const i = seq.indexOf(p.cursor);
  if (i < 0) return seq.length;
  return p.dir === 1 ? i : backBlock[i];
}
/** move the cursor to just after the page chosen at index i */
function advance(p: Plan, i: number) {
  const seq = sequence(p.dir);
  p.pos = i + 1 < seq.length ? i + 1 : undefined;
  p.cursor = i + 1 < seq.length ? seq[i + 1] : 0;
}
/** the `n` pages just before `start` in this order (for "memorized before the start") */
export function pagesBefore(dir: 1 | -1, start: number, n: number): number[] {
  const seq = sequence(dir), i = startIndex(dir, start), out: number[] = [];
  for (let j = i - 1; j >= 0 && out.length < n; j--) if (!out.includes(seq[j]) && seq[j] !== start) out.unshift(seq[j]);
  return out;
}

/** Next `n` pages to memorize from the cursor, skipping pages already memorized; `at` gets their places in the order */
function nextNew(p: Plan, n: number, at: number[] = []): number[] {
  const out: number[] = [];
  const have = new Set(p.memorized);
  const seq = sequence(p.dir), from = fromIndex(p);
  let order: number[] = [];
  const span = (a: number, b: number) => { for (let i = a; i < b; i++) order.push(i); };
  if (p.dir === -1) {
    // started from a page in the middle of a surah: after that surah's last page, its earlier pages, then the surah before it
    const si = startIndex(p.dir, p.start), bs = backBlock[si];
    let be = si; while (be + 1 < seq.length && backBlock[be + 1] === bs) be++;
    if (from <= be) { span(from, be + 1); span(bs, si); span(be + 1, seq.length); }
    else { span(bs, si); span(from, seq.length); }
  } else span(from, seq.length);
  for (const i of order) {
    if (out.length >= n) break;
    if (have.has(seq[i]) || out.includes(seq[i])) continue;
    out.push(seq[i]); at.push(i);
  }
  return out;
}

export function nearPages(p: Plan): number[] {
  if (!p.near) return [];
  const today = new Set(p.day?.newPages ?? []);
  return p.memorized.filter((x) => !today.has(x)).slice(-p.near).reverse();
}

function farWindow(p: Plan): number[] {
  if (!p.far) return [];
  const near = new Set(nearPages(p));
  const today = new Set(p.day?.newPages ?? []);
  const pool = p.memorized.filter((x) => !near.has(x) && !today.has(x));
  // the pages that have waited longest come first; never-reviewed pages in the order they were memorized
  const order = new Map(p.memorized.map((x, i) => [x, i]));
  const rev = p.lastRev ?? {};
  return pool
    .sort((a, b) => (rev[a] ?? 0) - (rev[b] ?? 0) || order.get(a)! - order.get(b)!)
    .slice(0, p.far)
    .sort((a, b) => a - b);
}

/** Roll the plan over to today: finished new pages join the memorized list, unfinished ones carry over. */
export function ensureDay(p: Plan): Plan {
  if (!p.enabled) return p;
  const key = todayKey();
  if (p.day?.key === key) return p;
  const prev = p.day;
  if (p.perDay === 0.5) return halfDay(p, key, prev);
  let carry: number[] = [];
  if (prev) {
    for (const pg of prev.newPages) {
      // only the first half of it was done (half-page plan changed to whole pages): the page carries over
      if ((prev.reps[pg] ?? 0) >= target(p) && prev.half !== 1) {
        if (!p.memorized.includes(pg)) p.memorized.push(pg);
      } else carry.push(pg);
    }
  }
  const reps: Record<number, number> = {};
  if (prev && prev.half === undefined) for (const pg of carry) reps[pg] = prev.reps[pg] ?? 0;
  if (carry.length < p.perDay) {
    const at: number[] = [];
    const fresh = nextNew({ ...p, memorized: [...p.memorized, ...carry] }, p.perDay - carry.length, at);
    carry = [...carry, ...fresh];
    if (fresh.length) advance(p, at[at.length - 1]);
  }
  p.day = { key, newPages: carry, reps, nearDone: [], farPages: [], farDone: [] };
  p.day.farPages = farWindow(p);
  savePlan(p);
  return p;
}

/** Half a page a day: the first half, then the second half the next day, then the page joins the memorized ones. */
function halfDay(p: Plan, key: string, prev: Day | null): Plan {
  let page: number | undefined, half: 0 | 1 | 2 = 1, n = 0;
  const t = target(p);
  if (prev?.half !== undefined && prev.newPages.length) {
    const pg = prev.newPages[0];
    const done = (prev.reps[pg] ?? 0) >= t;
    if (!done) { page = pg; half = prev.half; n = prev.reps[pg] ?? 0; }
    else if (prev.half === 1) { page = pg; half = 2; }
    else if (!p.memorized.includes(pg)) p.memorized.push(pg);
  } else if (prev) {
    // coming from whole pages: what was finished is memorized, an unfinished page restarts as halves
    for (const pg of prev.newPages) {
      if ((prev.reps[pg] ?? 0) >= t) { if (!p.memorized.includes(pg)) p.memorized.push(pg); }
      else if (page === undefined) page = pg;
    }
  }
  if (page === undefined) {
    const at: number[] = [];
    page = nextNew(p, 1, at)[0];
    if (page !== undefined) advance(p, at[0]);
    half = 1;
  }
  if (page !== undefined && half === 1 && !pageSplit(page)) { half = 0; n = 0; } // reps of a half don't count for the whole page
  p.day = { key, newPages: page !== undefined ? [page] : [], reps: page !== undefined && n ? { [page]: n } : {}, nearDone: [], farPages: [], farDone: [], half };
  p.day.farPages = farWindow(p);
  savePlan(p);
  return p;
}
export const halfName = (h?: number) => (h === 1 ? "النصف الأول" : h === 2 ? "النصف الثاني" : "");

/** Start (or restart) a plan; `before` pages just before the start count as already memorized. */
export function setupPlan(o: { start: number; startBy?: "surah" | "page"; dir: 1 | -1; perDay: number; reps: number; near: number; far: number; before: number }, keep?: Plan): Plan {
  const p: Plan = { ...(keep ?? DEFAULT_PLAN), enabled: true, start: o.start, startBy: o.startBy ?? "surah", dir: o.dir, perDay: o.perDay, reps: o.reps, near: o.near, far: o.far };
  if (!keep) {
    p.memorized = pagesBefore(o.dir, o.start, o.before);
    p.cursor = o.start;
    p.pos = startIndex(o.dir, o.start);
    p.farPtr = 0;
    p.day = null;
  } else if (keep.start !== o.start || keep.dir !== o.dir) {
    p.cursor = o.start;
    p.pos = startIndex(o.dir, o.start);
    p.day = null;
  } else if (p.day) {
    const untouched = !Object.values(p.day.reps).some((n) => n > 0);
    const wantLen = p.perDay === 0.5 ? 1 : p.perDay;
    if (untouched && (p.day.newPages.length !== wantLen || (p.perDay === 0.5) !== (p.day.half !== undefined))) {
      if (p.day.newPages.length) {
        // back to today's first page: its place is the last one before the saved position
        const seq = sequence(p.dir), first = p.day.newPages[0];
        let j = (p.pos ?? seq.length) - 1;
        while (j >= 0 && seq[j] !== first) j--;
        p.cursor = first; p.pos = j >= 0 ? j : undefined;
      }
      p.day = null; // rebuild today with the new amount
    } else {
      // review size may have changed: keep what was already reviewed today, fill the rest
      const done = p.day.farDone.filter((x) => p.memorized.includes(x));
      p.day.farDone = done;
      p.day.farPages = [...done, ...farWindow(p).filter((x) => !done.includes(x))].slice(0, Math.max(p.far, done.length)).sort((a, b) => a - b);
    }
  }
  savePlan(p);
  return ensureDay(p);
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
export function recordPass(p: Plan, page: number): { role: PageRole; reps?: number; done?: boolean } {
  ensureDay(p);
  const role = roleOf(p, page);
  if (!role || !p.day) return { role: null };
  if (role === "new") {
    const n = (p.day.reps[page] ?? 0) + 1;
    p.day.reps[page] = n;
    savePlan(p);
    return { role, reps: n, done: n >= target(p) };
  }
  const list = role === "near" ? p.day.nearDone : p.day.farDone;
  if (!list.includes(page)) list.push(page);
  markReviewed(p, page);
  savePlan(p);
  return { role, done: true };
}

export function dayProgress(p: Plan) {
  if (!p.enabled || !p.day) return { done: 0, total: 0 };
  const near = nearPages(p);
  const t = target(p);
  const total = p.day.newPages.length * t + near.length + p.day.farPages.length;
  const done = p.day.newPages.reduce((n, pg) => n + Math.min(t, p.day!.reps[pg] ?? 0), 0)
    + near.filter((x) => p.day!.nearDone.includes(x)).length + p.day.farPages.filter((x) => p.day!.farDone.includes(x)).length;
  return { done, total };
}

const pagesN = (n: number) => (n === 1 ? "صفحة واحدة" : n === 2 ? "صفحتان" : n <= 10 ? `${arNum(n)} صفحات` : `${arNum(n)} صفحة`);
export function summaryLine(p: Plan) {
  if (!p.enabled || !p.day) return "";
  const parts: string[] = [];
  if (p.day.newPages.length) parts.push(`الجديد: ${p.day.half ? `${halfName(p.day.half)} من ` : ""}صفحة ${p.day.newPages.map(arNum).join(" و")}`);
  const near = nearPages(p);
  if (near.length) parts.push(`الجوار: ${pagesN(near.length)}`);
  if (p.day.farPages.length) parts.push(`المراجعة: ${pagesN(p.day.farPages.length)}`);
  return parts.join(" · ");
}

export function markReviewed(p: Plan, page: number) {
  p.lastRev = { ...(p.lastRev ?? {}), [page]: Date.now() };
}
