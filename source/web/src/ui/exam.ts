// Quizzes and recitals from memory (اختبار، اختبرني).
import { state, settings, forgetTakeMistake, addManualMistake, type TakeKind } from "../store";
import { ayahId, ayahAt, pageOf, pageRange, arNum, normalize, surahName, TOTAL_PAGES, ayahOr, itemAt } from "../data";
import { loadPlan, todayKey, ensureDay, needTest, mustRead, setMustRead, roleOf, halfName, testMax, markTested, tasmeeOf, readDone, nearPages, quizSize, quizPassed, hasQuiz, quizOk, pagesN } from "../hifz";
import { pickQuiz } from "../quiz";
import { logW } from "../wlog";
import { plural } from "./shared";
import { S, ask, toast, closeSheet, openSheet, esc, ICON, $ } from "./common";
import type { Passage } from "../engine";
import { passageFrom, declared, live, starting, autoVeil, baseMarks, startLive, syncSeg, unVeil, stopLive, takeKeys, stopping, dismissMistake, extra, wirdSegment, markOwnMistake, mistakeOf, dismissed, newDay } from "./live";
import { mushaf } from "./app";
import { blindDirty } from "./veil";
import { wkey, unkey } from "../mushaf";
import { hifzSheet } from "./wird";
import { syncReminder, pageLabel } from "./widget";
import { rangePicker } from "./range";
import { hifzHub } from "./hub";
import { unlockWird } from "./lock";

/**
 * اختبرني: a random ayah from what is memorized (or, with no plan, from what was recited before). The page is hidden,
 * its first words are shown, and the microphone starts: the reciter carries on from there.
 */
export const quizAsked: number[] = [];
/** what اختبرني asks now, and a word on why (see quiz.ts) */
export function quizPick(pages: number[], lim?: [number, number]): { id: number; why: string } {
  const weak = new Map<number, number[]>(); // page → the ayahs with a weak word
  for (const k of Object.keys(state.wscore ?? {})) {
    const [su, a] = unkey(k), id = ayahId(su, a);
    if (!ayahOr(id)) continue;
    const pg = pageOf(id);
    if (!weak.has(pg)) weak.set(pg, []);
    if (!weak.get(pg)!.includes(id)) weak.get(pg)!.push(id);
  }
  // when each page was last recited to the microphone, or ticked as reviewed in the wird
  const last = new Map<number, number>();
  const seen = (pg: number, t: number) => { if ((last.get(pg) ?? 0) < t) last.set(pg, t); };
  for (const se of state.sessions) for (const a of se.ayahs) seen(pageOf(a), se.start);
  for (const [pg, t] of Object.entries(loadPlan().lastRev)) seen(Number(pg), Number(t) || 0);
  // (a range chosen in «اختبرني»: on its first and last pages only the ayahs inside it are asked)
  const range = (pg: number): [number, number] => { const [f, t] = pageRange(pg); return lim ? [Math.max(f, lim[0]), Math.min(t, lim[1])] : [f, t]; };
  const q = pickQuiz({ pages, weak, last, range, asked: quizAsked, now: Date.now() });
  quizAsked.push(q.id); if (quizAsked.length > 12) quizAsked.shift();
  const why = q.why === "ayah" ? "آية أخطأت فيها من قبل" : q.why === "page" ? "صفحة فيها خطأ سابق" : q.why === "old" ? `لم تتلُ هذه الصفحة منذ ${plural(q.days, "يوم", "يومين", "أيام", "يوماً")}` : "";
  return { id: q.id, why };
}
/** القيود: the quiz that follows الجوار and المراجعة. Questions from today's review pages; each is recited from
 * memory for about `qlen` lines; passed when the mistakes in all of them are within the limit. */
export type ExamPart = { from: number; keys: string[]; end: { id: number; w: number }; page: number; say: string; to: string; ctx?: string; sura?: string };
/** A recital from memory, judged: one part (a page's تسميع) or several (a quiz's questions). The mushaf is hidden; the
 * line at the top says where to begin; each part ends at its last word; and a window at the end shows the mistakes,
 * lets them be corrected, and gives the verdict. */
export type Exam = { title: string; kind: TakeKind; max: number; parts: ExamPart[]; i: number; errs: string[]; done: (pass: boolean, pages: number[]) => void;
  /** a quiz: the reciter is not told the surah nor where the question ends, and what he finished of it is kept (under `id`) */
  quiz?: boolean; id?: string;
  /** the day of the wird it is for */
  day?: string;
  /** each part's take: its mistakes, and where they were recorded (to take a false one back out) */
  takes?: { keys: Set<string>; rec: Set<string>; sid?: string; before?: Record<string, number> }[] };
export const hidePlace = () => !!S.exam?.quiz || S.meQuiz;
/** the question being asked now */
export const partNow = (e: Exam) => itemAt(e.parts, e.i);
/** the first and the last word of a stretch (never empty) */
const firstLast = (keys: string[]) => [unkey(itemAt(keys, 0)), unkey(itemAt(keys, keys.length - 1))] as const;
/** what the engine is told a part is: as the wird's reading does, only when the part starts at an ayah's first word
 *  (else it finds the place by itself); a part that goes on into the next surah is not declared (`declared`). */
export function examPassage(pt: ExamPart): Passage | null {
  const [[fs, , fw], [ls]] = firstLast(pt.keys);
  return fw !== 1 ? null : fs === ls ? passageFrom(pt.from) : declared(pt.from, pt.end.id);
}
/** a question's length, in quarters of a page */
export function qlenName(q: number): string {
  const whole = Math.floor(q / 4), part = ["", "ربع", "نصف", "ثلاثة أرباع"][q % 4];
  if (!whole) return `${part} صفحة`;
  const w = whole === 1 ? "صفحة" : whole === 2 ? "صفحتان" : `${arNum(whole)} صفحات`;
  return part ? `${w} و${part}` : whole === 1 ? "صفحة كاملة" : w;
}
/** A quiz question is asked as an examiner asks it: the ayah's opening words, enough of them to be found nowhere else
 *  in the Quran, and no surah named. An ayah that is repeated (or opens another one) is given with what comes before
 *  it (`ctx`), or, at the head of a surah, with the opening of what follows it. */
export let ayNorm: string[] = [];
export function quizPrompt(id: number): { say: string; ctx?: string; sura?: string } {
  if (!ayNorm.length) for (let i = 1; i <= 6236; i++) ayNorm.push(ayahAt(i).w.map((w) => normalize(w)).join(" ") + " ");
  const ay = ayahAt(id), nw = ay.w.map((w) => normalize(w));
  const others = (pre: string) => { const out: number[] = []; for (let j = 1; j <= 6236; j++) if (j !== id && itemAt(ayNorm, j - 1).startsWith(pre)) out.push(j); return out; };
  for (let k = Math.min(3, nw.length); k <= nw.length; k++) if (!others(nw.slice(0, k).join(" ") + " ").length) return { say: ay.w.slice(0, k).join(" ") + (k < nw.length ? "…" : "") };
  let same = others(itemAt(ayNorm, id - 1));
  const tail = (x: number) => { const w = ayahAt(x).w; return (w.length > 8 ? "… " : "") + w.slice(-8).join(" "); };
  const shown = (x: number) => itemAt(ayNorm, x - 1).trim().split(" ").slice(-8).join(" ");
  if (ay.a > 1) {
    // what comes before it tells it apart
    const ctx: string[] = [];
    for (let c = 1; c <= 3 && same.length && ayahOr(id - c)?.s === ay.s; c++) {
      ctx.unshift(tail(id - c));
      // (by what is shown of it: 26:139 and 26:158 end alike and differ before the words shown, and the question fitted both)
      same = same.filter((j) => j - c >= 1 && shown(j - c) === shown(id - c));
    }
    // the same words before it elsewhere too (حمٓ ۝ والكتاب المبين: الزخرف والدخان): the surah is named
    return { say: ay.w.join(" "), ctx: ctx.join(" ۝ "), ...(same.length ? { sura: surahName(ay.s) } : {}) };
  }
  // the first ayah of its surah (الٓمٓ، حمٓ): told apart by how what follows it opens, an ayah after an ayah
  const out = [ay.w.join(" ")];
  for (let m = 1; m <= 4 && same.length; m++) {
    const nx = ayahOr(id + m);
    if (!nx || nx.s !== ay.s) break;
    const nn = nx.w.map((w) => normalize(w));
    let k = Math.min(3, nn.length);
    const left = (kk: number) => same.filter((j) => j + m <= 6236 && itemAt(ayNorm, j + m - 1).startsWith(nn.slice(0, kk).join(" ") + " "));
    while (k < nn.length && left(k).length) k++;
    same = left(k);
    out.push(nx.w.slice(0, k).join(" ") + (k < nn.length ? "…" : ""));
  }
  return { say: out.join(" ۝ "), ...(same.length ? { sura: surahName(ay.s) } : {}) };
}
export function quizPart(keys: string[], page: number): ExamPart {
  const pt = partOf(keys, page, "");
  return { ...pt, ...quizPrompt(pt.from) };
}
/** quizzes left in their middle today, each under its own name (الجوار، المراجعة، التثبيت) */
export const RUN_KEY = "tasmee.quizrun";
export type Run = { max?: number; i: number; errs: string[]; parts: { keys: string[]; page: number }[]; takes?: { keys: string[]; rec: string[]; sid?: string; before?: Record<string, number> }[] };
/** what is kept of a run: where it is, its mistakes, and the takes they are recorded in (a false one is taken out of
 *  its take too, after an interruption as before it) */
const runOf = (e: Exam): Run => ({ ...(e.kind === "quiz" ? { max: e.max } : {}), i: e.i, errs: e.errs, parts: e.parts.map((x) => ({ keys: x.keys, page: x.page })), takes: (e.takes ?? []).map((t) => ({ keys: [...t.keys], rec: [...t.rec], ...(t.sid ? { sid: t.sid } : {}), ...(t.before ? { before: t.before } : {}) })) });
function goOn(e: Exam, sv: Run) {
  e.parts = sv.parts.map((x) => quizPart(x.keys, x.page)); e.i = sv.i; e.errs = Array.isArray(sv.errs) ? sv.errs : [];
  if (typeof sv.max === "number") e.max = sv.max; // («اختبرني»: its limit goes with its own count of questions)
  e.takes = Array.isArray(sv.takes) ? sv.takes.map((t) => ({ ...t, keys: new Set(t.keys), rec: new Set(t.rec) })) : [];
}
const whole = (sv: Run | null | undefined): sv is Run => !!sv && sv.i > 0 && sv.parts.every((x) => Array.isArray(x.keys) && x.keys.length > 0);
export function runs(): Record<string, Run> {
  try { const v = JSON.parse(localStorage.getItem(RUN_KEY) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
export function runSave(id: string, r: Run | null) {
  const all = runs(), day = `:${todayKey()}`;
  for (const k of Object.keys(all)) if (!k.endsWith(day) || !Array.isArray(all[k]?.parts)) delete all[k]; // (other days' are over)
  if (r) all[id] = r; else delete all[id];
  try { if (Object.keys(all).length) localStorage.setItem(RUN_KEY, JSON.stringify(all)); else localStorage.removeItem(RUN_KEY); } catch {}
}
export function partOf(keys: string[], page: number, to: string): ExamPart {
  const [[fs, fa], [ls, la, lw]] = firstLast(keys);
  return { from: ayahId(fs, fa), keys, end: { id: ayahId(ls, la), w: lw }, page, say: keys.slice(0, 3).map((k) => { const [s2, a2, w2] = unkey(k); return ayahAt(ayahId(s2, a2)).w[w2 - 1]; }).join(" "), to };
}
/** a page sent back by a failed recital is read with the mushaf first; the reader may say it was */
export async function reviewedFirst(pages: number[], clear: () => void): Promise<boolean> {
  if (!pages.length) return true;
  const yes = await ask("راجعت الموضع؟", `أخطاؤك في المرة السابقة تجاوزت الحد. راجع ${pages.length > 1 ? "الصفحات" : "صفحة"} <strong>${pages.map(arNum).join("، ")}</strong> من المصحف قبل أن تعيد.`, "راجعتها، ابدأ", { no: "سأراجعها أولاً" });
  if (yes) clear();
  return yes;
}
export async function examRun(e: Exam) {
  unlockWird(); // (a recital from memory has its own place: the mushaf is no longer kept to the wird's pages)
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  // all of it recited, and the app closed before its result was approved: that result, not the recital again
  try { const sv = e.id ? runs()[e.id] : null; if (whole(sv) && sv.i >= sv.parts.length) { goOn(e, sv); closeSheet(); mushaf.go(itemAt(e.parts, e.parts.length - 1).page, false); return void examResult(e); } } catch {}
  // a quiz left in its middle: go on with it, or drop it (a question gone badly) and start a new one
  try {
    const sv = e.quiz && e.id ? runs()[e.id] : null;
    if (sv && sv.i > 0 && sv.i < sv.parts.length) {
      const n = Array.isArray(sv.errs) ? sv.errs.length : 0;
      if (await ask("اختبار لم يكتمل", `وصلت في ${e.title} إلى السؤال ${arNum(sv.i + 1)} من ${arNum(sv.parts.length)}${n ? `، وعليك ${plural(n, "خطأ واحد", "خطآن", "أخطاء", "خطأً")}` : ""}. تكمله، أم تمسحه وتبدأ اختباراً جديداً؟`, "اختبار جديد", { no: "أكمله", danger: true })) runSave(e.id!, null);
      if (live || starting) return;
    }
  } catch {}
  if (e.quiz && e.id) {
    // a quiz left in its middle goes on from the question after the last one finished, with its mistakes so far
    try {
      const sv = runs()[e.id];
      if (whole(sv) && sv.i < sv.parts.length) {
        goOn(e, sv);
        toast(`تكمل ${e.title} من السؤال ${arNum(e.i + 1)} من ${arNum(e.parts.length)}`, "", 3600);
      }
    } catch {}
  }
  S.exam = e;
  document.body.classList.toggle("quizzing", !!e.quiz);
  closeSheet();
  examAsk();
}
export function examAsk() {
  const e = S.exam; if (!e) return;
  const pt = partNow(e);
  autoVeil();
  pt.keys.forEach((k) => { mushaf.setMark(k, null); baseMarks.delete(k); });
  mushaf.unsay(pt.keys);
  mushaf.go(pt.page, false);
  S.nextKind = e.kind;
  startLive(examPassage(pt), true, true).then(() => { if (live && S.exam === e) { blindDirty(); syncSeg(); } else if (S.exam === e) { S.exam = null; unVeil(); } });
}
/** the part's last word was reached: the take is ended, its mistakes are kept, then the next part, or the result */
export async function examStep() {
  const e = S.exam; if (!e || S.goingOn || !live) return;
  const pt = partNow(e);
  S.goingOn = true; // (a quiet stop: no summary, the mushaf stays hidden)
  if (settings.vibrate) navigator.vibrate?.([40, 60, 40]);
  await stopLive();
  if (S.exam !== e) return;
  // counted once the engine has settled its last words: what it confirms at the end is in the take's record
  const inPart = new Set(pt.keys);
  // a word of the question left out, a single one too, is a mistake (the owner: shown in its place, not hidden):
  // what lies between the first word read and the last that was neither read nor marked
  const idx = pt.keys.map((k, i) => (mushaf.said.has(k) ? i : -1)).filter((i) => i >= 0);
  if (idx.length && settings.showMistakes) for (let i = idx[0]!; i < idx[idx.length - 1]!; i++) {
    const k = itemAt(pt.keys, i);
    if (!mushaf.said.has(k) && !mushaf.marks.has(k) && !dismissed.has(k) && !baseMarks.has(k)) addTakeMistake(k, "skipped_passage");
  }
  const rec = (S.pending?.mistakes ?? []).map((m) => wkey(m.s, m.a, m.w)).filter((k) => inPart.has(k));
  const errs = [...new Set([...rec, ...takeKeys((k) => inPart.has(k))])];
  e.errs = [...new Set([...e.errs, ...errs])];
  (e.takes ??= []).push({ keys: new Set(errs), rec: new Set(rec), sid: S.pending?.sid, before: S.pending?.before });
  e.i++;
  if (e.id) runSave(e.id, runOf(e)); // (its last part too: the phone may close the app before the result is approved)
  if (e.i >= e.parts.length) return examResult(e);
  const same = partNow(e).from === pt.from; // (a quiz of one short stretch asks the same place again)
  const take = e.takes[e.takes.length - 1]!;
  examReview(e, pt, take, same).then((yes) => {
    if (S.exam !== e) return;
    if (e.quiz && e.id) runSave(e.id, runOf(e));
    if (!yes) { S.exam = null; unVeil(); toast(e.id ? `أُوقف الاختبار. ما أنهيته محفوظ، وتكمل من السؤال ${arNum(e.i + 1)} متى رجعت` : "أُوقف الاختبار، ولم يُحسب", "", 4200); return; }
    const go = () => (stopping ? setTimeout(go, 300) : S.exam === e ? examAsk() : undefined);
    go();
  });
}
/** a mistake put into the take just ended: on the page, in its record and on the colours */
export function addTakeMistake(k: string, cls: string) {
  const m = mistakeOf(k, cls);
  mushaf.setMark(k, cls);
  const p = S.pending;
  if (!p) return;
  p.mistakes = [...p.mistakes.filter((x) => wkey(x.s, x.a, x.w) !== k), m];
  if (p.saved) { const r = addManualMistake(m, p.sid ?? null); p.sid ??= r.sid; (p.before ??= {})[k] = r.old + 1; }
}
/** «أضف خطأ»: the question's words are shown, and a tap on one marks it. Resolves with the word (or null: cancelled) */
export function pickWord(keys: string[]): Promise<string | null> {
  return new Promise((resolve) => {
    // in the view the question was recited in (the hidden page, or the running text with no mushaf): nothing else
    // opens meanwhile, and the way out is back to the window of mistakes (its own «إلغاء», or the phone's back)
    const inPart = new Set(keys);
    const bar = document.createElement("div");
    bar.id = "pick-bar";
    bar.innerHTML = `<span>اضغط على الكلمة التي أخطأت فيها</span><button class="btn" type="button">إلغاء</button>`;
    document.body.appendChild(bar);
    document.body.classList.add("picking");
    mushaf.setPart(keys); // (the question's words stand out; the rest of the page is faint)
    const end = (k: string | null) => { S.pickWord = null; S.pickCancel = null; mushaf.setPart(null); bar.remove(); document.body.classList.remove("picking"); resolve(k); };
    bar.querySelector("button")!.onclick = () => end(null);
    S.pickCancel = () => end(null);
    S.pickWord = (k) => { if (!inPart.has(k)) return void toast("اختر كلمة من آيات هذا السؤال", "", 1800); end(k); };
  });
}
/** after each question: its mistakes, each removable (a false one), and those the app missed added by a tap on the word */
function examReview(e: Exam, pt: ExamPart, take: NonNullable<Exam["takes"]>[number], same: boolean): Promise<boolean> {
  S.askClose?.(false);
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.id = "ask";
    const word = (k: string) => { const [s2, a2, w2] = unkey(k); return { t: ayahAt(ayahId(s2, a2)).w[w2 - 1] ?? "", at: `${surahName(s2)} ${arNum(a2)}` }; };
    const draw = () => {
      const mine = pt.keys.filter((k) => take.keys.has(k));
      ov.innerHTML = `<div class="ask-card exres" role="alertdialog" aria-modal="true"><b>حسبك ✓ انتهيت من السؤال ${arNum(e.i)} من ${arNum(e.parts.length)}</b>
        ${mine.length ? `<p>أخطاؤك في هذا السؤال:</p><ul class="ex-errs">${mine.map((k) => { const w = word(k); return `<li><span class="qtxt">${esc(w.t)}</span><small>${w.at}</small><button class="dl-btn" data-x="${k}" aria-label="ليس خطأً">${ICON.x}</button></li>`; }).join("")}</ul>` : `<p>لم يسجّل التطبيق أخطاء في هذا السؤال.</p>`}
        <button class="btn wide ex-add" data-add>${ICON.plus} أضف خطأ</button>
        <p class="note">✕ يحذف ما ليس خطأً، و«أضف خطأ» ثم اضغط الكلمة في الصفحة.</p>
        <p>أخطاؤك إلى الآن: <strong>${arNum(e.errs.length)}</strong>، والحد ${arNum(e.max)}. ${same ? "السؤال التالي من الموضع نفسه" : "السؤال التالي من موضع آخر"}، ومكان بدايته يظهر أعلى الشاشة.</p>
        <div class="btns"><button class="btn" data-a="no">أوقف الاختبار</button><button class="btn primary" data-a="yes">السؤال التالي</button></div></div>`;
    };
    const done = (v: boolean) => { if (S.askClose !== done) return; S.askClose = null; ov.remove(); resolve(v); };
    S.askClose = done;
    ov.addEventListener("click", async (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>("[data-a],[data-x],[data-add]");
      if (!b) return;
      if (b.dataset.a) return done(b.dataset.a === "yes");
      if (b.dataset.x) {
        const k = b.dataset.x;
        dismissMistake(k);
        take.keys.delete(k); take.rec.delete(k);
        e.errs = e.errs.filter((x) => x !== k);
        return draw();
      }
      // «أضف خطأ»: the window steps aside while the word is picked
      ov.hidden = true;
      const k = await pickWord(pt.keys);
      ov.hidden = false;
      if (k && !take.keys.has(k)) {
        addTakeMistake(k, "manual");
        take.keys.add(k); take.rec.add(k);
        e.errs = [...new Set([...e.errs, k])];
        take.sid = S.pending?.sid; take.before = S.pending?.before;
      }
      draw();
    });
    draw();
    document.body.appendChild(ov);
  });
}
/** The end: the mistakes, each removable (a false one), others the app missed added, and the verdict following them. */
export function examResult(e: Exam) {
  S.examDay = e.day ?? "";
  S.exam = null; unVeil();
  const errs = new Set(e.errs);
  let more = 0;
  S.askClose?.(false);
  const ov = document.createElement("div");
  ov.id = "ask";
  const word = (k: string) => { const [s2, a2, w2] = unkey(k); return { t: ayahAt(ayahId(s2, a2)).w[w2 - 1] ?? "", at: `${surahName(s2)} ${arNum(a2)}` }; };
  const draw = () => {
    const n = errs.size + more, pass = n <= e.max;
    ov.innerHTML = `<div class="ask-card exres" role="alertdialog" aria-modal="true"><b>${e.quiz ? "حسبك · " : ""}انتهى ${e.title}</b>
      <p class="ex-v ${pass ? "ok" : "bad"}">${pass ? "اجتزت ✓" : "لم تجتز"}</p>
      <p>الأخطاء <strong>${arNum(n)}</strong> · الحد ${arNum(e.max)}</p>
      ${errs.size ? `<ul class="ex-errs">${[...errs].map((k) => { const w = word(k); return `<li><span class="qtxt">${esc(w.t)}</span><small>${w.at}</small><button class="dl-btn" data-x="${k}" aria-label="ليس خطأً">${ICON.x}</button></li>`; }).join("")}</ul>` : `<p class="note">لم يسجّل التطبيق أخطاء.</p>`}
      <button class="btn wide ex-add" data-add>${ICON.plus} أضف خطأ</button>
      <div class="set"><span>أخطاء لم ينتبه لها التطبيق</span><div class="stepper"><button data-m="-1" aria-label="أنقص">−</button><output>${arNum(more)}</output><button data-m="1" aria-label="زد">+</button></div></div>
      <p class="note">قبل الاعتماد: احذف ما ليس خطأً بـ✕ وزد ما فات، والنتيجة تتبع العدد.</p>
      <div class="btns"><button class="btn primary" data-ok>اعتمد النتيجة</button></div></div>`;
  };
  // «ليس خطأً»: out of the take that recorded it too, so the history, the colours and the weak words follow the result
  const notMistake = (k: string) => {
    const [s2, a2, w2] = unkey(k);
    if (S.pending?.mistakes.some((m) => wkey(m.s, m.a, m.w) === k)) return dismissMistake(k); // (the last part's take)
    const t = e.takes?.find((x) => x.rec.has(k));
    if (t?.sid) forgetTakeMistake(t.sid, s2, a2, w2, t.before?.[k] ?? 0);
    mushaf.setMark(k, null); extra.delete(k);
    mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
  };
  const fin = () => {
    if (S.askClose !== fin) return;
    S.askClose = null; ov.remove();
    if (e.id) runSave(e.id, null);
    const pass = errs.size + more <= e.max;
    logW(`${e.title}: ${pass ? "اجتزت" : "لم تجتز"} · الأخطاء ${arNum(errs.size + more)} والحد ${arNum(e.max)}`, { ok: pass });
    const pages = [...new Set([...errs].map((k) => { const [s2, a2] = unkey(k); return pageOf(ayahId(s2, a2)); }))];
    try { e.done(pass, pass ? [] : pages.length ? pages : [...new Set(e.parts.map((x) => x.page))]); } finally { S.examDay = ""; newDay(); }
  };
  S.askClose = fin;
  ov.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>("[data-x],[data-m],[data-ok],[data-add]");
    if (!b) return;
    if (b.dataset.add !== undefined) {
      // a word of the last question the app missed: picked on its page
      const pt = itemAt(e.parts, e.parts.length - 1), t = e.takes?.[e.takes.length - 1];
      ov.hidden = true;
      void pickWord(pt.keys).then((k) => {
        ov.hidden = false;
        if (k && !errs.has(k)) { addTakeMistake(k, "manual"); errs.add(k); if (t) { t.keys.add(k); t.rec.add(k); t.sid = S.pending?.sid; t.before = S.pending?.before; } }
        draw();
      });
      return;
    }
    if (b.dataset.ok !== undefined) return fin();
    if (b.dataset.x) { errs.delete(b.dataset.x); notMistake(b.dataset.x); }
    if (b.dataset.m) more = Math.max(0, Math.min(50, more + Number(b.dataset.m)));
    draw();
  });
  draw();
  document.body.appendChild(ov);
}
/** التسميع of a page of the memorization wird: today's new page (after its repetitions), or one of الجوار or المراجعة */
export async function tasmeePage(p: number) {
  const plan = ensureDay(loadPlan());
  if (!plan.day || !needTest(plan, p)) return hifzSheet();
  if (!(await reviewedFirst(mustRead(plan).filter((x) => x === p), () => setMustRead(ensureDay(loadPlan()), [p], false)))) return;
  const isNew = plan.day.newPages.includes(p), role = isNew ? "new" : (roleOf(plan, p) as "near" | "far");
  const seg = isNew ? wirdSegment(p) : null;
  examRun({ title: `تسميع ${seg ? `${halfName(seg.half)} من ` : ""}صفحة ${arNum(p)}`, kind: "hifz", id: `page:${p}:${plan.day.key}`, day: plan.day.key, max: testMax(plan, role), i: 0, errs: [],
    parts: [partOf(seg ? seg.keys : mushaf.pageWordKeys(p), p, seg ? "إلى آخر النصف" : "إلى آخر الصفحة")],
    done: (pass) => {
      const pl = ensureDay(loadPlan());
      if (pass) { const rel = markTested(pl, p); toast(`اجتزت تسميع صفحة ${arNum(p)} ✓${rel ? "<br>فُتح جديد اليوم" : ""}`, "", 3400); }
      else { setMustRead(pl, [p], true); toast(`لم تجتز تسميع صفحة ${arNum(p)}. راجعها من المصحف ثم أعد التسميع. ما أنجزته من القراءة باقٍ`, "", 5200); }
      S.examDay = ""; // (counted for the day it was begun on; what is shown now is today's)
      syncReminder(); hifzSheet();
      // (the next page of the same part, when its turn has come: one tap instead of going back to look for it)
      const nx = pass && pl.day?.key === todayKey() ? (isNew ? pl.day.newPages : tasmeeOf(pl, role as "near" | "far").left).find((x) => x !== p && needTest(pl, x)) : undefined;
      if (nx !== undefined) ask(`اجتزت تسميع صفحة ${arNum(p)} ✓`, `التالية: تسميع صفحة <strong>${arNum(nx)}</strong> (${pageLabel(nx)}). تبدأ الآن؟`, "ابدأ", { no: "لاحقاً" }).then((yes) => { if (yes) tasmeePage(nx); });
    } });
}
/** `n` questions from these pages, each from a different page while there are any: whole ayahs from a picked place,
 * `len` quarters of a page (running on into the next page when longer than what is left) */
export function quizParts(pages: number[], n: number, len: number, lim?: [number, number]): ExamPart[] {
  const used: number[] = [], parts: ExamPart[] = [], mine = new Set(pages);
  const wordsOf = (a: number, b: number) => { let c = 0; for (let x = a; x <= b; x++) c += ayahAt(x).w.length; return c; };
  for (let i = 0; i < n; i++) {
    const fresh = pages.filter((x) => !used.includes(x));
    const { id } = quizPick(fresh.length ? fresh : pages, lim);
    const pg = pageOf(id), [first, pgEnd] = pageRange(pg);
    const want = Math.max(6, Math.round((wordsOf(first, pgEnd) * len) / 4));
    // A question stays inside the quiz's own pages: it runs on into the next page only when that page is one of
    // them, and when too little is left after the picked ayah it starts earlier instead (back to the start of the
    // stretch of these pages at most).
    let lastPg = pg; while (lastPg < TOTAL_PAGES && mine.has(lastPg + 1) && lastPg - pg < Math.ceil(len / 4)) lastPg++;
    const last = lim ? Math.min(lim[1], pageRange(lastPg)[1]) : pageRange(lastPg)[1]; // («اختبرني» from an ayah to an ayah: inside them)
    let firstPg = pg; while (firstPg > 1 && mine.has(firstPg - 1) && pg - firstPg < Math.ceil(len / 4)) firstPg--;
    const floor = lim ? Math.max(lim[0], pageRange(firstPg)[0]) : pageRange(firstPg)[0];
    let start = id; while (start > floor && wordsOf(start, last) < want) start--;
    const keys: string[] = [];
    let at = start;
    for (; at <= last && keys.length < want; at++) { const a = ayahAt(at); a.w.forEach((_, j) => keys.push(wkey(a.s, a.a, j + 1))); }
    used.push(pg); if (pageOf(start) !== pg) used.push(pageOf(start));
    parts.push(quizPart(keys, pageOf(start)));
  }
  return parts;
}
/** القيود: the quiz that follows الجوار or المراجعة. Questions from today's pages of it, each from a different page
 * while there are any, each recited from memory for its length. */
export async function revQuiz(role: "near" | "far", again = false) {
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  const plan = ensureDay(loadPlan());
  if (!plan.day || !plan.test) return;
  const name = role === "near" ? "الجوار" : "المراجعة";
  if (!readDone(plan, role)) return void toast(`أتمّ قراءة ${name} أولاً، ثم يأتي اختبارها`, "", 3200);
  const pages = role === "near" ? nearPages(plan) : plan.day.farPages;
  if (!pages.length) return;
  const sz = quizSize(plan, role);
  // (once passed it can be taken again to try oneself: new questions, and whatever comes of it the day's pass stands)
  if (again) return void examRun({ title: `اختبار ${name} · تجربة`, quiz: true, kind: "quiz", max: testMax(plan, role, true), i: 0, errs: [], parts: quizParts(pages, sz.n, sz.len),
    done: (pass, bad) => { toast(pass ? `<b>اجتزت التجربة ✓</b>` : `لم تجتز التجربة: ${bad.length > 1 ? "الصفحات" : "صفحة"} ${bad.map(arNum).join("، ")}<br><small>اختبارك الأول محفوظ كما هو</small>`, "", 5000); hifzSheet(); } });
  const owed = mustRead(plan).filter((x) => pages.includes(x));
  if (!(await reviewedFirst(owed, () => setMustRead(ensureDay(loadPlan()), owed, false)))) return;
  const parts = quizParts(pages, sz.n, sz.len);
  examRun({ title: `اختبار ${name}`, quiz: true, id: `hifz:${role}:${plan.day.key}`, day: plan.day.key, kind: "hifz", max: testMax(plan, role, true), i: 0, errs: [], parts,
    done: (pass, bad) => {
      const pl = ensureDay(loadPlan());
      if (pass) { const rel = quizPassed(pl, role); toast(`<b>اجتزت اختبار ${name} ✓</b>${rel ? "<br>فُتح جديد اليوم" : ""}`, "", 4200); }
      else { setMustRead(pl, bad, true); toast(`لم تجتز اختبار ${name}. راجع من المصحف: ${bad.length > 1 ? "الصفحات" : "صفحة"} ${bad.map(arNum).join("، ")}، ثم أعد الاختبار. مراجعتك باقية`, "", 6000); }
      S.examDay = "";
      syncReminder(); hifzSheet();
    } });
}
/** what is recited from memory next in today's wird, once its reading is done */
export function nextExam(plan: ReturnType<typeof loadPlan>): (() => void) | null {
  const d = plan.day!;
  const nw = d.newPages.find((p) => needTest(plan, p));
  if (nw) return () => tasmeePage(nw);
  for (const r of ["near", "far"] as const) {
    const t = tasmeeOf(plan, r).left.find((p) => needTest(plan, p));
    if (t) return () => tasmeePage(t);
    if (hasQuiz(plan, r) && !quizOk(plan, r) && readDone(plan, r)) return () => revQuiz(r);
  }
  return null;
}
/** what «اختبرني» was last asked from, while the app stays open (it opens on the whole of what is memorized again the
 *  next time the app is opened) */
let quizSel: { by: string; a: number; b: number } | null = null;
/**
 * (7.52, the owner: «الاختبار ما فيها ميزة الاختبار المتقدمة… عدد الأسئلة وطول الأسئلة، خلي فيه ميزة متقدمة أن أنت
 * تحددها») «اختبرني», under «متقدمة»: how many questions and how long each. As it comes (`n` 0): one question, open,
 * recited until the microphone is stopped, as it always was. With a count: questions as the wird's quizzes are, each
 * of its length, with the result and its mistakes at the end (the limit: half a mistake's worth for each quarter
 * page, as the wird's own when none is set).
 */
const QADV = "tasmee.quizAdv";
const quizAdv = (): { n: number; len: number } => {
  try { const v = JSON.parse(localStorage.getItem(QADV) ?? "{}") as { n?: unknown; len?: unknown }; const k = (x: unknown, lo: number, hi: number, d: number) => (typeof x === "number" && Number.isInteger(x) && x >= lo && x <= hi ? x : d); return { n: k(v.n, 0, 20, 0), len: k(v.len, 1, 12, 2) }; }
  catch { return { n: 0, len: 2 }; }
};
/**
 * «اختبرني»: from the whole of what is memorized unless a range is chosen (7.29, the owner): pages, surahs, juz, or
 * from an ayah to an ayah, picked as in the listening options, each starting where the reader is.
 */
export function quizMe() {
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  const plan = loadPlan();
  let mem = plan.memorized;
  if (!mem.length) mem = [...new Set(state.covered.map(pageOf))];
  const page = mushaf.page, [pa, pb] = pageRange(page);
  const keep = quizSel && (quizSel.by !== "mem" || mem.length) ? quizSel : null;
  const pick = rangePicker({ id: "qz", page, at: pa, tabs: [["mem", "المحفوظ"], ["range", "مقطع"], ["page", "الصفحة"], ["surah", "السورة"], ["juz", "الجزء"]], // (after «المحفوظ», in the order of the listening options)
    by: keep?.by ?? (mem.length ? "mem" : "page"), a: keep && keep.by !== "mem" ? keep.a : pa, b: keep && keep.by !== "mem" ? keep.b : pb,
    own: () => (mem.length ? `من محفوظك كله · ${pagesN(mem.length)}` : "لا محفوظ عندك بعد. اختر صفحة أو سورة أو جزءاً أو مقطعاً") });
  const adv = quizAdv();
  const body = openSheet("اختبرني", `
    ${pick.html}
    <p class="note">يسألك من موضع فيما اخترت، فتكمل منه غيباً.</p>
    <details class="more" id="qz-adv"${adv.n ? " open" : ""}><summary>متقدمة</summary>
    <div class="set"><span>عدد الأسئلة</span><div class="stepper"><button data-qa="n:-1" aria-label="أنقص عدد الأسئلة">−</button><output id="qz-n"></output><button data-qa="n:1" aria-label="زد عدد الأسئلة">+</button></div></div>
    <div class="set" id="qz-len-row"><span>مقدار كل سؤال</span><div class="stepper"><button data-qa="len:-1" aria-label="أنقص مقدار السؤال">−</button><output id="qz-len"></output><button data-qa="len:1" aria-label="زد مقدار السؤال">+</button></div></div>
    </details>
    <div class="btns"><button class="btn primary wide" id="qz-go">${ICON.target} اختبرني</button></div>`, { back: hifzHub });
  pick.wire(body);
  const drawAdv = () => { $("qz-n").textContent = adv.n ? arNum(adv.n) : "سؤال مفتوح"; $("qz-len").textContent = qlenName(adv.len); $("qz-len-row").querySelector(".stepper")?.classList.toggle("off", !adv.n); };
  body.querySelectorAll<HTMLElement>("[data-qa]").forEach((x) => (x.onclick = () => {
    const [k, d] = (x.dataset.qa ?? "").split(":");
    if (k === "n") adv.n = Math.min(20, Math.max(0, adv.n + Number(d))); else if (adv.n) adv.len = Math.min(12, Math.max(1, adv.len + Number(d)));
    try { localStorage.setItem(QADV, JSON.stringify(adv)); } catch { /* not kept */ }
    drawAdv();
  }));
  drawAdv();
  // (a count chosen: questions of a length each, and their result at the end)
  const run = (pages: number[], lim?: [number, number]) => {
    closeSheet();
    // (7.55: it said that what was done is kept, and it was not: it is, for the day, as the wird's quizzes are)
    void examRun({ title: "الاختبار", quiz: true, id: `quiz:me:${todayKey()}`, kind: "quiz", max: Math.max(1, Math.ceil((adv.n * adv.len) / 2)), i: 0, errs: [], parts: quizParts(pages, adv.n, adv.len, lim),
      done: (pass, bad) => toast(pass ? "<b>اجتزت الاختبار ✓</b>" : `لم تجتز الاختبار${bad.length ? `: ${bad.length > 1 ? "الصفحات" : "صفحة"} ${bad.map(arNum).join("، ")}` : ""}`, "", 5000) });
  };
  $("qz-go").onclick = () => {
    const by = pick.by(), [a, b] = pick.span();
    if (by === "mem") { if (!mem.length) return void toast("لا محفوظ عندك بعد. اختر صفحة أو سورة أو جزءاً أو مقطعاً"); quizSel = { by, a, b }; return adv.n ? run(mem) : quizAsk(mem); }
    quizSel = { by, a, b };
    const pages = Array.from({ length: pageOf(b) - pageOf(a) + 1 }, (_, i) => pageOf(a) + i);
    if (adv.n) return run(pages, [a, b]);
    quizAsk(Array.from({ length: pageOf(b) - pageOf(a) + 1 }, (_, i) => pageOf(a) + i), [a, b]);
  };
}
/** a question of «اختبرني»: an ayah of these pages (inside `lim`, when a range was chosen), recited from memory from there on */
function quizAsk(pages: number[], lim?: [number, number]) {
  // (a take begun while the sheet was open: the question would have been laid over it)
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  const { id, why } = quizPick(pages, lim);
  unlockWird();
  const pg = pageOf(id);
  const ay = ayahAt(id);
  const q = quizPrompt(id);
  const shown = ay.w.slice(0, Math.min(3, ay.w.length)).map((_, i) => wkey(ay.s, ay.a, i + 1));
  closeSheet();
  // as in the wird's quizzes: no mushaf at all, and the surah is not named
  S.meQuiz = true;
  autoVeil();
  mushaf.go(pg, false);
  S.meCue = `<b>اختبرني</b><span>${q.ctx ? `بعد قوله: «<span class="qtxt">${esc(q.ctx)}</span>»<br>` : ""}ابدأ من: «<span class="qtxt">${esc(q.say)}</span>»${q.sura ? ` من سورة ${q.sura}` : ""} وأكمل</span><small>غيباً · أوقف المايك متى شئت</small>`;
  if (why) toast(why, "", 3200);
  S.nextKind = "quiz";
  startLive(passageFrom(id), true).then(() => { if (live) { mushaf.markHint(shown); blindDirty(); } else { S.meQuiz = false; unVeil(); } });
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  // (for the tests)
  (window as unknown as Record<string, unknown>).quizNow = () => S.exam && { keys: S.exam.parts[S.exam.i]?.keys, i: S.exam.i };
  (window as unknown as Record<string, unknown>).markOwn = (k: string) => markOwnMistake(k);
  (window as unknown as Record<string, unknown>).quizPromptOf = (su: number, a: number) => quizPrompt(ayahId(su, a));
  (window as unknown as Record<string, unknown>).pageKeys = (pg: number) => mushaf.pageWordKeys(pg);
}
