// سجل الأوراد: what was done of the memorization wird, day by day. Two records: a picture of each day's wird as it
// last stood (saved with the plan, so the day's last state is what stays), and what happened in it, in order
// (readings, recitals, quizzes passed or not, parts counted by hand or with a sheikh).
import { safeSet, okTime } from "./store";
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
export const wlog = (): WEv[] => { const v = read<unknown>(WLOG, []); return Array.isArray(v) ? (v as (Partial<WEv> | null)[]).filter((e): e is WEv => !!e && typeof e === "object" && okTime(e.t) && typeof e.x === "string" && typeof e.d === "string" && /^\d{4}-\d{1,2}-\d{1,2}$/.test(e.d)).map((e) => ({ t: e.t, d: e.d.slice(0, 12), x: e.x.slice(0, 200), ...(typeof e.ok === "boolean" ? { ok: e.ok } : {}), ...(e.by === "sheikh" || e.by === "hand" ? { by: e.by } : {}) })) : []; };
/** (7.37) each day as read from the phone, checked field by field and in the order a day is written in (`daySnap`): a
 *  spoiled value, or a backup from elsewhere, kept «سجل الورد» from opening, and a day's name went into the page as it was */
export const wdays = (): Record<string, WDay> => {
  const v = read<unknown>(WDAYS, {}), out: Record<string, WDay> = {};
  if (!v || typeof v !== "object" || Array.isArray(v)) return out;
  const pages = (x: unknown): number[] => (Array.isArray(x) ? x.filter((p): p is number => Number.isInteger(p) && p >= 1 && p <= 604) : []);
  const num = (x: unknown) => (typeof x === "number" && x >= 0 && x < 1000 ? Math.round(x) : 0);
  type Raw = Record<string, unknown>;
  const part = (x: unknown): WDay["near"] => { const o = (x && typeof x === "object" ? x : {}) as Raw; return { pages: pages(o["pages"]), done: pages(o["done"]), ...(Array.isArray(o["test"]) ? { test: pages(o["test"]), tested: pages(o["tested"]) } : {}) }; };
  for (const [k, d0] of Object.entries(v as Raw)) {
    if (!/^\d{4}-\d{1,2}-\d{1,2}$/.test(k) || !d0 || typeof d0 !== "object") continue;
    const d = d0 as Raw, q = (d["quiz"] && typeof d["quiz"] === "object" ? d["quiz"] : {}) as Raw;
    out[k] = {
      key: k,
      nw: (Array.isArray(d["nw"]) ? (d["nw"] as (Raw | null)[]) : []).filter((n): n is Raw => !!n && typeof n === "object" && pages([n["p"]]).length === 1)
        .map((n) => ({ p: n["p"] as number, reps: num(n["reps"]), of: Math.max(1, num(n["of"])), ...(n["test"] ? { test: true, tested: !!n["tested"] } : {}) })),
      near: part(d["near"]), far: part(d["far"]),
      quiz: { ...(typeof q["near"] === "boolean" ? { near: q["near"] } : {}), ...(typeof q["far"] === "boolean" ? { far: q["far"] } : {}) },
      ...(d["half"] === 1 || d["half"] === 2 ? { half: d["half"] } : {}),
    };
  }
  return out;
};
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
let looking = 0;
/** a look ahead whose records are all put back (ui/widget.ts `widgetAfter`): the days are not read and written for it.
 *  Not `quietly`'s own flag: a real «أتممت» goes through that one, and its day is to be kept */
export function lookAhead<T>(f: () => T): T { looking++; try { return f(); } finally { looking--; } }
export function snapDay(s: WDay) {
  if (looking) return;
  const all = wdays();
  const prev = all[s.key];
  if (prev && JSON.stringify(prev) === JSON.stringify(s)) return;
  all[s.key] = s;
  const keys = Object.keys(all);
  if (keys.length > 800) for (const k of keys.sort((a, b) => dayOrd(a) - dayOrd(b)).slice(0, keys.length - 800)) delete all[k];
  safeSet(WDAYS, JSON.stringify(all));
}
/** "2026-12-16" (months and days without a leading 0) as a number to sort by */
/**
 * (7.37) Once: the lines the widget's look ahead left in the log (see ui/widget.ts `widgetAfter`), taken out. They are
 * readings of الجوار and المراجعة written two or more within a second and a half of each other, which no reading with
 * the microphone does (a page takes a minute and more). A real «أتممت» from the widget wrote such lines too, with no
 * mark of its own, and goes with them: the day's own record is what keeps that.
 */
export function dropFalseReadings(): number {
  try {
    if (localStorage.getItem("tasmee.wlogFix1")) return 0;
    const all = wlog(), read = (e: WEv | undefined) => !!e && typeof e.x === "string" && !e.by && /^قراءة (الجوار|المراجعة) · صفحة /.test(e.x) && typeof e.t === "number";
    const bad = new Set<number>();
    for (let i = 1; i < all.length; i++) if (read(all[i - 1]) && read(all[i]) && Math.abs(all[i]!.t - all[i - 1]!.t) < 1500) { bad.add(i - 1); bad.add(i); }
    if (bad.size) safeSet(WLOG, JSON.stringify(all.filter((_, i) => !bad.has(i))));
    localStorage.setItem("tasmee.wlogFix1", "1");
    return bad.size;
  } catch { return 0; }
}
export const dayOrd = (k: string) => { const [y, m, d] = k.split("-").map(Number); return (y ?? 0) * 10000 + (m ?? 0) * 100 + (d ?? 0); };
