// ورد الختمة: a set number of pages a day, read in order through the mushaf until it is finished, then again.
import { TOTAL_PAGES } from "./data";
import { todayKey } from "./hifz";

export interface Khatm {
  enabled: boolean;
  perDay: number; // pages a day
  pos: number; // next page to read
  dayKey: string;
  dayStart: number; // where today's reading started
  done: number; // finished khatmas
  startedAt: number; // when the current khatma began
}

const KEY = "tasmee.khatm";
export const DEFAULT_KHATM: Khatm = { enabled: false, perDay: 20, pos: 1, dayKey: "", dayStart: 1, done: 0, startedAt: 0 };

export function loadKhatm(): Khatm {
  try {
    const k = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (!k || typeof k !== "object") return { ...DEFAULT_KHATM };
    const v = { ...DEFAULT_KHATM, ...k };
    v.perDay = Math.max(1, Math.min(TOTAL_PAGES, Math.round(Number(v.perDay)) || 20));
    v.pos = Math.max(1, Math.min(TOTAL_PAGES, Math.round(Number(v.pos)) || 1));
    v.dayStart = Math.max(1, Math.min(TOTAL_PAGES, Math.round(Number(v.dayStart)) || v.pos));
    v.done = Math.max(0, Math.round(Number(v.done)) || 0);
    v.enabled = !!v.enabled;
    if (typeof v.dayKey !== "string") v.dayKey = "";
    return v;
  } catch { return { ...DEFAULT_KHATM }; }
}
export function saveKhatm(k: Khatm) {
  try { localStorage.setItem(KEY, JSON.stringify(k)); } catch {}
}

/** A new day starts where yesterday's reading stopped. */
export function khatmToday(k: Khatm): Khatm {
  if (!k.enabled) return k;
  const key = todayKey();
  if (k.dayKey !== key) { k.dayKey = key; k.dayStart = k.pos; saveKhatm(k); }
  return k;
}

/** Today's portion: pages read so far and the page it ends on (the end of the mushaf at most). */
export function khatmDay(k: Khatm) {
  const read = k.pos >= k.dayStart ? k.pos - k.dayStart : TOTAL_PAGES - k.dayStart + k.pos; // across a finished khatma
  const end = Math.min(TOTAL_PAGES, k.dayStart + k.perDay - 1);
  const goal = end - k.dayStart + 1;
  return { read: Math.min(read, goal), goal, from: k.dayStart, to: end, met: read >= goal };
}

/** Days left at this pace, counting today's portion if it is not done yet. */
export const daysLeft = (k: Khatm) => Math.ceil((TOTAL_PAGES - k.pos + 1) / k.perDay);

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

export function startKhatm(perDay: number, from: number): Khatm {
  const prev = loadKhatm();
  const k: Khatm = { ...prev, enabled: true, perDay, pos: from, dayKey: todayKey(), dayStart: from, startedAt: Date.now() };
  saveKhatm(k);
  return k;
}
