// The Android shell bridge, reminders, and the home-screen widget's rows and its «أتممت».
import { logW, quietly, lookAhead, WLOG, WDAYS } from "../wlog";
import { ayahAt, pageRange, surahName, arNum, TOTAL_PAGES, pageNames, pageHead, pageSurahs, onDay, dayNow } from "../data";
import { esc, toast, ask, undoToast, $, openSheet, timeName, pickTime } from "./common";
import { loadPlan, ensureDay, dayProgress, summaryLine, nextDaySummary, pagesN, todayKey, target, nearPages, readDone, savePlan, needTest, markTested, setMustRead, mustRead, bumpReview, tasmeeOf, hasQuiz, quizOk, quizPassed, releaseHeld, halfName, revCount } from "../hifz";
import { syncSeg, live, starting } from "./live";
import { khatmToday, loadKhatm, khatmDay, khatmGoal, khatmPass, khatmIds, khatmName, khatmNow, useKhatm, type Khatm } from "../khatm";
import { ensureThabit, loadThabit, thabitProgress, thabitOwes, thabitQuizOwed, saveThabit, thabitTested, thabitQuizPassed, thabitIds, thabitName, thabitNow, useThabit, type Thabit } from "../thabit";
import { memRanges, timesN } from "./shared";
import { settings, safeSet } from "../store";
import { hifzHub } from "./hub";
import { thabitSheet } from "./thabit";
import { khatmSheet } from "./khatm";
import { hifzSheet } from "./wird";
import { booted } from "./app";

// ---------- ورد الحفظ ----------
export const pageLabel = (p: number) => { const a = pageHead(p); return pageSurahs(p).length > 1 ? pageNames(p) : `${surahName(a.s)} ${arNum(a.a)}`; };
export const pageFirstWords = (p: number) => esc(ayahAt(pageRange(p)[0]).w.slice(0, 4).join(" "));
/** first words after a half-page split */
export const wordsAfter = (sp: { id: number; w: number }) => {
  const ay = ayahAt(sp.id);
  const rest = sp.w < ay.w.length ? ay.w.slice(sp.w) : ayahAt(sp.id + 1).w;
  return esc(rest.slice(0, 4).join(" "));
};
export type Shell = { setReminders?(json: string, ask: boolean): void; takeOpen?(): string; takeDone?(): string; saveBackup?(name: string, json: string): void; openBackup?(): void; autoBackup?(json: string): string; fileBegin?(name: string): void; fileChunk?(b64: string): void; shareFile?(text: string, mime: string): void; share?(text: string): void };
export const shell = () => (window as unknown as { Shell?: Shell }).Shell;
// ---------- التذكيرات: as many as wanted, each with its time, days and kind ----------
export type RemKind = "all" | "hifz" | "khatm" | "thabit" | "quiz";
export type Rem = { on: boolean; h: number; m: number; days: number[]; kind: RemKind };
export const REM_KINDS: [RemKind, string][] = [["all", "كل الأوراد"], ["hifz", "ورد الحفظ"], ["khatm", "ورد الختمة"], ["thabit", "ورد التثبيت"], ["quiz", "اختبرني"]];
// the week as it is read here: from Saturday (getDay(): Sunday = 0)
export const WEEK: [number, string][] = [[6, "سبت"], [0, "أحد"], [1, "اثنين"], [2, "ثلاثاء"], [3, "أربعاء"], [4, "خميس"], [5, "جمعة"]];
export const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
export function loadRems(): Rem[] {
  let v: unknown = null;
  try { v = JSON.parse(localStorage.getItem("tasmee.reminders") ?? "null"); } catch {}
  if (!Array.isArray(v)) {
    // the single daily reminder of earlier versions
    const r = loadPlan().reminder;
    return r.on ? [{ on: true, h: r.h, m: r.m, days: [...ALL_DAYS], kind: "all" }] : [];
  }
  return v.filter((x) => x && typeof x === "object").slice(0, 20).map((x: Partial<Rem>) => ({
    on: !!x.on, h: Math.min(23, Math.max(0, Math.round(Number(x.h)) || 0)), m: Math.min(59, Math.max(0, Math.round(Number(x.m)) || 0)),
    days: Array.isArray(x.days) ? [...new Set(x.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [...ALL_DAYS],
    kind: REM_KINDS.some(([k]) => k === x.kind) ? x.kind! : "all",
  }));
}
export const saveRems = (r: Rem[]) => { safeSet("tasmee.reminders", JSON.stringify(r)); };
/**
 * The reminders fire while the app is closed, so the phone is told, each time something changes, what is left of
 * each wird today, what it will be on the days after (if the app is not opened before then), and whether today's
 * is already finished (then the reminders for it stay silent).
 */
/** "thabit.2" → the second ورد تثبيت becomes the one the sheets and a take work on ("thabit": the first); the kind */
export function useWird(g: string): string {
  const [k = "", id = ""] = g.split(".");
  if (k === "thabit") useThabit(id); else if (k === "khatm") useKhatm(id);
  return k;
}
/** runs `f` and puts back which wird of each kind was being worked on */
function keepWirds<T>(f: () => T): T { const a = thabitNow(), b = khatmNow(); try { return f(); } finally { useThabit(a); useKhatm(b); } }
const wkeyOf = (kind: string, id?: string) => (id ? `${kind}.${id}` : kind);
export function syncReminder(ask = false) {
  const sh = shell();
  if (!sh?.setReminders) return;
  if (drainWidgetDone()) syncSeg();
  const plan = ensureDay(loadPlan());
  const ks = khatmIds().map((id) => khatmToday(loadKhatm(id))).filter((k) => k.enabled);
  const ths = thabitIds().map((id) => ensureThabit(loadThabit(id), plan.memorized)).filter((t) => t.enabled);
  // (d, t: how far today's wird is, for the home-screen widget's bar. Several wirds of a kind: their line is the first
  // one's that is not done, their measures are added, and the kind is done when each of them is)
  const info: Record<string, { today: string; next: string; done: boolean; d?: number; t?: number }> = {};
  if (plan.enabled && plan.day) {
    const pr = dayProgress(plan);
    info.hifz = { today: summaryLine(plan), next: nextDaySummary(plan), done: pr.total > 0 && pr.done >= pr.total, d: pr.done, t: pr.total };
  }
  const add = (kind: string, x: { today: string; next: string; done: boolean; d: number; t: number }) => {
    const o = info[kind];
    if (!o) { info[kind] = x; return; }
    info[kind] = { today: o.done && !x.done ? x.today : o.today, next: o.next, done: o.done && x.done, d: (o.d ?? 0) + x.d, t: (o.t ?? 0) + x.t };
  };
  for (const k of ks) {
    const d = khatmDay(k), nm = k.name ?? "الختمة";
    add("khatm", { today: `${nm}: ${pagesN(Math.max(0, d.goal - d.read))} من صفحة ${arNum(k.pos)}`, next: `${nm}: ${pagesN(Math.min(khatmGoal(k, k.pos), TOTAL_PAGES - k.pos + 1))} من صفحة ${arNum(k.pos)}`, done: d.met, d: Math.min(d.read, d.goal), t: d.goal });
  }
  for (const th of ths) {
    if (!th.day) continue;
    const pr = thabitProgress(th), nm = th.name ?? "التثبيت";
    const left = th.day.pages.filter((x) => (th.day!.reps[x] ?? 0) < th.reps);
    add("thabit", { today: `${nm}: ${left.length ? `صفحة ${left.map(arNum).join(" و")}` : thabitOwes(th).length ? "بقي التسميع غيباً" : thabitQuizOwed(th) ? "بقي الاختبار" : "تمّ"}`, next: `${nm}: ${pagesN(th.perDay)} ${timesN(th.reps)}`, done: pr.total > 0 && pr.done >= pr.total, d: pr.done, t: pr.total });
  }
  // the home-screen widget: each part of each wird as a row to start it from, today's and (for a new day before the
  // app is opened) tomorrow's
  // (a take begun before midnight and still running: what is sent is its day's, and the day after it is today)
  const day = dayNow(), tomorrow = day === todayKey() ? todayKey(Date.now() + 86400000) : todayKey();
  let rows: WRow[] = [], next: WRow[] = [];
  try { rows = widgetRows(plan, ths, ks); } catch {}
  if (sh.takeDone && appLeaving) widgetAfter(rows);
  try {
    const p2 = plan.enabled ? ensureDay(JSON.parse(JSON.stringify(plan)), tomorrow, false) : plan;
    const t2 = ths.map((th) => ensureThabit(JSON.parse(JSON.stringify(th)) as Thabit, p2.memorized, tomorrow, false));
    const k2 = ks.map((k) => { const c = JSON.parse(JSON.stringify(k)) as Khatm; c.dayKey = tomorrow; c.dayStart = c.pos; return c; });
    next = widgetRows(p2, t2, k2);
  } catch {}
  try { const wl = settings.widget, style = { dark: wl.theme === "app" ? document.documentElement.dataset.theme !== "light" : wl.theme === "dark", accent: wl.accent, alpha: wl.alpha, round: wl.round, btn: wl.btn, done: wl.done };
    sh.setReminders(JSON.stringify({ items: loadRems(), day, info, rows, next, style }), ask); } catch {}
}
/** «أتممت»: asked first, since one tap finishes the whole part */
/** is the reading of this part still owed today (apart from its تسميع and its quiz)? */
export function readOwed(g: string): boolean {
  const kd = useWird(g);
  if (kd === "khatm") { const k = khatmToday(loadKhatm()); return k.enabled && !khatmDay(k).met; }
  if (kd === "thabit") { const t = ensureThabit(loadThabit(), loadPlan().memorized); return !!t.enabled && !!t.day && t.day.pages.some((p) => (t.day!.reps[p] ?? 0) < t.reps); }
  const pl = ensureDay(loadPlan()), d = pl.enabled ? pl.day : null;
  if (!d) return false;
  if (g === "new") { const t = target(pl); return d.newPages.some((p) => (d.reps[p] ?? 0) < t); }
  return (g === "near" ? nearPages(pl) : d.farPages).length > 0 && !readDone(pl, g as "near" | "far");
}
/** `readOnly` (the widget's «أتممت»): the reading alone, what is recited from memory and the quiz stay owed */
export async function confirmDone(g: string, name: string, back?: () => void, readOnly = false) {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  if (readOnly && !g.startsWith("khatm")) {
    if (!readOwed(g)) return toast(`قراءة ${name} منتهية، وبقي تسميعه أو اختباره`, "", 4000);
    if (!(await ask(`أتممت قراءة ${name}؟`, `تُحسب قراءة <strong>${name}</strong> منتهية اليوم بضغطة واحدة، بلا مايك. وإن كان له تسميع أو اختبار فيبقى عليك.`, "نعم، قرأته", { no: "لا" }))) return;
    return partDone(g, back, true);
  }
  if (!(await ask(`أتممت ${name}؟`, `يُحسب <strong>${name}</strong> منتهياً اليوم كله بضغطة واحدة، بلا قراءة بالمايك${g.startsWith("khatm") ? "، وتنتقل الختمة إلى ما بعد ورد اليوم" : " ولا تسميع ولا اختبار"}.`, "نعم، أتممته", { no: "لا" }))) return;
  partDone(g, back);
}
/** a part of today's wird counted as done in the records: its readings, and unless `readOnly` its تسميع and its quiz.
 *  The part's name, or null when there is no such part today. */
export function countPart(g: string, readOnly: boolean): string | null {
  let name = "";
  if (g === "new" || g === "near" || g === "far") {
    const pl = ensureDay(loadPlan());
    if (!pl.enabled || !pl.day) return null;
    const d = pl.day;
    if (g === "new") {
      if (!d.newPages.length) return null;
      const t = target(pl);
      for (const p of d.newPages) d.reps[p] = Math.max(d.reps[p] ?? 0, t);
      savePlan(pl);
      if (!readOnly) for (const p of d.newPages) if (needTest(pl, p)) markTested(pl, p);
      setMustRead(pl, mustRead(pl).filter((x) => d.newPages.includes(x)), false);
      name = "الجديد";
    } else {
      for (let i = 0; i < 25 && !readDone(pl, g); i++) bumpReview(pl, g);
      savePlan(pl);
      if (!readOnly) { for (const p of tasmeeOf(pl, g).left) markTested(pl, p); if (hasQuiz(pl, g) && !quizOk(pl, g)) quizPassed(pl, g); }
      setMustRead(pl, mustRead(pl).filter((x) => (g === "near" ? nearPages(pl) : d.farPages).includes(x)), false);
      releaseHeld(pl); savePlan(pl);
      name = g === "near" ? "الجوار" : "المراجعة";
    }
  } else if (useWird(g) === "thabit") {
    const t = ensureThabit(loadThabit(), loadPlan().memorized);
    if (!t.enabled || !t.day) return null;
    for (const p of t.day.pages) t.day.reps[p] = Math.max(t.day.reps[p] ?? 0, t.reps);
    saveThabit(t);
    if (!readOnly) { if (t.test) for (const p of t.day.pages) thabitTested(t, p); if (t.quiz) thabitQuizPassed(t); }
    name = t.name ?? "التثبيت";
  } else if (useWird(g) === "khatm") {
    const k = khatmToday(loadKhatm());
    if (!k.enabled) return null;
    for (let i = 0; i < 700 && !khatmDay(k).met; i++) if (khatmPass(k, k.pos) === "khatm") break;
    name = khatmName(k);
  } else return null;
  return name;
}
/** «أتممت» by hand, with «تراجع» */
export function partDone(g: string, back: () => void = hifzHub, readOnly = false) {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  const keys = ["tasmee.hifz", "tasmee.thabit", "tasmee.khatm", "tasmee.thabits", "tasmee.khatms", WLOG, WDAYS], before = keys.map((k) => localStorage.getItem(k));
  const name = quietly(() => countPart(g, readOnly));
  if (name != null) { logW(readOnly ? `قراءة ${name}: حُسبت بزر «أتممت»` : `${name}: حُسب منتهياً بزر «أتممت»`, { ok: true, by: "hand" }); if (g === "new" || g === "near" || g === "far") savePlan(loadPlan()); }
  if (name == null) return g.startsWith("thabit") ? thabitSheet() : g.startsWith("khatm") ? khatmSheet() : g === "new" || g === "near" || g === "far" ? hifzSheet() : hifzHub();
  syncSeg(); syncReminder();
  back();
  undoToast(readOnly ? `حُسبت قراءة ${name} ✓` : `حُسب ${name} منتهياً اليوم ✓`, () => { keys.forEach((k, i) => (before[i] == null ? localStorage.removeItem(k) : localStorage.setItem(k, before[i]!))); syncSeg(); syncReminder(); if (!$("sheet").hidden) back(); }, 8000);
}
/** a row of the widget: what it is, where it stands, what a tap starts ("go:new"…) */
export type WRow = { t: string; s: string; n: string; a: string; done: boolean; go: string; x: boolean; k: string; r?: Partial<WRow>; dd?: number };
export function widgetRows(plan: ReturnType<typeof loadPlan>, ths: Thabit[], ks: Khatm[]): WRow[] {
  const rows: WRow[] = [];
  const d = plan.enabled ? plan.day : null;
  if (d) {
    const t = target(plan);
    if (d.newPages.length) {
      const reps = d.newPages.reduce((n, p) => n + Math.min(t, d.reps[p] ?? 0), 0), all = d.newPages.length * t;
      const owes = d.newPages.some((p) => needTest(plan, p)), read = reps >= all;
      rows.push({ t: "الجديد", s: `${d.newPages.length > 1 ? "الصفحات" : "صفحة"} ${d.newPages.map(arNum).join(" و")}${d.half ? ` · ${halfName(d.half)}` : ""}`,
        n: read ? "" : `${arNum(reps)}/${arNum(all)}`, a: !read ? (reps ? "أكمل" : "اقرأ") : owes ? "سمّع" : "", done: read && !owes, go: "go:new", x: !read, k: "hifz" });
    } else if (d.heldPages?.length) rows.push({ t: "الجديد", s: "بعد إتمام المراجعة", n: "", a: "", done: false, go: "go:hifz", x: false, k: "hifz" });
    for (const r of ["near", "far"] as const) {
      const pgs = r === "near" ? nearPages(plan) : d.farPages;
      if (!pgs.length) continue;
      const read = readDone(plan, r), left = tasmeeOf(plan, r).left.length, quiz = hasQuiz(plan, r) && !quizOk(plan, r);
      const doneP = pgs.filter((x) => (r === "near" ? d.nearDone : d.farDone).includes(x)).length, begun = pgs.some((x) => revCount(plan, x) > 0);
      rows.push({ t: r === "near" ? "الجوار" : "المراجعة", s: memRanges(pgs).replace(/^الصفحات? /, "ص "),
        n: read ? "" : `${arNum(doneP)}/${arNum(pgs.length)}`, a: !read ? (begun ? "أكمل" : "اقرأ") : left ? "سمّع" : quiz ? "اختبار" : "", done: read && !left && !quiz, go: `go:${r}`, x: !read, k: "hifz" });
    }
  }
  for (const th of ths) {
    if (!th.enabled || !th.day?.pages.length) continue;
    const pr = thabitProgress(th), owes = thabitOwes(th).length > 0, quiz = thabitQuizOwed(th);
    const read = th.day.pages.every((p) => (th.day!.reps[p] ?? 0) >= th.reps);
    rows.push({ t: th.name ?? (ths.length > 1 ? `التثبيت ${arNum(ths.indexOf(th) + 1)}` : "التثبيت"), s: `${th.day.pages.length > 1 ? "الصفحات" : "صفحة"} ${th.day.pages.map(arNum).join(" و")}`, n: read ? "" : `${arNum(pr.pagesDone)}/${arNum(th.day.pages.length)}`,
      a: !read ? (pr.done ? "أكمل" : "اقرأ") : owes ? "سمّع" : quiz ? "اختبار" : "", done: read && !owes && !quiz, go: `go:${wkeyOf("thabit", th.id)}`, x: !read, k: "thabit" });
  }
  for (const k of ks) {
    if (!k.enabled) continue;
    const kd = khatmDay(k);
    rows.push({ t: k.name ?? (ks.length > 1 ? `الختمة ${arNum(ks.indexOf(k) + 1)}` : "الختمة"), s: `من صفحة ${arNum(k.pos)} · ${pageNames(k.pos)}`, n: kd.met ? "" : `${arNum(Math.min(kd.read, kd.goal))}/${arNum(kd.goal)}`, a: kd.met ? "" : kd.read ? "أكمل" : "اقرأ", done: kd.met, go: `go:${wkeyOf("khatm", k.id)}`, x: !kd.met, k: "khatm" });
  }
  return rows;
}
/** how far a wird is today, in the units of the widget's bar */
export function kindDone(k: string): number {
  // (all the wirds of the kind together, as the widget's bar adds them)
  if (k === "khatm") return khatmIds().reduce((n, id) => { const kh = khatmToday(loadKhatm(id)); if (!kh.enabled) return n; const d = khatmDay(kh); return n + Math.min(d.read, d.goal); }, 0);
  if (k === "thabit") return thabitIds().reduce((n, id) => { const t = ensureThabit(loadThabit(id), loadPlan().memorized); return t.enabled ? n + thabitProgress(t).done : n; }, 0);
  return dayProgress(ensureDay(loadPlan())).done;
}
/**
 * What each row becomes once its reading is counted from the widget, worked out by counting it for real and putting
 * the records back: the widget shows it at once, on the home screen, and the app counts it when it next runs.
 */
export function widgetAfter(rows: WRow[]) {
  // (7.37) …the wird's log and its days among what is put back: until then each leaving of the app left in «سجل الورد»
  // a line for every page of الجوار and المراجعة not yet read («قراءة المراجعة · صفحة…», never read), and the day
  // shown as it would be after «أتممت»
  const keys = ["tasmee.hifz", "tasmee.thabit", "tasmee.khatm", "tasmee.thabits", "tasmee.khatms", WLOG, WDAYS];
  lookAhead(() => quietly(() => keepWirds(() => {
  for (const row of rows) {
    if (!row.x) continue;
    const before = keys.map((k) => localStorage.getItem(k)), d0 = kindDone(row.k);
    try {
      if (countPart(row.go.slice(3), true) == null) continue;
      const plan = ensureDay(loadPlan());
      const r2 = allRows(plan).find((x) => x.go === row.go);
      if (r2) { row.r = { s: r2.s, n: r2.n, a: r2.a, done: r2.done }; row.dd = kindDone(row.k) - d0; }
    } catch {} finally { keys.forEach((k, i) => { try { if (before[i] == null) localStorage.removeItem(k); else if (localStorage.getItem(k) !== before[i]) localStorage.setItem(k, before[i]!); } catch { /* full: left as it is */ } }); }
  }
  })));
}
/** today's rows of every wird kept */
export function allRows(plan: ReturnType<typeof loadPlan>): WRow[] {
  return widgetRows(plan, thabitIds().map((id) => ensureThabit(loadThabit(id), plan.memorized)).filter((t) => t.enabled), khatmIds().map((id) => khatmToday(loadKhatm(id))).filter((k) => k.enabled));
}
/** the day of the wird kept now: of this part's */
function dayOf(g: string): string {
  const kd = useWird(g);
  if (kd === "khatm") return khatmToday(loadKhatm()).dayKey;
  if (kd === "thabit") return ensureThabit(loadThabit(), loadPlan().memorized).day?.key ?? "";
  return ensureDay(loadPlan()).day?.key ?? "";
}
/** the parts counted as read from the widget while the app was away: counted in the records now */
/** true while the app is being left: only then is the widget told what each row becomes after «أتممت» (costly to work out) */
export let appLeaving = false;
export function appLeft() { if (!booted || live || starting) return; appLeaving = true; try { syncReminder(); } finally { appLeaving = false; } }
export let draining = false;
export function drainWidgetDone(): boolean {
  const sh = shell();
  if (draining || !sh?.takeDone || live || starting) return false;
  draining = true;
  let any = false;
  try {
    for (const it of (sh.takeDone() || "").split(",")) {
      const [g, day] = it.split("@");
      if (!g || !day) continue;
      // (7.38: counted for the day it was pressed on, also when the app is next opened on another: until then it was
      // thrown away, and what the widget had shown as done came back unread)
      keepWirds(() => onDay(day, () => {
        if (dayOf(g) !== day) return;
        const name = quietly(() => countPart(g, true));
        if (name == null) return;
        logW(`قراءة ${name}: حُسبت بزر «أتممت» من الودجت`, { ok: true, by: "hand", day });
        if (g === "new" || g === "near" || g === "far") savePlan(loadPlan());
        any = true;
      }));
    }
  } catch {} finally { draining = false; }
  return any;
}
export const remSummary = () => {
  const on = loadRems().filter((r) => r.on);
  return on.length ? on.map((r) => `${String(r.h).padStart(2, "0").replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩".charAt(+d))}:${String(r.m).padStart(2, "0").replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩".charAt(+d))}`).join(" · ") : "لا تذكيرات";
};
export function remindersSheet() {
  const rems = loadRems();
  openSheet("التذكيرات", `<div id="rem-list"></div>
    <div class="btns"><button class="btn" id="rem-add">+ أضف تذكيراً</button></div>
    <p class="note">يخبرك بما بقي من الورد، ولا يصلك إن أتممته.</p>
    ${(shell() as { battery?(): void } | undefined)?.battery ? `<p class="note">إذا تأخر التذكير فاستثنِ «تلاوة» من توفير البطارية. <button class="linkbtn" id="rem-bat">افتح إعداد البطارية</button></p>` : ""}`, { back: hifzHub });
  document.getElementById("rem-bat")?.addEventListener("click", () => (shell() as { battery?(): void }).battery?.());
  const save = (ask = false) => { saveRems(rems); syncReminder(ask); };
  const draw = () => {
    $("rem-list").innerHTML = rems.length ? rems.map((r, i) => `<div class="rem-card${r.on ? "" : " off"}" data-i="${i}">
      <div class="rem-top"><button class="time" data-f="t" aria-label="وقت التذكير">${timeName(r.h, r.m)}</button>
        <select class="sel" data-f="kind" aria-label="نوع التذكير">${REM_KINDS.map(([k, n]) => `<option value="${k}" ${k === r.kind ? "selected" : ""}>${n}</option>`).join("")}</select>
        <button class="sw ${r.on ? "on" : ""}" data-f="on" role="switch" aria-checked="${r.on}" aria-label="تشغيل التذكير"></button></div>
      <div class="rem-days">${WEEK.map(([d, n]) => `<button data-d="${d}" class="${r.days.includes(d) ? "on" : ""}" aria-pressed="${r.days.includes(d)}">${n}</button>`).join("")}</div>
      <button class="linkbtn danger" data-f="del">حذف</button></div>`).join("") : `<p class="empty">لا تذكيرات بعد</p>`;
    $("rem-list").querySelectorAll<HTMLElement>(".rem-card").forEach((card) => {
      const r = rems[Number(card.dataset.i)];
      if (!r) return; // (each card is drawn from the list)
      card.querySelector<HTMLElement>('[data-f="t"]')!.onclick = async () => { const t = await pickTime(r.h, r.m); if (t) { r.h = t.h; r.m = t.m; save(); draw(); } };
      card.querySelector<HTMLSelectElement>('[data-f="kind"]')!.onchange = (e) => { r.kind = (e.target as HTMLSelectElement).value as RemKind; save(); };
      card.querySelector<HTMLElement>('[data-f="on"]')!.onclick = () => { r.on = !r.on; save(r.on); draw(); };
      card.querySelector<HTMLElement>('[data-f="del"]')!.onclick = () => { rems.splice(Number(card.dataset.i), 1); save(); draw(); };
      card.querySelectorAll<HTMLElement>("[data-d]").forEach((b) => (b.onclick = () => {
        const d = Number(b.dataset.d);
        if (r.days.includes(d)) { if (r.days.length === 1) return void toast("اختر يوماً واحداً على الأقل"); r.days = r.days.filter((x) => x !== d); } else r.days.push(d);
        save(); draw();
      }));
    });
  };
  $("rem-add").onclick = () => {
    if (rems.length >= 20) return void toast("يكفي عشرون تذكيراً");
    rems.push({ on: true, h: 20, m: 0, days: [...ALL_DAYS], kind: "all" });
    save(true); draw();
  };
  draw();
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  (window as unknown as { onAppHide: () => void }).onAppHide = appLeft;
  (window as unknown as { onWidgetDone: () => void }).onWidgetDone = () => {
    if (!booted || !drainWidgetDone()) return;
    syncSeg(); syncReminder();
    const t = $("sheet").hidden ? "" : $("sheet-title").textContent ?? "";
    if (t === "الأوراد") hifzHub(); else if (t === "ورد الحفظ") hifzSheet(); else if (t === thabitName(loadThabit())) thabitSheet(); else if (t === khatmName(loadKhatm())) khatmSheet();
  };
}
