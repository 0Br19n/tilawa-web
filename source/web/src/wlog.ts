// سجل الأوراد: what was done of the memorization wird, day by day. Two records: a picture of each day's wird as it
// last stood (saved with the plan, so the day's last state is what stays), and what happened in it, in order
// (readings, recitals, quizzes passed or not, parts counted by hand or with a sheikh).
import { safeSet } from "./store";
import { dayKey } from "./data";

export const WLOG = "tasmee.wlog", WDAYS = "tasmee.wdays";
/** one thing done: when, which day's wird, what (in words), passed or not, and how («sheikh»: recited to a teacher) */
export type WEv = { t: number; d: string; x: string; ok?: boolean; by?: "sheikh" | "hand" };
/** a day's wird as it stood: each part's pages and how far each got */
export type WDay = {
  key: string;
  nw: { p: number; reps: number; of: number; tested?: boolean; test?: boolean }[];
  near: { pages: number[]; done: number[]; test?: number[]; tested?: number[] };
  far: { pages: number[]; done: number[]; test?: number[]; tested?: number[] };
  quiz: { near?: boolean; far?: boolean };
  half?: number;
};
const read = <T>(k: string, d: T): T => { try { const v = JSON.parse(localStorage.getItem(k) ?? "null"); return v ?? d; } catch { return d; } };
export const wlog = (): WEv[] => { const v = read<WEv[]>(WLOG, []); return Array.isArray(v) ? v : []; };
export const wdays = (): Record<string, WDay> => { const v = read<Record<string, WDay>>(WDAYS, {}); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; };
/** something done today (or on the wird's own day, when an unfinished day is carried) */
let muted = 0;
/** what `f` does is not written in the log one reading at a time (a part counted by hand is written once, as such) */
export function quietly<T>(f: () => T): T { muted++; try { return f(); } finally { muted--; } }
export function logW(x: string, o: { ok?: boolean; by?: "sheikh" | "hand"; day?: string } = {}) {
  if (muted) return;
  const all = wlog();
  all.push({ t: Date.now(), d: o.day ?? dayKey(Date.now()), x, ...(o.ok !== undefined ? { ok: o.ok } : {}), ...(o.by ? { by: o.by } : {}) });
  // (two years of a busy wird at most; the oldest go first)
  safeSet(WLOG, JSON.stringify(all.slice(-4000)));
}
export function snapDay(s: WDay) {
  const all = wdays();
  const prev = all[s.key];
  if (prev && JSON.stringify(prev) === JSON.stringify(s)) return;
  all[s.key] = s;
  const keys = Object.keys(all);
  if (keys.length > 800) for (const k of keys.sort((a, b) => dayOrd(a) - dayOrd(b)).slice(0, keys.length - 800)) delete all[k];
  safeSet(WDAYS, JSON.stringify(all));
}
/** "2026-12-16" (months and days without a leading 0) as a number to sort by */
export const dayOrd = (k: string) => { const [y, m, d] = k.split("-").map(Number); return (y ?? 0) * 10000 + (m ?? 0) * 100 + (d ?? 0); };
