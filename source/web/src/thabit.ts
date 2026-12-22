/**
 * ورد التثبيت: pages already memorized, read a set number of times each, a few pages a day, going round all of them
 * (or a chosen stretch) and starting over. For anyone with something memorized, not only those who finished.
 */
import { safeSet } from "./store";
import { TOTAL_PAGES, dayKey, arNum, isHeldDay } from "./data";

export interface ThabitDay { key: string; pages: number[]; reps: Record<number, number>; tested?: number[]; quizOk?: boolean }
export interface Thabit {
  enabled: boolean;
  perDay: number; // pages a day
  reps: number; // times each page is read
  test: boolean; // each page is recited from memory after its readings
  quiz: boolean; // …or a quiz from the day's pages after their readings (one of the two)
  max: number; // the mistakes allowed in that recital (-1: one for each half page)
  /** which pages: what is marked memorized, or a stretch from…to */
  src: "mem" | "range";
  from: number;
  to: number;
  /** the next page to give (the first after it in the pool, going round) */
  at: number;
  /** times the whole pool was gone round */
  rounds: number;
  day: ThabitDay | null;
  /** (7.31) which of the reciter's ورد التثبيت this is ("": the first, kept where it always was) and the name given to it */
  id?: string;
  name?: string;
}
const KEY = "tasmee.thabit";
/** (7.31, the owner: more than one ورد تثبيت) the others, by id, in one place */
const MORE = "tasmee.thabits";
const more = (): Record<string, unknown> => { try { const v: unknown = JSON.parse(localStorage.getItem(MORE) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[1-9]\d{0,5}$/.test(k))) : {}; } catch { return {}; } }; // (an id is a number: it is written into the page, and a backup file may hold anything)
/** the one the sheets and a take work on (chosen by the card that was tapped) */
let cur = "";
export const thabitIds = () => ["", ...Object.keys(more())];
export const useThabit = (id: string) => { cur = id && id in more() ? id : ""; };
export const thabitNow = () => cur;
/** a new, empty one: its id */
export function addThabit(): string {
  const m = more(); let n = 2; while (String(n) in m) n++;
  m[String(n)] = {}; try { safeSet(MORE, JSON.stringify(m)); } catch {}
  return String(n);
}
/** one of the added ones is removed for good (the first is only stopped) */
export function dropThabit(id: string) {
  if (!id) return;
  const m = more(); delete m[id]; try { safeSet(MORE, JSON.stringify(m)); } catch {}
  if (cur === id) cur = "";
}
export const DEFAULT_THABIT: Thabit = { enabled: false, perDay: 3, reps: 3, test: false, quiz: false, max: -1, src: "mem", from: 582, to: 604, at: 0, rounds: 0, day: null };

const int = (v: unknown, lo: number, hi: number, d: number) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, Math.round(v))) : d);
const pages = (v: unknown) => (Array.isArray(v) ? [...new Set(v.filter((x): x is number => Number.isInteger(x) && x >= 1 && x <= TOTAL_PAGES))] : []);

export function cleanThabit(raw: Partial<Thabit>): Thabit {
  const t = { ...DEFAULT_THABIT, ...raw } as Thabit;
  t.enabled = !!t.enabled;
  t.perDay = int(t.perDay, 1, 60, 3);
  t.reps = int(t.reps, 1, 50, 3);
  t.quiz = !!t.quiz && !t.test; t.test = !!t.test; t.max = int(t.max, -1, 20, -1);
  t.src = t.src === "range" ? "range" : "mem";
  t.from = int(t.from, 1, TOTAL_PAGES, 1);
  t.to = int(t.to, 1, TOTAL_PAGES, TOTAL_PAGES);
  if (t.from > t.to) [t.from, t.to] = [t.to, t.from];
  t.at = int(t.at, 0, TOTAL_PAGES, 0);
  t.rounds = int(t.rounds, 0, 100000, 0);
  const d = t.day as ThabitDay | null;
  if (d && typeof d === "object" && typeof d.key === "string") {
    const reps: Record<number, number> = {};
    for (const [k, v] of Object.entries(d.reps ?? {})) if (Number(k) >= 1 && Number(k) <= TOTAL_PAGES) reps[Number(k)] = int(v, 0, 50, 0);
    t.day = { key: d.key, pages: pages(d.pages), reps, tested: pages(d.tested), quizOk: !!d.quizOk };
  } else t.day = null;
  t.name = typeof t.name === "string" ? t.name.replace(/[<>&"]/g, "").trim().slice(0, 30) : ""; if (!t.name) delete t.name;
  if (typeof t.id !== "string") delete t.id;
  return t;
}
export function loadThabit(id = cur): Thabit {
  let t: Thabit;
  try { const v: unknown = id ? more()[id] : JSON.parse(localStorage.getItem(KEY) ?? "null"); t = cleanThabit(v && typeof v === "object" ? (v as Partial<Thabit>) : {}); } catch { t = cleanThabit({}); }
  t.id = id;
  return t;
}
export function saveThabit(t: Thabit) {
  const id = t.id ?? cur;
  try {
    if (!id) return void safeSet(KEY, JSON.stringify(t));
    const m = more(); if (!(id in m)) return; // (removed in the meantime: not brought back)
    m[id] = t; safeSet(MORE, JSON.stringify(m));
  } catch {}
}
/** the name shown for it: its own, or «ورد التثبيت» (numbered when there are several) */
export function thabitName(t: Thabit) {
  if (t.name) return t.name;
  const on = thabitIds().filter((i) => loadThabit(i).enabled);
  return on.length > 1 ? `ورد التثبيت ${arNum(on.indexOf(t.id ?? "") + 1)}` : "ورد التثبيت";
}

export const thabitMax = (t: Thabit) => (t.max >= 0 ? t.max : 2);
/** a page of today is done: read its times, and recited from memory when that is asked */
export const thabitDone = (t: Thabit, d: ThabitDay, p: number) => (d.reps[p] ?? 0) >= t.reps && (!t.test || !!d.tested?.includes(p)) && (!t.quiz || !!d.quizOk);
/** the day's quiz: questions by how many pages (as in ورد الحفظ), half a page each, one mistake for each half page */
export const thabitQuizN = (t: Thabit) => { const n = t.day?.pages.length ?? 0; return n < 5 ? Math.min(2, Math.max(1, n * 2)) : n <= 15 ? 3 : n <= 30 ? 4 : 5; };
export const thabitQuizMax = (t: Thabit) => (t.max >= 0 ? t.max : thabitQuizN(t));
/** the readings are all done and the quiz is still to pass */
export const thabitQuizOwed = (t: Thabit) => t.quiz && !!t.day && t.day.pages.length > 0 && !t.day.quizOk && t.day.pages.every((p) => (t.day!.reps[p] ?? 0) >= t.reps);
export function thabitQuizPassed(t: Thabit) { if (t.day) { t.day.quizOk = true; saveThabit(t); } }
/** the pages read their times that still owe their recital */
export const thabitOwes = (t: Thabit) => (t.test && t.day ? t.day.pages.filter((p) => (t.day!.reps[p] ?? 0) >= t.reps && !t.day!.tested?.includes(p)) : []);
export function thabitTested(t: Thabit, p: number) { if (!t.day || t.day.tested?.includes(p)) return; t.day.tested = [...(t.day.tested ?? []), p]; saveThabit(t); }
/** the pages gone round, in mushaf order */
export function thabitPool(t: Thabit, memorized: number[]): number[] {
  if (t.src === "range") { const r: number[] = []; for (let p = t.from; p <= t.to; p++) r.push(p); return r; }
  return [...new Set(memorized)].sort((a, b) => a - b);
}

/**
 * Today's pages. A page begun and not finished stays (with its count) until it is done, like the new pages of
 * ورد الحفظ; the rest are the next ones round the pool.
 */
export function ensureThabit(t: Thabit, memorized: number[], forKey?: string, save = true): Thabit {
  if (forKey === undefined && isHeldDay(t.day?.key)) return t;
  const key = forKey ?? dayKey();
  if (!t.enabled || t.day?.key === key) return t;
  const pool = thabitPool(t, memorized);
  const prev = t.day;
  const carry = (prev?.pages ?? []).filter((p) => pool.includes(p) && !thabitDone(t, prev!, p));
  const reps: Record<number, number> = {};
  for (const p of carry) reps[p] = prev!.reps[p] ?? 0;
  const tested = (prev?.tested ?? []).filter((p) => carry.includes(p));
  const out = [...carry];
  if (pool.length) {
    // from the first pool page after `at`, going round once at most
    let i = pool.findIndex((p) => p > t.at);
    if (i < 0) i = 0;
    for (let n = 0; n < pool.length && out.length < Math.max(t.perDay, carry.length); n++) {
      const p = pool[(i + n) % pool.length]!; // (pool is not empty here)
      if (out.includes(p)) continue;
      if (t.at > 0 && p <= t.at) t.rounds++; // back at the start of the pool: one round done
      out.push(p);
      t.at = p;
    }
  }
  t.day = { key, pages: out, reps, tested, quizOk: false };
  if (save) saveThabit(t);
  return t;
}

/** what is memorized changed: a page no longer in it leaves today's wird */
export function thabitSync(t: Thabit, memorized: number[], save = true): Thabit {
  const d = t.day;
  if (!t.enabled || !d || t.src !== "mem") return t;
  const mem = new Set(memorized);
  if (d.pages.every((p) => mem.has(p))) return t;
  d.pages = d.pages.filter((p) => mem.has(p));
  for (const k of Object.keys(d.reps)) if (!mem.has(Number(k))) delete d.reps[Number(k)];
  // (none of today's pages is left: the next ones of what is memorized take their place, not a day with nothing)
  if (!d.pages.length) t.day = null;
  if (save) saveThabit(t);
  return t;
}

/** a page read to its end: one more time, if it is one of today's and not done */
export function thabitPass(t: Thabit, page: number): { reps: number; done: boolean } | null {
  const d = t.day;
  if (!t.enabled || !d || !d.pages.includes(page)) return null;
  const n = d.reps[page] ?? 0;
  if (n >= t.reps) return null;
  d.reps[page] = n + 1;
  saveThabit(t);
  return { reps: n + 1, done: n + 1 >= t.reps };
}

export function thabitProgress(t: Thabit): { done: number; total: number; pagesDone: number } {
  const d = t.day;
  if (!t.enabled || !d) return { done: 0, total: 0, pagesDone: 0 };
  let done = 0, pagesDone = 0;
  for (const p of d.pages) { const n = Math.min(t.reps, d.reps[p] ?? 0); done += n; if (t.test && d.tested?.includes(p)) done++; if ((d.reps[p] ?? 0) >= t.reps && (!t.test || !!d.tested?.includes(p))) pagesDone++; }
  const q = t.quiz && d.pages.length ? 1 : 0;
  return { done: done + (q && d.quizOk ? 1 : 0), total: d.pages.length * (t.reps + (t.test ? 1 : 0)) + q, pagesDone };
}
