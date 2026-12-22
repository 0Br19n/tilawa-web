// قفل المصحف على صفحات الورد (7.29، the owner): a take started from a wird keeps the mushaf to that wird's pages. Paging
// goes only between them, a reading outside them is not followed, and a line above the page names the wird and its
// pages, with ✕ to leave it. Search, the index, the bookmarks, the settings and the dock work as ever: a place outside
// the wird opens in the ayah's sheet and the mushaf stays where it is. The lock lasts until ✕, until the wird's reading
// is done for the day, or until something else is started (a quiz, another wird). It is not kept when the app closes.
import { $, S, toast, ICON, esc } from "./common";
import { mushaf } from "./app";
import { ensureDay, loadPlan, nearPages, mustRead, target, revNext, roleOf } from "../hifz";
import { ensureThabit, loadThabit, thabitName, thabitNow, useThabit } from "../thabit";
import { khatmDay, khatmToday, loadKhatm, khatmName, khatmNow, useKhatm } from "../khatm";
import { arNum, ayahAt, ayahId, pageOf, pageRange, surahName } from "../data";
import { memRanges, plural } from "./shared";
import { live, starting, stopping, stopLive, commitPending, startLive, pagePassage, passageFrom, dismissMistake } from "./live";
import { pickWord, addTakeMistake } from "./exam";
import { readWird } from "./wird";
import { unkey, wkey } from "../mushaf";

export type WirdKind = "hifz" | "thabit" | "khatm";
const nameOf = (kind: WirdKind, id?: string) => (kind === "hifz" ? "ورد الحفظ" : kind === "thabit" ? thabitName(loadThabit(id)) : khatmName(loadKhatm(id)));
/** which ورد تثبيت or ورد ختمة a lock made now is on: the one being worked on */
const idNow = (kind: WirdKind) => (kind === "thabit" ? thabitNow() : kind === "khatm" ? khatmNow() : undefined);

/** today's pages of this wird (those its reading goes through) */
export type Part = "new" | "near" | "far" | "must";
const PART: Record<Part, string> = { new: "الجديد", near: "الجوار", far: "المراجعة", must: "إعادة القراءة" };
/** which part of the memorization wird this page is read in */
export function partOf(pg: number): Part {
  const pl = ensureDay(loadPlan());
  return roleOf(pl, pg) ?? (pl.day?.heldPages?.includes(pg) ? "new" : "must");
}
export function wirdPages(kind: WirdKind, part?: Part, id?: string): number[] {
  if (kind === "hifz") {
    // (7.30, the owner: each part of ورد الحفظ alone: الجديد's pages while الجديد is read, and so on)
    const pl = ensureDay(loadPlan()), d = pl.day;
    if (!d || !pl.enabled) return [];
    if (part === "new") return [...d.newPages, ...(d.heldPages ?? [])];
    if (part === "near") return [...nearPages(pl)];
    if (part === "far") return [...d.farPages];
    if (part === "must") return [...mustRead(pl)];
    return [...d.newPages, ...(d.heldPages ?? []), ...nearPages(pl), ...d.farPages, ...mustRead(pl)];
  }
  if (kind === "thabit") { const t = ensureThabit(loadThabit(id), loadPlan().memorized); return t.enabled && t.day ? [...t.day.pages] : []; }
  const k = khatmToday(loadKhatm(id));
  if (!k.enabled) return [];
  const d = khatmDay(k), out: number[] = [];
  for (let p = d.from; p <= d.to; p++) out.push(p);
  return out;
}
/** (7.32, the owner) today's pages of the wird whose reading is already done: they are not shown when the wird is entered */
function readPages(kind: WirdKind, id?: string): number[] {
  if (kind === "hifz") {
    const pl = ensureDay(loadPlan()), d = pl.day;
    if (!d || !pl.enabled) return [];
    const t = target(pl), must = mustRead(pl);
    return [...d.newPages.filter((p) => (d.reps[p] ?? 0) >= t), ...d.nearDone, ...d.farDone].filter((p) => !must.includes(p));
  }
  if (kind === "thabit") { const t = ensureThabit(loadThabit(id), loadPlan().memorized); return t.day ? t.day.pages.filter((p) => (t.day!.reps[p] ?? 0) >= t.reps) : []; }
  const k = khatmToday(loadKhatm(id)), d = khatmDay(k), out: number[] = [];
  if (k.enabled && k.pos >= d.from) for (let p = d.from; p < k.pos && p <= d.to; p++) out.push(p);
  return out;
}
/** the pages the lock shows: the wird's, less those hidden; all of them if nothing would be left */
const shown = (all: number[], hide: number[]) => { const left = all.filter((p) => !hide.includes(p)); return left.length ? left : all; };
/** is anything of this wird's reading still to do today? (what is recited from memory after it is not part of the lock) */
export function wirdReadingLeft(kind: WirdKind, id?: string): boolean {
  if (kind === "hifz") {
    const pl = ensureDay(loadPlan()), d = pl.day;
    if (!d || !pl.enabled) return false;
    const t = target(pl);
    return d.newPages.some((p) => (d.reps[p] ?? 0) < t) || revNext(pl, "near") !== undefined || revNext(pl, "far") !== undefined || mustRead(pl).length > 0;
  }
  if (kind === "thabit") { const t = ensureThabit(loadThabit(id), loadPlan().memorized); return !!t.day?.pages.some((p) => (t.day!.reps[p] ?? 0) < t.reps); }
  const k = khatmToday(loadKhatm(id));
  return k.enabled && !khatmDay(k).met;
}
const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
function drawBar() {
  const w = S.wird, bar = $("wird-bar");
  document.body.classList.toggle("wird", !!w);
  bar.hidden = !w;
  if (w) $("wird-name").innerHTML = `<b>${nameOf(w.kind, w.id)}</b>${w.part ? ` · ${PART[w.part]}` : ""} · ${esc(memRanges(w.pages).replace(/^الصفح(?:ة|ات) /, "ص "))}`;
}
/** the mushaf is kept to this wird's pages from now (called when a take of the wird starts) */
export function lockWird(kind: WirdKind, part?: Part, keep?: number) {
  const id = idNow(kind);
  // (the pages read before this entry are left out; the page the take starts on is always among those shown)
  const done = readPages(kind, id).filter((p) => p !== keep);
  const pages = shown([...new Set(wirdPages(kind, part, id))].sort((a, b) => a - b), done);
  if (!pages.length) return void unlockWird();
  const was = S.wird, had = document.body.classList.contains("wird");
  if (was && was.kind === kind && was.part === part && was.id === id && same(was.pages, pages)) return;
  S.wird = { kind, pages, part, id, done };
  drawBar();
  mushaf.setOnly(pages);
  if (!had) mushaf.refit(); // (the line above the page took a little of its room)
}
/** today's pages of the wird may have changed (a page sent back to be read, the plan edited): the lock follows */
export function syncLock() {
  const w = S.wird;
  if (!w) return;
  const pages = shown([...new Set(wirdPages(w.kind, w.part, w.id))].sort((a, b) => a - b), w.done ?? []);
  if (!pages.length) return void unlockWird();
  if (same(w.pages, pages)) return;
  S.wird = { kind: w.kind, pages, part: w.part, id: w.id, done: w.done };
  drawBar();
  mushaf.setOnly(pages);
}
export function unlockWird() {
  if (!S.wird && !document.body.classList.contains("wird")) return;
  S.wird = null;
  drawBar();
  mushaf.setOnly(null);
  mushaf.refit();
}
/** a wird was stopped or removed: a lock on that kind ends */
export function unlockIf(kind: WirdKind) { if (S.wird?.kind === kind) unlockWird(); }
/** is this page outside the wird the mushaf is locked to? */
export const lockedOut = (pg: number) => !!S.wird && !S.wird.pages.includes(pg);
/** the wird's reading ended (its last page read): the lock ends with it, unless more of the reading is left */
export function lockDone(kind: WirdKind) {
  // (a part of ورد الحفظ read to its end: the mushaf is free, to go to another part or out)
  if (S.wird?.kind === kind && (kind === "hifz" || !wirdReadingLeft(kind, S.wird.id))) unlockWird();
}
/** The microphone pressed while the mushaf is locked to a wird: the take is the wird's, from the page in view.
 *  Returns false when there is no lock (the press is an ordinary one). */
export function lockedMic(): boolean {
  const w = S.wird;
  if (!w) return false;
  syncLock();
  if (!S.wird) return false;
  const pg = mushaf.page;
  if (w.kind === "hifz") readWird(ensureDay(loadPlan()), pg);
  else if (w.kind === "thabit") { useThabit(w.id ?? ""); S.nextKind = "thabit"; void startLive(pagePassage(pg), true); } // (the take is that wird's, whichever sheet was opened since)
  else { useKhatm(w.id ?? ""); void startLive(passageFrom(pageRange(pg)[0])); }
  return true;
}
/**
 * ✕ on the wird's line. A take in hand (being recited, or just ended and not yet looked at) is stopped and its mistakes
 * are shown first, as after a quiz's question: each can be removed (not a mistake), and one the app missed added by a
 * tap on its word. What was read is kept as a take, and the rest of the wird is gone on with from «أكمل». With no take
 * in hand there is nothing to look at: the lock just ends.
 */
export async function exitWird() {
  const w = S.wird;
  if (!w) return;
  if (starting) return void toast("لحظة، يبدأ الاستماع…", "", 1500);
  if (live) await stopLive(true); // (this window is its summary)
  while (stopping) await new Promise((r) => setTimeout(r, 150));
  const p = S.pending;
  // (a take with الأخطاء off has no mistakes to look at)
  const fresh = !!p && !p.saved && !p.plain && p.recited.length > 0;
  if (!fresh) { commitPending(); unlockWird(); toast("خرجت من الورد<br><small>ما قرأته محفوظ، وتكمل الباقي بـ«أكمل» من الأوراد</small>", "", 3200); return; }
  if (!$("sheet").hidden) $("sheet-x").click(); // (the take's own summary, if it was open: this window takes its place)
  const leave = await takeReview(nameOf(w.kind, w.id));
  commitPending();
  if (leave) { unlockWird(); toast("خرجت من الورد<br><small>ما قرأته حُفظ تلاوة، وتكمل الباقي بـ«أكمل» من الأوراد</small>", "", 3200); }
}
/** the window of the take's mistakes before leaving the wird. Resolves true: leave; false: stay in the wird. */
function takeReview(name: string): Promise<boolean> {
  S.askClose?.(false);
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.id = "ask";
    const word = (k: string) => { const [s2, a2, w2] = unkey(k); return { t: ayahAt(ayahId(s2, a2)).w[w2 - 1] ?? "", at: `${surahName(s2)} ${arNum(a2)}` }; };
    // (a word to add is picked from the pages read in this take)
    const pages = [...new Set((S.pending?.recited ?? []).map(pageOf))];
    const keys = pages.flatMap((pg) => mushaf.pageWordKeys(pg));
    const draw = () => {
      const ms = (S.pending?.mistakes ?? []).map((m) => wkey(m.s, m.a, m.w));
      const n = S.pending?.recited.length ?? 0;
      ov.innerHTML = `<div class="ask-card exres" role="alertdialog" aria-modal="true"><b>خروج من ${name}</b>
        <p>قرأت ${plural(n, "آية واحدة", "آيتين", "آيات", "آية")}، وتُحفظ تلاوةً. الباقي من الورد تكمله بـ«أكمل» من الأوراد.</p>
        ${ms.length ? `<p>أخطاؤك في هذه التلاوة:</p><ul class="ex-errs">${ms.map((k) => { const x = word(k); return `<li><span class="qtxt">${esc(x.t)}</span><small>${x.at}</small><button class="dl-btn" data-x="${k}" aria-label="ليس خطأً">${ICON.x}</button></li>`; }).join("")}</ul>` : `<p>لم يسجّل التطبيق أخطاء في هذه التلاوة.</p>`}
        <button class="btn wide ex-add" data-add>${ICON.plus} أضف خطأ</button>
        <p class="note">✕ يحذف ما ليس خطأً، و«أضف خطأ» ثم اضغط الكلمة في الصفحة.</p>
        <div class="btns"><button class="btn" data-a="no">ابقَ في الورد</button><button class="btn primary" data-a="yes">اخرج من الورد</button></div></div>`;
    };
    const done = (v: boolean) => { if (S.askClose !== done) return; S.askClose = null; ov.remove(); resolve(v); };
    S.askClose = done;
    ov.addEventListener("click", async (ev) => {
      const b = (ev.target as HTMLElement).closest<HTMLElement>("[data-a],[data-x],[data-add]");
      if (!b) return;
      if (b.dataset.a) return done(b.dataset.a === "yes");
      if (b.dataset.x) { dismissMistake(b.dataset.x); return draw(); }
      // «أضف خطأ»: the window steps aside while the word is picked
      ov.hidden = true;
      const k = await pickWord(keys);
      ov.hidden = false;
      if (k && !S.pending?.mistakes.some((m) => wkey(m.s, m.a, m.w) === k)) addTakeMistake(k, "manual");
      draw();
    });
    draw();
    document.body.appendChild(ov);
  });
}
export function init() {
  $("wird-x").onclick = () => void exitWird();
}
