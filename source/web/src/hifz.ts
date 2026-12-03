// ورد الحفظ: الجديد (new pages repeated N times), الجوار (the last N memorized pages), المراجعة (a rotating window over older memorized pages).
import { TOTAL_PAGES, arNum, ayahId, dayKey, layoutVersion, pageOf, pageSplit, surahFirstPage, surahs } from "./data";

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
  startSurah?: number; // the surah that was picked (several short surahs can begin on the start page)
  dir: 1 | -1; // 1: from the start of the mushaf onwards, -1: from the end backwards (e.g. juz ʿAmma first)
  perDay: number; // pages of الحفظ per day (0.5 = half a page)
  reps: number; // repetitions for each new page (0 = once)
  near: number; // الجوار: how many of the latest memorized pages (0 = off)
  far: number; // المراجعة: pages per day from the older memorized ones (0 = off)
  farBy?: "pages" | "days"; // المراجعة by a number of pages a day, or by how many days a full pass over the memorized takes
  farDays?: number; // "days": go through all of the older memorized pages once every so many days
  memorized: number[]; // in the order they were memorized
  cursor: number; // next page to memorize
  pos?: number; // backwards plans: the cursor's place in the order (a page shared by two surahs appears twice)
  lastRev: Record<number, number>; // page → when it was last reviewed (for fair rotation in المراجعة)
  day: Day | null;
  reminder: { on: boolean; h: number; m: number };
}

const KEY = "tasmee.hifz";
export const DEFAULT_PLAN: Plan = {
  enabled: false, start: 1, dir: 1, perDay: 1, reps: 20, near: 5, far: 10,
  memorized: [], cursor: 1, lastRev: {}, day: null, reminder: { on: false, h: 20, m: 0 },
};

const int = (v: unknown, lo: number, hi: number, d: number) => (Number.isFinite(+(v as number)) ? Math.min(hi, Math.max(lo, Math.round(+(v as number)))) : d);
const pages = (v: unknown): number[] => (Array.isArray(v) ? [...new Set(v.filter((x) => Number.isInteger(x) && x >= 1 && x <= TOTAL_PAGES))] : []);
/** What was saved (or restored from a backup file) made safe to work with: a damaged plan must not break the app. */
function clean(raw: Partial<Plan> & Record<string, unknown>): Plan {
  const p: Plan = { ...DEFAULT_PLAN, ...raw, reminder: { ...DEFAULT_PLAN.reminder, ...((raw.reminder as object) ?? {}) } };
  delete (p as unknown as Record<string, unknown>).farPtr; // older versions kept a counter nothing read
  p.enabled = !!p.enabled;
  p.dir = p.dir === -1 ? -1 : 1;
  p.start = int(p.start, 1, TOTAL_PAGES, 1);
  p.perDay = p.perDay === 0.5 ? 0.5 : int(p.perDay, 1, 20, 1);
  p.reps = int(p.reps, 0, 200, 20);
  p.near = int(p.near, 0, 60, 5);
  p.far = int(p.far, 0, 60, 10);
  p.farBy = p.farBy === "days" ? "days" : "pages";
  p.farDays = int(p.farDays, 1, 365, 7);
  p.cursor = int(p.cursor, 0, TOTAL_PAGES, p.start);
  p.memorized = pages(p.memorized);
  p.lastRev = p.lastRev && typeof p.lastRev === "object" ? { ...p.lastRev } : {};
  p.reminder = { on: !!p.reminder.on, h: int(p.reminder.h, 0, 23, 20), m: int(p.reminder.m, 0, 59, 0) };
  const d = p.day as Day | null;
  if (!d || typeof d !== "object" || typeof d.key !== "string" || !Array.isArray(d.newPages)) p.day = null;
  else p.day = { ...d, newPages: pages(d.newPages), reps: d.reps && typeof d.reps === "object" ? d.reps : {}, nearDone: pages(d.nearDone), farPages: pages(d.farPages), farDone: pages(d.farDone) };
  return p;
}
export function loadPlan(): Plan {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? "null");
    return clean(p && typeof p === "object" ? p : {});
  } catch { return clean({}); }
}
export function savePlan(p: Plan) {
  try { localStorage.setItem(KEY, JSON.stringify(p)); } catch {}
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
/** put the cursor back on a page it already passed (given out for a day but not memorized), so it is given out again */
function rewind(p: Plan, page: number) {
  const seq = sequence(p.dir);
  let j = (p.pos !== undefined && seq[p.pos] === p.cursor ? p.pos : p.cursor ? seq.indexOf(p.cursor) : seq.length) - 1;
  if (j < -1) j = seq.length - 1;
  while (j >= 0 && seq[j] !== page) j--;
  if (j < 0) j = seq.indexOf(page);
  if (j < 0) return;
  p.cursor = page; p.pos = j;
}
/** today's new pages that were finished join the memorized ones; returns those still to do */
function settle(p: Plan, d: Day | null): number[] {
  const left: number[] = [];
  // a half-page day: the page is memorized once its second half (or an unsplittable whole) is done
  for (const pg of d?.newPages ?? []) {
    if ((d!.reps[pg] ?? 0) >= target(p) && d!.half !== 1) { if (!p.memorized.includes(pg)) p.memorized.push(pg); }
    else left.push(pg);
  }
  return left;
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

/** the older memorized pages, the ones المراجعة goes round */
function farPool(p: Plan) {
  const near = new Set(nearPages(p));
  const today = new Set(p.day?.newPages ?? []);
  return p.memorized.filter((x) => !near.has(x) && !today.has(x));
}
/** how many pages المراجعة gives a day: as set, or what it takes to go through them all in the chosen number of days
 *  (so it grows as more is memorized) */
export function farCount(p: Plan): number {
  if (p.farBy !== "days") return p.far;
  const n = farPool(p).length;
  return n ? Math.ceil(n / Math.max(1, p.farDays ?? 7)) : 0;
}
/**
 * For the settings screen, before anything is saved: how many pages would be memorized with these choices, how many
 * of them الجوار takes, and how many are left for المراجعة to go round. Counted the way setupPlan builds the list.
 */
export function previewReview(o: { start: number; dir: 1 | -1; near: number; before: number; extra?: number[] }, keep?: Plan): { mem: number; near: number; pool: number } {
  const set = new Set<number>(o.extra ?? []);
  if (keep) keep.memorized.forEach((x) => set.add(x));
  else {
    pagesBefore(o.dir, o.start, o.before).forEach((x) => set.add(x));
    const prior = loadPlan(); // pages marked on the map before there was a plan
    if (!prior.enabled) prior.memorized.forEach((x) => set.add(x));
  }
  for (const x of keep?.day?.newPages ?? []) if (!keep!.memorized.includes(x)) set.delete(x); // today's new page is not memorized yet
  const mem = set.size, near = Math.min(Math.max(0, o.near), mem);
  return { mem, near, pool: mem - near };
}
function farWindow(p: Plan): number[] {
  const count = farCount(p);
  if (!count) return [];
  const pool = farPool(p);
  // the pages that have waited longest come first; never-reviewed pages in the order they were memorized
  const order = new Map(p.memorized.map((x, i) => [x, i]));
  const rev = p.lastRev ?? {};
  return pool
    .sort((a, b) => (rev[a] ?? 0) - (rev[b] ?? 0) || order.get(a)! - order.get(b)!)
    .slice(0, count)
    .sort((a, b) => a - b);
}

/** Roll the plan over to today: finished new pages join the memorized list, unfinished ones carry over. */
export function ensureDay(p: Plan, key = todayKey(), save = true): Plan {
  if (!p.enabled) return p;
  if (p.day?.key === key) return p;
  const prev = p.day;
  if (p.perDay === 0.5) return halfDay(p, key, prev, save);
  // (only the first half of a page done, then the plan changed to whole pages: the page carries over)
  let carry = settle(p, prev);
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
  if (save) savePlan(p);
  return p;
}
/** What the wird will be on the next day if nothing more is done today (for the reminder, which fires while the app is closed). */
export function nextDaySummary(p: Plan): string {
  if (!p.enabled) return "";
  const c: Plan = JSON.parse(JSON.stringify(p));
  return summaryLine(ensureDay(c, "next", false));
}

/** Half a page a day: the first half, then the second half the next day, then the page joins the memorized ones. */
function halfDay(p: Plan, key: string, prev: Day | null, save = true): Plan {
  let page: number | undefined, half: 0 | 1 | 2 = 1, n = 0;
  const t = target(p);
  if (prev?.half !== undefined && prev.newPages.length) {
    const pg = prev.newPages[0];
    const done = (prev.reps[pg] ?? 0) >= t;
    if (!done) { page = pg; half = prev.half; n = prev.reps[pg] ?? 0; }
    else if (prev.half === 1) { page = pg; half = 2; }
    else if (!p.memorized.includes(pg)) p.memorized.push(pg);
  } else if (prev) {
    // coming from whole pages: what was finished is memorized, the first unfinished page restarts as halves,
    // and any other unfinished page goes back to being next in line (it was already given out, the cursor is past it)
    const left = settle(p, prev);
    page = left[0];
    if (left.length > 1) rewind(p, left[1]);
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
  if (save) savePlan(p);
  return p;
}
export const halfName = (h?: number) => (h === 1 ? "النصف الأول" : h === 2 ? "النصف الثاني" : "");

/** Start (or restart) a plan; `before` pages just before the start count as already memorized. */
export function setupPlan(o: { start: number; startBy?: "surah" | "page"; startSurah?: number; dir: 1 | -1; perDay: number; reps: number; near: number; far: number; farBy?: "pages" | "days"; farDays?: number; before: number; extra?: number[] }, keep?: Plan): Plan {
  const p: Plan = { ...(keep ?? DEFAULT_PLAN), enabled: true, start: o.start, startBy: o.startBy ?? "surah", startSurah: o.startSurah, dir: o.dir, perDay: o.perDay, reps: o.reps, near: o.near, far: o.far, farBy: o.farBy ?? "pages", farDays: o.farDays ?? 7 };
  p.memorized = [...p.memorized]; p.lastRev = { ...p.lastRev };
  const old = keep?.day ?? null; // today as it was: what was already reviewed stays ticked whatever is rebuilt
  // pages marked memorized on the map before there was a plan: memorized from elsewhere too
  const prior = keep ? null : loadPlan();
  if (prior && !prior.enabled && prior.memorized.length) o = { ...o, extra: [...new Set([...(o.extra ?? []), ...prior.memorized])] };
  if (!keep) {
    // memorized from elsewhere first (the oldest), then the pages just before the start: الجوار is the latest ones,
    // so it stays next to where the new pages begin. The new pages skip them all.
    const before = pagesBefore(o.dir, o.start, o.before);
    p.memorized = [...(o.extra ?? []).filter((x) => !before.includes(x)), ...before];
    p.cursor = o.start;
    p.pos = startIndex(o.dir, o.start);
    p.day = null;
  } else if (keep.start !== o.start || keep.dir !== o.dir) {
    // a new place to memorize from: what was finished today is memorized, the rest is dropped
    settle(p, p.day);
    p.cursor = o.start;
    p.pos = startIndex(o.dir, o.start);
    p.day = null;
  } else if (p.day) {
    const untouched = !Object.values(p.day.reps).some((n) => n > 0);
    const wantLen = p.perDay === 0.5 ? 1 : p.perDay;
    if (untouched && (p.day.newPages.length !== wantLen || (p.perDay === 0.5) !== (p.day.half !== undefined))) {
      if (p.day.newPages.length) rewind(p, p.day.newPages[0]); // back to today's first page
      p.day = null; // rebuild today with the new amount
    }
  }
  if (keep && o.extra?.length) {
    // memorized from elsewhere, added later: the oldest of what is memorized (into المراجعة, not الجوار); today's new page stays today's
    const today = new Set(p.day?.newPages ?? old?.newPages ?? []);
    p.memorized = [...o.extra.filter((x) => !p.memorized.includes(x) && !today.has(x)), ...p.memorized];
  }
  savePlan(p);
  ensureDay(p);
  if (p.day && old && old.key === p.day.key) {
    // the amounts may have changed: keep what was already reviewed today, fill the rest
    const near = nearPages(p);
    p.day.nearDone = old.nearDone.filter((x) => near.includes(x));
    const done = old.farDone.filter((x) => p.memorized.includes(x) && !near.includes(x) && !p.day!.newPages.includes(x));
    p.day.farDone = done;
    p.day.farPages = [...done, ...farWindow(p).filter((x) => !done.includes(x))].slice(0, Math.max(farCount(p), done.length)).sort((a, b) => a - b);
    savePlan(p);
  }
  return p;
}

export type PageRole = "new" | "near" | "far" | null;
function roleOf(p: Plan, page: number): PageRole {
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

export const pagesN = (n: number) => (n === 1 ? "صفحة واحدة" : n === 2 ? "صفحتان" : n <= 10 ? `${arNum(n)} صفحات` : `${arNum(n)} صفحة`);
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
