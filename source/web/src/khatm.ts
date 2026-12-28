// ورد الختمة: a set number of pages a day, read in order through the mushaf until it is finished, then again.
import { safeSet } from "./store";
import { TOTAL_PAGES, arNum, isHeldDay } from "./data";
import { todayKey } from "./hifz";

export interface Khatm {
  enabled: boolean;
  perDay: number; // pages a day
  /** the khatma is meant to take this many days: the pages are shared out evenly, the last days one page more
   *  (604 in 30 days: 20 a day, and 21 on the last four) */
  days?: number;
  pos: number; // next page to read
  dayKey: string;
  dayStart: number; // where today's reading started
  done: number; // finished khatmas
  startedAt: number; // when the current khatma began
  /** (7.31) which of the reciter's ورد الختمة this is ("": the first, kept where it always was) and the name given to it */
  id?: string;
  name?: string;
}

const KEY = "tasmee.khatm";
/** (7.31, the owner: more than one ورد ختمة) the others, by id, in one place */
const MORE = "tasmee.khatms";
const more = (): Record<string, unknown> => { try { const v: unknown = JSON.parse(localStorage.getItem(MORE) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).filter(([k]) => /^[1-9]\d{0,5}$/.test(k))) : {}; } catch { return {}; } }; // (an id is a number: it is written into the page, and a backup file may hold anything)
let cur = "";
export const khatmIds = () => ["", ...Object.keys(more())];
export const useKhatm = (id: string) => { cur = id && id in more() ? id : ""; };
export const khatmNow = () => cur;
export function addKhatm(): string {
  const m = more(); let n = 2; while (String(n) in m) n++;
  m[String(n)] = {}; try { safeSet(MORE, JSON.stringify(m)); } catch {}
  return String(n);
}
export function dropKhatm(id: string) {
  if (!id) return;
  const m = more(); delete m[id]; try { safeSet(MORE, JSON.stringify(m)); } catch {}
  if (cur === id) cur = "";
}
export function khatmName(k: Khatm) {
  if (k.name) return k.name;
  const on = khatmIds().filter((i) => loadKhatm(i).enabled);
  return on.length > 1 ? `ورد الختمة ${arNum(on.indexOf(k.id ?? "") + 1)}` : "ورد الختمة";
}
export const DEFAULT_KHATM: Khatm = { enabled: false, perDay: 20, pos: 1, dayKey: "", dayStart: 1, done: 0, startedAt: 0 };

export function loadKhatm(id = cur): Khatm {
  try {
    const k: unknown = id ? more()[id] : JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!k || typeof k !== "object") return { ...DEFAULT_KHATM, id };
    const v = { ...DEFAULT_KHATM, ...(k as Partial<Khatm>) };
    v.id = id;
    v.name = typeof v.name === "string" ? v.name.replace(/[<>&"]/g, "").trim().slice(0, 30) : ""; if (!v.name) delete v.name;
    v.perDay = Math.max(1, Math.min(TOTAL_PAGES, Math.round(Number(v.perDay)) || 20));
    v.pos = Math.max(1, Math.min(TOTAL_PAGES, Math.round(Number(v.pos)) || 1));
    v.dayStart = Math.max(1, Math.min(TOTAL_PAGES, Math.round(Number(v.dayStart)) || v.pos));
    v.done = Math.max(0, Math.round(Number(v.done)) || 0);
    v.enabled = !!v.enabled;
    if (v.days !== undefined) { const n = Math.round(Number(v.days)); if (n >= 1 && n <= TOTAL_PAGES) v.days = n; else delete v.days; }
    if (typeof v.dayKey !== "string") v.dayKey = "";
    return v;
  } catch { return { ...DEFAULT_KHATM, id }; }
}
export function saveKhatm(k: Khatm) {
  const id = k.id ?? cur;
  try {
    if (!id) return void safeSet(KEY, JSON.stringify(k));
    const m = more(); if (!(id in m)) return;
    m[id] = k; safeSet(MORE, JSON.stringify(m));
  } catch {}
}

/** A new day starts where yesterday's reading stopped. */
export function khatmToday(k: Khatm): Khatm {
  if (!k.enabled) return k;
  const key = todayKey();
  if (k.dayKey !== key && !isHeldDay(k.dayKey)) { k.dayKey = key; k.dayStart = k.pos; saveKhatm(k); }
  return k;
}

/** the pages of a day that starts on this page */
export function khatmGoal(k: Pick<Khatm, "perDay" | "days">, start: number): number {
  if (!k.days) return k.perDay;
  const base = Math.max(1, Math.floor(TOTAL_PAGES / k.days)), extra = TOTAL_PAGES - base * k.days;
  return extra > 0 && TOTAL_PAGES - start + 1 <= extra * (base + 1) ? base + 1 : base;
}
/** Today's portion: pages read so far and the page it ends on (the end of the mushaf at most). */
export function khatmDay(k: Khatm) {
  const read = k.pos >= k.dayStart ? k.pos - k.dayStart : TOTAL_PAGES - k.dayStart + k.pos; // across a finished khatma
  const end = Math.min(TOTAL_PAGES, k.dayStart + khatmGoal(k, k.dayStart) - 1);
  const goal = end - k.dayStart + 1;
  return { read: Math.min(read, goal), goal, from: k.dayStart, to: end, met: read >= goal };
}

/** Days left at this pace, counting today's portion if it is not done yet. */
export const daysLeft = (k: Pick<Khatm, "perDay" | "days" | "pos">) => { let n = 0; for (let p = k.pos; p <= TOTAL_PAGES; p += khatmGoal(k, p)) n++; return n; };

/** Page p has been read. Returns "khatm" when this finished the mushaf, "page" when it advanced, null otherwise. */
export function khatmPass(k: Khatm, p: number): "khatm" | "page" | null {
  if (!k.enabled || p !== k.pos) return null;
  khatmToday(k);
  if (p >= TOTAL_PAGES) {
    k.done++; k.pos = 1; k.startedAt = Date.now();
    saveKhatm(k);
    return "khatm";
  }
  k.pos = p + 1;
  saveKhatm(k);
  return "page";
}

export function startKhatm(perDay: number, from: number, days?: number): Khatm {
  const prev = loadKhatm();
  const k: Khatm = { ...prev, enabled: true, perDay, days: days || undefined, pos: from, dayKey: todayKey(), dayStart: from, startedAt: Date.now() };
  saveKhatm(k);
  return k;
}
