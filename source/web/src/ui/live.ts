// Live recitation: starting and stopping a take, the engine's events, mistakes, and following the reciter's place (jumps, forgetting, moving).
import { Live, mic16Take, type Passage } from "../engine";
import { settings, holdVeil, state, updateScores, addSession, forgetMistake, forgetTakeMistake, safeSet, okTime, type Mistake, type TakeKind, type SessionRec } from "../store";
import { ayahAt, ayahId, arNum, pageRange, pageSplit, pageOf, surahName, TOTAL_PAGES, ayahOr, surahAt, itemAt, few, holdDayBy } from "../data";
import { S, $, undoToast, toast, esc, CLASS_AR } from "./common";
import { blindDirty, syncHint, syncVeil, textHome } from "./veil";
import { modeSheet } from "./mode";
import { wkey, unkey, touchHold } from "../mushaf";
import { mushaf, player, setBars } from "./app";
import { Recorder, saveRec } from "../rec";
import { hidePlace, examStep, partNow } from "./exam";
import type { CheckerEvent, EngineEvent, PositionEvent } from "@tilawa/core";
import type { BackEvent, EarEvent, GapEvent, PlaceEvent } from "../ear";
import { pagesN, todayKey, ensureDay, loadPlan, roleOf, target, revCount, revTarget, nearPages, mustRead } from "../hifz";
import { summarySheet } from "./shared";
import { syncReminder, appLeft } from "./widget";
import { autoBackup } from "./backup";
import { onChecker, drillOf, drillSave, drillCue, onPagePass } from "./learn";
import { khatmReached } from "./khatm";
import { coolWarm } from "../audio";
import { askSound, micTaken } from "../sound";
import { loadThabit } from "../thabit";
import { lockedMic, lockedOut, unlockWird } from "./lock";
import { plain } from "../shortcuts";
import { diag, diagEvent, diagLag, diagStart, trial, withReport } from "./diag";

// ---------- live recitation ----------
export let live: Live | null = null;
export let starting = false;
export let stopping = false;
export let lastPos: { id: number; w: number } | null = null;
export const skipSpans = new Map<string, string[]>();
/** omissions the engine says are still owed (read past, not yet confirmed): mistake id → word */
export const owed = new Map<string, string>();
/** (7.39, the owner: «نسيت كلمة… المفروض يوقفني») words the engine suspects were left out, by the engine's id. The
 *  engine is sure of an omission only two ayahs on, tens of seconds late; so once the reading has gone on a few words
 *  past one and the engine has not taken it back, the follow stops there, as it does for a longer skip.
 *  `soft`: the engine's verifier has not spoken of it yet (src/gate.ts): the words after it wait to be shown, and nothing
 *  stops. `back`: the reading has been at the word, or before it, since. */
export const omitted = new Map<string, Pos & { soft?: boolean; back?: boolean; /** a passage, not a word */ many?: boolean }>();
/** where the reading was last heard while the follow is stopped */
export let heardAt: Pos | null = null;
/** how far past a word the engine suspects was left out the reading goes before the follow stops for it */
const OWED_AFTER = 2;
/** (7.40, the owner: «المفروض ما يطلع حتى الآيات اللي بعدين») Words heard after a word that may have been left out
 *  are not shown until it is known which: read after all (they show), or left out (the follow stops before the word,
 *  and nothing after it was given away). They wait when the follow went over a word the engine did not report, or
 *  the engine suspects one just behind. */
let pend: string[] | null = null, pendT: ReturnType<typeof setTimeout> | 0 = 0;
const suspectedNear = (c: Pos) => [...omitted.values()].some((at) => ord(at) <= ord(c) && ord(c) - ord(at) <= 8);
function pendTick() {
  pendT = 0;
  if (!pend) return;
  if (!S.held && lastPos && suspectedNear(lastPos)) { pendT = setTimeout(pendTick, 600); return; }
  flushPend();
}
/**
 * (7.56, the owner: «لو تركت كلمة، الكلمة تطلع على طول وتختفي») While the ayahs are hidden the last word reported waits
 * before it is shown. The engine reports a word as its beginning is heard, and one left out too, a third of the time,
 * taking the word after it for it; it knows better a second or so later, and the word flashed and went. So the word is
 * shown when the one after it is reported, or when the voice stops, or after `TAIL_MAX`: some half a second after it
 * has been said (measured: of the words left out and reported, 19 of 23 are now never shown; 3 were). With the page in
 * view it colours at once: 7.60 made it wait there too, at the owner's asking, and he found it better before: «أراه قبل كان
 * أفضل».
 */
let tail: string | null = null, tailAt = 0, tailT = 0;
const late = new Map<string, number>(); // words let go, a moment before they show: the engine's suspicion comes just after its report
const TAIL_MAX = 2800, TAIL_REST = 450, LATE = 120;
const ordK = (k: string) => { const [a, b, c] = unkey(k); return ord({ id: ayahId(a, b), w: c }); };
export const posK = (k: string): Pos => { const [a, b, c] = unkey(k); return { id: ayahId(a, b), w: c }; };
const waiting = (k: string) => k === tail || late.has(k) || !!pend?.includes(k);
function letGo(k: string) {
  late.set(k, window.setTimeout(() => {
    late.delete(k);
    if (!live) return;
    if (S.held && ordK(k) > ord(S.held.at)) return; // (stopped before it: it was left out, or comes after the one that was)
    if (!S.held && suspectedNear(posK(k))) { (pend ??= []).push(k); if (!pendT) pendT = setTimeout(pendTick, 600); return; }
    mushaf.markSaid([k]);
    if (!S.held) mushaf.setCurrent(k);
    blindDirty();
  }, LATE));
}
function tailTick() {
  if (!tail) { clearInterval(tailT); tailT = 0; return; }
  const now = Date.now(), n = now - tailAt;
  if (n < TAIL_MAX && !(n >= TAIL_REST && now - lastVoiceAt >= TAIL_REST) && settings.veil) return;
  const k = tail; tail = null; letGo(k);
}
/** nothing waits any longer. `from`: a word was left out there: what was read before it shows, and nothing from it on */
function dropWaiting(from?: Pos) {
  const all = [...late.keys(), ...(pend ?? []), ...(tail ? [tail] : [])];
  late.forEach((t) => clearTimeout(t)); late.clear();
  clearTimeout(pendT); pendT = 0; pend = null; tail = null;
  if (from) { const read = all.filter((k) => ordK(k) < ord(from)); if (read.length) mushaf.markSaid(read); }
}
/** words that were not read after all (a first guess of the engine's, words it withdrew): neither shown nor waiting.
 *  (7.61: the last word of a wrong guess waited, with the ayahs hidden, and was shown, and saved as read, after the guess had been taken back) */
export function takeBack(keys: string[]) {
  const gone = new Set(keys);
  for (const [k, t] of late) if (gone.has(k)) { clearTimeout(t); late.delete(k); }
  if (tail && gone.has(tail)) tail = null;
  if (pend) { pend = pend.filter((k) => !gone.has(k)); if (!pend.length) { pend = null; clearTimeout(pendT); pendT = 0; } }
  mushaf.unsay(keys);
}
export function flushPend() {
  clearTimeout(pendT); pendT = 0;
  late.forEach((t) => clearTimeout(t));
  const p = [...late.keys(), ...(pend ?? []), ...(tail ? [tail] : [])];
  late.clear(); pend = null; tail = null;
  if (!p.length) return;
  mushaf.markSaid(p);
  if (lastPos && !S.held) { const a = ayahAt(lastPos.id); mushaf.setCurrent(wkey(a.s, a.a, lastPos.w)); }
  blindDirty();
}
// (7.58: 7.56 and 7.57 also took a word the engine had not reported, or was sure was said otherwise, for a mistake to mark
// or to stop at. On the owner's own reading the engine leaves many words unreported that were read, far more than in the
// recordings this was measured on: «صار سيء جدًا… يحسب أخطاء بدون خطأ… رجّع القديم، حتى لو يتجاوز كلمة». Do not bring it back
// without his own recordings to measure on. A word the engine did not report is passed over with nothing said.)
/** stopped for a word left out, and the reading goes on all the same: after this many more words the follow goes
 *  along, with the word counted as left out (the owner: «إذا لزمت عليه يمشي معك… يحسب عليه خطأ أنه نسي») */
const INSIST = 4;
let insisted = 0;
export function stopForOmitted() {
  if (!omitted.size || !live || S.held || plainTake || !settings.showMistakes || roam() || !lastPos || run < SETTLED) return;
  for (const [id, at] of omitted) {
    if (at.soft) continue;
    const a = ayahOr(at.id); if (!a) { omitted.delete(id); continue; }
    const k = wkey(a.s, a.a, at.w);
    if (dismissed.has(k) || mushaf.marks.has(k) || stops.some((o) => Math.abs(o - ord(at)) <= 3)) { omitted.delete(id); continue; }
    // (a longer stretch: from where the follow saw the reading go over it)
    const j = jumps.find((j) => ord(j.from) <= ord(at) + 3 && ord(j.to) > ord(at));
    // (words heard since: from the one the reading went on with, when the follow saw it go over the word)
    const past = j ? ord(lastPos) - ord(j.to) + 1 : ord(lastPos) - ord(at);
    if (past < OWED_AFTER || ord(lastPos) - ord(at) > 60) continue;
    if (j ? earHas(at, j.to) : at.many && earHas(at, posAt(at, 4))) { omitted.delete(id); continue; } // (its own ear heard them read)
    omitted.delete(id);
    // what the follow took as read on the way was not: from the word left out to where the reading is
    dropWaiting(at);
    mushaf.unsay([...wordsBetween(at, lastPos)]);
    const here = lastPos;
    hold("forgot", here, back(at, 1));
    S.heldBy = id; heardAt = here; insisted = 0;
    { const h = stopped(); if (h) h.long = !!j && ord(j.to) - ord(at) > SKIP_OK; }
    // (a word or two: «كلمة ناقصة», not a passage)
    const hk = (S as { held: { key: string } | null }).held?.key;
    if (hk && (!j || ord(j.to) - ord(at) <= 2)) { extra.set(hk, mistakeOf(hk, "omitted_word")); if (mushaf.marks.has(hk)) mushaf.setMark(hk, "omitted_word"); }
    return;
  }
}
/** The engine took back the omission the follow was stopped for, and the reading is further on: it was not left out.
 *  The stop ends with nothing counted, and the follow goes on from where the reading is. */
export function takeBackStop() {
  const h = S.held; if (!h) return;
  const to = heardAt && ord(heardAt) > ord(h.at) ? heardAt : null;
  if (h.key) { extra.delete(h.key); stopKeys.delete(h.key); if (mushaf.marks.get(h.key) === "skipped_passage" || mushaf.marks.get(h.key) === "omitted_word") mushaf.setMark(h.key, null); const i = stops.lastIndexOf(ord(h.at) + 1); if (i >= 0) stops.splice(i, 1); }
  unhold(false);
  if (to) { mushaf.markSaid([...wordsBetween(h.at, to)]); const a = ayahAt(to.id); mushaf.setCurrent(wkey(a.s, a.a, to.w)); lastPos = to; blindDirty(); }
}
export let jumps: { from: { id: number; w: number }; to: { id: number; w: number } }[] = [];
export let lagWarned = false;
export let advancedFrom = 0; // page we turned away from on our own at its last word
export let repeatPage = 0; // page being repeated for ورد الحفظ: going back to its top is not a mistake
export const ignored = new Set<string>();
/** every mistake of the engine's met in this take (by its id), whatever was done with it */
export const seenIds = new Set<string>();
/** the engine's clock at the last word followed */
export let lastPosMs = 0;
/** mistakes the engine did not give: words the reciter marked himself, and places الفتح was needed */
export const extra = new Map<string, Mistake>();
/** words whose mistake the reciter removed in this take: the engine telling of them again is not shown again */
export const dismissed = new Set<string>();
/** where each ayah was heard in this take's audio (to listen to it beside the reciter in السجل) */
export const ayahTimes = new Map<number, [number, number]>();
export const mistakeOf = (k: string, cls: string): Mistake => { const [s, a, w] = unkey(k); return { cls, s, a, w, text: ayahOr(ayahId(s, a))?.w[w - 1] ?? "" }; };
export function liveCount() {
  if (live && (S.exam || liveKind === "hifz")) setTimeout(syncSeg, 0); // (the cue shows the mistakes so far)
  blindDirty();
  const n = new Set([...[...S.confirmed.values()].map((e) => wkey(e.location.surah, e.location.ayah, e.location.word)), ...extra.keys()]).size;
  $("live-count").textContent = n ? (n === 2 ? "خطآن" : `${arNum(n)} ${n === 1 ? "خطأ" : few(n) ? "أخطاء" : "خطأ"}`) : "";
}
export function markOwnMistake(k: string) {
  if (mushaf.marks.has(k)) return;
  extra.set(k, mistakeOf(k, "manual"));
  mushaf.setMark(k, "manual");
  liveCount();
  if (settings.vibrate) navigator.vibrate?.(25);
  undoToast("سُجّل خطأ", () => dismissMistake(k), 3500);
}
export let lastMoveAt = 0, lastVoiceAt = 0;
/** when a voice was heard lately (one entry for each level reading that was one), and how far apart the readings come */
let voiceLog: number[] = [], lvlAt = 0, lvlGap = 20;
/** how long a voice was heard since `t`, in ms */
const voicedSince = (t: number) => voiceLog.reduce((n, x) => n + (x > t ? 1 : 0), 0) * lvlGap;
export const MIC_D = "M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3";
export function micUI(mode: "idle" | "loading" | "live") {
  const m = $("mic");
  m.classList.toggle("live", mode === "live");
  m.classList.toggle("loading", mode === "loading");
  m.setAttribute("aria-label", mode === "idle" ? (settings.plain ? "ابدأ القراءة (بلا أخطاء)" : "ابدأ التلاوة") : "إيقاف");
  $("mic-glyph").setAttribute("d", mode === "idle" ? MIC_D : "M7.5 7.5h9v9h-9z");
  if (mode !== "loading") $("mic").style.setProperty("--p", "0");
  $("live-chip").hidden = mode === "idle";
  document.body.classList.toggle("live", mode !== "idle");
  syncHint();
  try { dispatchEvent(new Event("tasmee-mic")); } catch { /* (the screen's lock follows the microphone: ui/player.ts) */ }
}
/**
 * Telling the engine where a recitation starts lets it check from the very first word. For a stretch after the
 * reciter leaves what was declared it cannot be sure of any mistake. So: declare to the end of the surah.
 * What is about to be read goes on into the next surah (a page of جزء عمّ, a quiz's question, a stretch of التلقين):
 * until the engine's 3.0.0 a passage was one surah's, and such a reading was left to find its place itself. Now it is
 * declared as a range, to the end of its last surah (the owner's request to the engine's author, #62).
 */
export function declared(from: number, to: number): Passage | null {
  const a = ayahOr(from), b = ayahOr(to);
  if (!a || !b || to < from) return null;
  if (a.s === b.s) return { surah: a.s, fromAyah: a.a, toAyah: surahAt(a.s).n };
  return { from: { surah: a.s, ayah: a.a }, to: { surah: b.s, ayah: surahAt(b.s).n } };
}
export function pagePassage(pg: number, half?: number): Passage | null {
  let [from, to] = pageRange(pg);
  const sp = half ? pageSplit(pg) : null;
  if (sp && half === 1) to = sp.id;
  if (sp && half === 2) {
    if (sp.w < ayahAt(sp.id).w.length) return null; // the second half starts inside an ayah: nothing to anchor on
    from = sp.id + 1;
  }
  return declared(from, to);
}
/** Continuing from an ayah: its surah to the end; with little of the surah left, the surah after it too. */
export function passageFrom(id: number): Passage | null {
  const a = ayahOr(id);
  if (!a) return null;
  let left = 0;
  for (let i = id; left < 40 && ayahOr(i)?.s === a.s; i++) left += ayahAt(i).w.length;
  if (left >= 40) return { surah: a.s, fromAyah: a.a, toAyah: surahAt(a.s).n };
  const next = a.s < 114 ? surahAt(a.s + 1) : null;
  return next ? { from: { surah: a.s, ayah: a.a }, to: { surah: a.s + 1, ayah: next.n } } : null;
}
/** this take is with الأخطاء off («وضع القراءة»): followed, with no mistakes or alerts */
export let plainTake = false;
/** what the take is, for its record: set by the one who starts it (the wird, اختبرني), else from the setting */
export let liveKind: TakeKind = "tasmee";
/** a take that is a test by nature (the memorization wird, اختبرني): with الأخطاء off its readings still count for the wird */
export let checkTake = false;
/** a quiz: judged whatever «وضع القراءة» says, and its place always kept */
let judgedTake = false;
/** التنقّل (in «وضع القراءة»): the reading is followed wherever it goes, and nothing is counted for what lies between.
 *  Off, the follow keeps to where the reciter is: half a page either way (`reach`), and no further. */
export const roam = () => settings.jump === "follow" && !judgedTake;
const reachOf = new Map<number, number>();
/** half the page the reciter is on, in words: how far from where they are a reading is still followed with التنقّل
 *  off, ahead or back (the owner: by where one is, not by the page's own halves, so a place near a half's edge is
 *  treated as one in its middle) */
export function reach(p: Pos) {
  const pg = pageOf(p.id);
  let n = reachOf.get(pg);
  if (n === undefined) { n = Math.max(20, Math.round(mushaf.pageWordKeys(pg).length / 2)); reachOf.set(pg, n); }
  return n;
}
/** back at a stop: how many words after the one waited for the engine's new evidence may begin */
const RETURN_OK = 8;
/** `check`: a take that is a test by nature (the memorization wird, اختبرني) */
let queued = false;
export async function startLive(passage: Passage | null = null, check = false, judged = false) {
  // (a take is running: what kind the asked-for one was to be is forgotten with it, not kept for the next take)
  if (starting || live) { S.nextKind = null; return; }
  if (queued) return;
  // (7.37) The take before this one is still ending (the engine settles its last word: a second or more on a slow
  // phone), and a wird's button was pressed: this one waits for it. Begun at once, it emptied what the other was about
  // to save, and the other's end then ran over this one: its summary opened in the middle of the new take, and the
  // old take was lost from the log. The old one ends without its summary: something else was asked for.
  if (stopping) {
    queued = true; S.goingOn = true;
    try { for (let i = 0; stopping && i < 100; i++) await new Promise((r) => setTimeout(r, 80)); } finally { queued = false; }
    if (starting || live) return;
  }
  plainTake = settings.plain && !judged; // (الأخطاء off; a quiz is judged whatever the choice)
  liveKind = S.nextKind ?? (plainTake ? "read" : "tasmee"); S.nextKind = null; S.passes = 0;
  checkTake = check; judgedTake = judged;
  document.body.classList.toggle("plain-take", plainTake);
  commitPending();
  mushaf.touchUntil = 0; textHome(); // (a new take: the enlarged page, and the running text, follow the reading)
  S.pending = null;
  starting = true;
  S.takeDay = todayKey();
  S.cancelStart = false;
  player.stop();
  document.querySelectorAll("audio").forEach((a) => a.pause()); // (a take's recording in the log: the microphone would hear it)
  // (7.67: another app's music stops while the take is heard, and goes on after it)
  askSound("mic", true);
  mushaf.clearSession(); blindDirty();
  S.leaving = 0;
  S.confirmed = new Map(); outRun = 0; dismissed.clear(); ayahTimes.clear(); skipSpans.clear(); owed.clear(); omitted.clear(); heardAt = null; clearEar(); dropWaiting(); insisted = 0; unsure = []; extra.clear(); segPassed = drillPassed = ""; jumps = []; stops = []; S.held = null; S.heldBy = ""; lastOrigin = ""; cand = null; run = 0; $("live-chip").classList.remove("held"); lastPos = null; basmalaAt = 0; farTold = false; stopKeys.clear(); outsideWird = false; wirdSet = null; backCand = null; $("live-chip").classList.remove("out"); lagWarned = false; advancedFrom = 0; repeatPage = 0; S.quietUntil = 0; ignored.clear(); seenIds.clear(); lastPosMs = 0; S.hintsUsed = 0; lastMoveAt = lastVoiceAt = S.lastAutoHintAt = 0; openAt = openN = openLoud = 0; noiseFloor = NaN; voiceLog = []; lvlAt = 0;
  $("live-count").textContent = "";
  $("live-txt").textContent = "جارٍ التجهيز…";
  $("live-chip").classList.remove("locked");
  micUI("loading");
  const l = new Live(passage);
  diagStart();
  if (settings.recordTakes) l.rec = new Recorder();
  // (7.67) a call, or another app that records, has the microphone: the phone gives this one silence and says nothing of
  // it, and the take looked as if it heard
  l.onDeaf = () => { if (live !== l || !micTaken()) return false; toast("المايك الآن مع مكالمة أو تطبيق آخر، فلا يسمعك", "err", 5000); return true; };
  try {
    await l.start(onEvent, onLevel, (f) => $("mic").style.setProperty("--p", String(Math.round(f * 100))), onLag,
      (msg) => { if (live === l) { toast(esc(msg || "توقف محرك الاستماع."), "err", 6000); stopLive(); } });
    // (let go unwaited: a press on the microphone meanwhile begins a take of its own, and this one's end must not
    // show it as idle)
    if (S.cancelStart) { micUI("idle"); void l.stop().catch(() => {}); return; }
    live = l;
    baseMarks = new Set(mushaf.marks.keys());
    syncSeg();
    micUI("live");
    $("live-txt").textContent = plainTake ? "بلا أخطاء · ابدأ من أي موضع…" : "ابدأ التلاوة من أي موضع…";
  } catch (e) {
    micUI("idle");
    if (!S.cancelStart) {
      const reason = (e as { reason?: string }).reason;
      toast(reason === "denied" ? "اسمح للتطبيق باستخدام المايكروفون من إعدادات الجوال ثم حاول مرة أخرى." : `تعذّر بدء الاستماع: ${esc((e as Error).message ?? String(e))}`, "err", 5000);
    }
  } finally {
    starting = false;
    if (!live) askSound("mic", false);
  }
}
/** the phone's sound given back a moment after a take's end, unless another take has begun (a wird goes on to its next page) */
const quietMic = () => { setTimeout(() => { if (!live && !starting && !queued) askSound("mic", false); }, 1500); };
/** for a recital from memory the mushaf is hidden altogether (only the words recited show) */
export function autoVeil(blind = true) {
  if (settings.veil && (settings.blind || !blind)) return;
  S.veilWas ??= { veil: settings.veil, blind: settings.blind };
  holdVeil(S.veilWas); // (whatever saves the settings meanwhile keeps the reciter's own choice)
  settings.veil = true; if (blind) settings.blind = true; syncVeil();
}
export function unVeil() { document.body.classList.toggle("quizzing", hidePlace()); if (!S.veilWas) return; settings.veil = S.veilWas.veil; settings.blind = S.veilWas.blind; S.veilWas = null; holdVeil(null); syncVeil(); }
/** the mistakes marked in this take (the engine's, and the reciter's own by a long press) on a page or among keys */
export let baseMarks = new Set<string>();
export function takeKeys(on: (k: string) => boolean): string[] {
  const out: string[] = [];
  for (const k of mushaf.marks.keys()) if (!baseMarks.has(k) && on(k)) out.push(k);
  // (the word the follow is stopped at: its mistake is counted, though not shown on it while the ayahs are hidden)
  const st = mushaf.stop;
  if (st && extra.has(st) && !mushaf.marks.has(st) && on(st)) out.push(st);
  return out;
}
/** `review`: the caller shows the take's mistakes itself (✕ on a wird's line): no summary, no message, and the take is
 *  not saved until the caller has done with it */
export async function stopLive(review = false) {
  setBars(true);
  const l = live;
  if (!l) return;
  flushPend(); // (what was heard and waited to be shown was read)
  live = null;
  // (التلقين ends with its take; the reciter falls silent: in the wird's «التلقين قبل القراءة» too, where until 7.37
  // he read on to the end of the part with his player hidden)
  if (S.talqin || document.body.classList.contains("talqin")) { S.talqin = null; if (player.id) player.stop(); }
  coolWarm();
  S.cueSay = null; syncSeg();
  clearTimeout(examEndT); clearTimeout(endT);
  // (stopped while the follow waited at a word: the mistake of that place shows on it now)
  { const k = mushaf.stop; if (k) { mushaf.setStop(null); const m = extra.get(k); if (m && !mushaf.marks.has(k)) mushaf.setMark(k, m.cls); } $("live-chip").classList.remove("again"); }
  const cut = !S.goingOn && S.exam ? S.exam : null; // a recital from memory stopped before its end
  if (!S.goingOn) { S.exam = null; S.meQuiz = false; S.meCue = ""; unVeil(); }
  stopping = true;
  micUI("idle"); // the button responds at once; the engine settles in the background
  onLevel(-100);
  mushaf.setCurrent(null);
  let mistakes: CheckerEvent[] = [], ms = Date.now() - l.started;
  try { ({ mistakes, ms } = await l.stop()); } finally { stopping = false; quietMic(); }
  const all = new Map<string, CheckerEvent>();
  S.confirmed.forEach((e) => all.set(e.id, e));
  mistakes.forEach((e) => { if (!ignored.has(e.id)) all.set(e.id, e); });
  const list = settings.showMistakes && !plainTake ? [...all.values()] : [];
  for (const m of list) mushaf.setMark(wkey(m.location.surah, m.location.ayah, m.location.word), m.errorClass);
  const recited = [...new Set([...mushaf.said].map((k) => { const [s, a] = unkey(k); return ayahId(s, a); }))];
  // (7.34: the microphone at the engine's own rate heard a voice for a good while and nothing was recognised: should
  // that rate be at fault on this phone, the next takes use the library's own way of bringing the sound to it)
  // (not a take in which the reciter's voice played: the microphone heard him, and that is no failure to recognise)
  if (l.native16 && !l.everMuted) { if (recited.length) mic16Take(false); else if (voicedSince(l.started) >= 6000) mic16Take(true); }
  const ms2: Mistake[] = list.map((m) => ({
    cls: m.errorClass, s: m.location.surah, a: m.location.ayah, w: m.location.word,
    text: ayahOr(ayahId(m.location.surah, m.location.ayah))?.w[m.location.word - 1] ?? "",
  }));
  for (const [k, m] of extra) if (!ms2.some((x) => wkey(x.s, x.a, x.w) === k)) ms2.push(m);
  ms2.sort((x, y) => ayahId(x.s, x.a) - ayahId(y.s, y.a) || x.w - y.w);
  S.pending = { rec: l.rec && l.rec.seconds > 4 ? withReport(l.rec.file(), { app: __APP_VERSION__, kind: liveKind, passage: l.passage, ms, native16: l.native16, mistakes: ms2, stops, exam: cut?.kind ?? "" }) : (l.rec?.close(), undefined), times: Object.fromEntries(ayahTimes), started: l.started, ms, recited, mistakes: ms2, said: [...mushaf.said], saved: false, plain: plainTake, kind: liveKind, hints: S.hintsUsed, passes: S.passes };
  const quiet = S.goingOn; S.goingOn = false;
  if (review) { /* kept in hand for the caller's window */ }
  else if (!settings.showSummary || plainTake || quiet || document.hidden) commitPending();
  blindDirty();
  if (quiet || review) { /* the next page starts by itself; or the caller's own window follows */ }
  else if (plainTake) { if (recited.length) toast(`انتهت القراءة · ${pagesN(new Set(recited.map(pageOf)).size)}`, "", 2500); }
  else if (settings.showSummary) summarySheet(recited, ms2, ms);
  else if (recited.length) toast(ms2.length ? `انتهت التلاوة · ${ms2.length === 1 ? "خطأ واحد" : ms2.length === 2 ? "خطآن" : `${arNum(ms2.length)} ${few(ms2.length) ? "أخطاء" : "خطأ"}`}` : "انتهت التلاوة", "", 2500);
  // (the trial: how late this phone hears, to tell a slow phone from a slow engine)
  const sorted = [...l.lags].sort((a, b) => a - b), sec = (ms: number) => { const t = Math.round(Math.max(0, ms) / 100); return `${arNum(Math.floor(t / 10))}٫${arNum(t % 10)}`; };
  if (sorted.length > 20 && trial()) toast(`تأخر السماع: ${sec(itemAt(sorted, sorted.length >> 1))} ث · الأعلى ${sec(itemAt(sorted, sorted.length - 1))} ث`, "", 6000);
  if (cut) toast(cut.quiz && cut.i > 0 && cut.id ? `أُوقف ${cut.title}. ما أنهيته من الأسئلة محفوظ (${arNum(cut.i)} من ${arNum(cut.parts.length)})، وتكمل من السؤال الذي وقفت عنده` : `أُوقف ${cut.title} قبل نهايته، فلم يُحسب${cut.kind === "quiz" ? "" : ". أعده من ورده متى شئت"}`, "", 4600);
  dropDraft();
  if (!quiet) newDay(); // (it went on past midnight)
}
export function commitPending() {
  const p = S.pending;
  if (!p || p.saved) return;
  p.saved = true;
  // (reading from the page says nothing of what is memorized: the weak words stay as they were)
  if (p.recited.length && !(p.plain && !p.mistakes.length)) {
    const sc = state.wscore ?? {};
    p.before = Object.fromEntries(p.mistakes.map((m) => { const k = wkey(m.s, m.a, m.w); return [k, sc[k] ?? 0]; }));
    updateScores(p.mistakes.map((m) => wkey(m.s, m.a, m.w)), p.said);
    if (settings.heat) mushaf.setHeat(state.wscore ?? {});
  }
  if (p.ms > 4000 && p.recited.length) {
    p.sid = String(Date.now());
    if (p.rec) saveRec(p.started, p.rec, p.times);
    addSession({ id: p.sid, start: p.started, ms: p.ms, mode: "free", ayahs: p.recited, mistakes: p.mistakes, kind: p.kind, hints: p.hints || undefined, passes: p.passes || undefined });
  }
}
// the phone may close the app while the result is open: keep the take
// the phone cannot hear from the background: a take left running there ends after half a minute
export let hiddenTimer = 0;
export let syncedDay = todayKey();
/** another day than the one the reminders, the home-screen widget and the weekly backup were last told of (not while a
 *  take or a recital of the day before goes on: they are still of its day) */
export function newDay() {
  if (live || S.exam || S.examDay || todayKey() === syncedDay) return;
  syncedDay = todayKey(); syncReminder(); autoBackup(); unlockWird();
}
// (7.38) The app left with a take running: the take is ended after half a minute, but the phone may stop the app
// before that, and the take was then lost from the log. What was read so far is kept, and goes into the log when the
// app is next opened, unless the take was gone on with or ended as usual.
const DRAFT = "tasmee.draft";
function keepDraft() {
  const l = live; if (!l || Date.now() - l.started < 4000) return;
  flushPend();
  const ayahs = [...new Set([...mushaf.said].map((k) => { const [s, a] = unkey(k); return ayahId(s, a); }))];
  if (!ayahs.length) return;
  const by = new Map<string, Mistake>();
  if (settings.showMistakes && !plainTake) {
    for (const e of S.confirmed.values()) if (!ignored.has(e.id)) { const k = wkey(e.location.surah, e.location.ayah, e.location.word); by.set(k, mistakeOf(k, e.errorClass)); }
    for (const [k, m] of extra) if (!by.has(k)) by.set(k, m);
  }
  safeSet(DRAFT, JSON.stringify({ id: String(Date.now()), start: l.started, ms: Date.now() - l.started, mode: "free", ayahs, mistakes: [...by.values()], kind: liveKind, ...(S.hintsUsed ? { hints: S.hintsUsed } : {}), ...(S.passes ? { passes: S.passes } : {}), said: plainTake ? [] : [...mushaf.said] }));
}
const dropDraft = () => localStorage.removeItem(DRAFT);
/** the app opened after the phone had stopped it in the middle of a take */
export function takeDraft() {
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT) ?? "null") as (SessionRec & { said?: string[] }) | null;
    dropDraft();
    if (!d || !okTime(d.start) || !Array.isArray(d.ayahs) || !Array.isArray(d.mistakes) || state.sessions.some((s) => s.start === d.start)) return;
    const { said, ...rec } = d;
    if (said?.length) updateScores(d.mistakes.map((m) => wkey(m.s, m.a, m.w)), said);
    addSession(rec);
  } catch { dropDraft(); }
}
/**
 * "It wasn't a mistake". scope "take": a word marked in the last recitation — only that recitation's record of it goes.
 * scope "all": the reciter clears the word's whole history (أخطائي, or a past mistake shown on the page).
 */
export function dismissMistake(k: string, scope: "take" | "all" = "take") {
  const [s0, a, w] = unkey(k);
  // (the word the follow is stopped at, its mistake not yet shown on it while the ayahs are hidden, is one too)
  const wasSkip = mushaf.marks.get(k) === "skipped_passage" || (mushaf.stop === k && extra.get(k)?.cls === "skipped_passage");
  // words left out and then «ليس خطأً»: they stay in view where they are (the owner: a forgotten ayah or stretch, its
  // mistake removed, vanished from the hidden page), as words read
  const shown: string[] = [];
  if (wasSkip) shown.push(k);
  mushaf.setMark(k, null);
  if (live) {
    dismissed.add(k);
    for (const [id, x] of owed) if (x === k) { owed.delete(id); ignored.add(id); mushaf.setOwed(k, false); }
    // the follow stopped for this word: removing its mistake lets the reading go on, from wherever it is
    if (S.held && (wasSkip || extra.has(k))) unhold(true);
  }
  for (const [id, e] of S.confirmed) if (wkey(e.location.surah, e.location.ayah, e.location.word) === k) {
    S.confirmed.delete(id); ignored.add(id);
    skipSpans.get(id)?.forEach((x) => { if (mushaf.marks.get(x) === "skipped_passage") shown.push(x); mushaf.setMark(x, null); });
  }
  // a skipped stretch: its following words carry the same mark
  if (wasSkip) {
    let [cs, ca, cw] = [s0, a, w + 1];
    for (let n = 0; n < 80; n++) {
      const ay = ayahOr(ayahId(cs, ca));
      if (!ay) break;
      if (cw > ay.w.length) { const nx = ayahOr(ayahId(cs, ca) + 1); if (!nx) break; cs = nx.s; ca = nx.a; cw = 1; }
      const kk = wkey(cs, ca, cw);
      if (mushaf.marks.get(kk) !== "skipped_passage") break;
      // (in a quiz each word passed over is a mistake of its own: while reciting, the whole stretch goes with the one
      // held, out of the count too; in the window after the question each is removed by its own ✕)
      if (live) { if (extra.delete(kk)) dismissed.add(kk); }
      else if (S.pending?.mistakes.some((m) => wkey(m.s, m.a, m.w) === kk)) break;
      shown.push(kk); mushaf.setMark(kk, null); cw++;
    }
  }
  // (…and the words before it in the same stretch, when the one held is in its middle)
  if (wasSkip && live) {
    let [cs, ca, cw] = [s0, a, w - 1];
    for (let n = 0; n < 80; n++) {
      if (cw < 1) { const pv = ayahOr(ayahId(cs, ca) - 1); if (!pv) break; cs = pv.s; ca = pv.a; cw = pv.w.length; }
      const kk = wkey(cs, ca, cw);
      if (mushaf.marks.get(kk) !== "skipped_passage" || !extra.has(kk)) break;
      extra.delete(kk); dismissed.add(kk); shown.push(kk); mushaf.setMark(kk, null); cw--;
    }
  }
  if (shown.length) mushaf.markSaid(shown.filter((x) => !mushaf.said.has(x)));
  const inTake = !!S.pending?.mistakes.some((m) => wkey(m.s, m.a, m.w) === k);
  if (S.pending) S.pending.mistakes = S.pending.mistakes.filter((m) => wkey(m.s, m.a, m.w) !== k);
  if (scope === "all") forgetMistake(s0, a, w);
  else if (inTake && S.pending?.saved) {
    if (S.pending.sid) forgetTakeMistake(S.pending.sid, s0, a, w, S.pending.before?.[k] ?? 0);
    else if (S.pending.before) forgetTakeMistake("", s0, a, w, S.pending.before[k] ?? 0);
  } else if (!inTake && !live) forgetMistake(s0, a, w); // a word coloured by older recitations
  mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
  extra.delete(k); stopKeys.delete(k);
  if (live) liveCount(); else $("live-count").textContent = "";
  blindDirty();
}
export const waveBars = () => [...document.querySelectorAll<HTMLElement>("#wave i")];
export const WAVE_SHAPE = [0.55, 0.85, 1, 0.75, 0.5];
export let noiseFloor = NaN;
export function onLevel(db: number) {
  // speech = clearly above the room's own steady noise (a fan or AC hum must not count as reciting)
  if (db > -100) {
    noiseFloor = Number.isNaN(noiseFloor) || db < noiseFloor ? db : noiseFloor + (db - noiseFloor) * 0.004;
    const now = Date.now();
    openAt ||= now;
    if (now - openAt < 500) { openN++; if (db > -42) openLoud++; }
    if (lvlAt && now - lvlAt < 200) lvlGap += (now - lvlAt - lvlGap) * 0.05;
    lvlAt = now;
    if (db > noiseFloor + 9 && db > -50) { lastVoiceAt = now; voiceLog.push(now); if (voiceLog.length > 600) voiceLog = voiceLog.slice(-300); }
  }
  // (7.34) drawn some fifteen times a second at most, and by transforms alone: until then every reading of the level
  // (fifty a second) set the height of each bar, a layout of the page each time, all through a recitation
  const t = Date.now();
  if (db > -100 && t - lvlDrawn < 60) return;
  lvlDrawn = t;
  const v = Math.max(0, Math.min(1, (db + 55) / 45));
  (lvlEl ??= $("lvl")).style.transform = `scale(${1 + v * 0.12})`;
  (waveEls ??= waveBars()).forEach((b, i) => (b.style.transform = `scaleY(${((4 + v * 10 * (WAVE_SHAPE[i] ?? 1) * (0.75 + Math.random() * 0.5)) / 14).toFixed(3)})`));
}
/** how loud the first half second of the take was: a reader who began before the microphone was ready is in the middle
 *  of a word there, and one who waited for it is not */
let openAt = 0, openN = 0, openLoud = 0;
const begunBefore = () => openN >= 5 && openLoud >= openN * 0.5;
let lvlDrawn = 0, lvlEl: HTMLElement | null = null, waveEls: HTMLElement[] | null = null;
export function onLag(ms: number) {
  diagLag(ms);
  if (ms > 6000 && !lagWarned) { lagWarned = true; toast("جهازك يتأخر في المتابعة", "", 4000); }
}
export function* wordsBetween(a: { id: number; w: number }, b: { id: number; w: number }) {
  let id = a.id, w = a.w, n = 0;
  while ((id < b.id || (id === b.id && w <= b.w)) && n++ < 80) {
    const ay = ayahAt(id);
    yield wkey(ay.s, ay.a, w);
    if (w < ay.w.length) w++; else { id++; w = 1; }
  }
}
// ---------- the app's own ear (7.69, src/ear.ts) ----------
/** where it hears the reading, and when it said so; and the last place the engine was sure of */
let earPos: Pos | null = null, earT = 0, earWell = false, engAt: Pos | null = null;
/** the stretches it stopped the follow for: what the engine makes of the words of one, while the reading was past it, is
 *  that same mistake and not another */
let gaps: { a: number; b: number; from: number; till: number }[] = [];
/** the words it went over one after another, and when: words the engine takes for left out, and were not */
const earRead = new Map<number, number>();
export const earHas = (a: Pos, b: Pos) => {
  const n = ord(b) - ord(a); let h = 0;
  for (let i = ord(a); i < ord(b); i++) if (Date.now() - (earRead.get(i) ?? 0) < 120000) h++;
  return n > SKIP_OK && h >= 0.6 * n;
};
const posAt = (p: Pos, n: number): Pos => { let { id, w } = p; for (; n > 0; n--) { if (w < ayahAt(id).w.length) w++; else if (ayahOr(id + 1)) { id++; w = 1; } } return { id, w }; };
/** stretches in which the engine made nothing out: that a passage of one was left out is not for it to say (the masters'
 *  readings have such a spell now and then, and it told of an ayah left out in one that was read) */
let unheard: { a: number; b: number }[] = [];
export const notHeard = (at: Pos) => unheard.some((u) => ord(at) >= u.a && ord(at) <= u.b);
const clearEar = () => { unheard = []; earRead.clear(); earPos = engAt = null; earT = 0; earWell = false; gaps = []; live?.fresh(); };
/** (read anew: `hold` has just set it) */
export const stopped = () => S.held;
const posOf = (w: { surah: number; ayah: number; word: number }): Pos => ({ id: ayahId(w.surah, w.ayah), w: w.word });
/** a mistake of the engine's in a stretch the follow was already stopped for (`omits`: that words of it were left out, which it can say much later) */
export const inGap = (at: Pos, ms: number | undefined, omits: boolean) => gaps.some((g) => ord(at) >= g.a && ord(at) <= g.b && (omits || ((ms ?? 0) >= g.from - 4000 && (g.till === Infinity ? !!S.held : (ms ?? 0) <= g.till))));
/** the reading is where it should be, by this ear: the engine's saying it is elsewhere is not gone by */
const earHere = () => earWell && !!earPos && !!lastPos && Date.now() - earT < 2500 && Math.abs(ord(earPos) - ord(lastPos)) <= 6;
/**
 * Words left out, or whole ayahs (the owner, 12-30: «أنسى آيات ما ينتبه… ينتبه للخطأ متأخر، بعد ما أمشي»): the follow
 * stops at the last word read, as it does when the engine sees the reading elsewhere, but a second or so after the
 * reader has gone on, not four to twelve.
 */
function onGap(e: GapEvent) {
  if (!live || plainTake || !settings.showMistakes || liveKind === "talqin" || !lastPos || S.goingOn || Date.now() < S.quietUntil) return;
  const from = posOf(e.from), to = posOf(e.to), n = ord(to) - ord(from) - 1;
  const next = isAyahEnd(from) ? { id: from.id + 1, w: 1 } : { id: from.id, w: from.w + 1 }, na = ayahOr(next.id);
  if (!na || n < 1) return;
  const k = wkey(na.s, na.a, next.w);
  if (S.held) { if (S.held.to && ord(from) <= ord(S.held.at)) stillWrong(); return; }
  if (run < 3 || dismissed.has(k)) return;
  const part = S.exam ? S.exam.parts[S.exam.i] : null;
  if (S.exam && !part?.keys.includes(k)) return;
  if (outOfWird(next)) return;
  // (a surah's opening letters, after the basmala: hard to hear, and passed over at times)
  if (n <= 2 && ayahAt(from.id).s !== ayahAt(to.id).s) return;
  // (the engine's place and this one are to be of the same reading)
  if (ord(from) - ord(lastPos) > 12 || ord(lastPos) - ord(to) > 12 || ord(from) - ord(lastPos) < -90) return;
  if (roam()) {
    // (التنقّل: nothing stops; a word or two left out are told there and then)
    if (n > SKIP_OK || mushaf.marks.has(k)) return;
    extra.set(k, mistakeOf(k, "omitted_word")); mushaf.setMark(k, "omitted_word"); liveCount();
    toast(`${CLASS_AR.omitted_word ?? "خطأ"}: <b>${esc(na.w[next.w - 1] ?? "")}</b>`, "", 2400);
    if (settings.vibrate) navigator.vibrate?.(70);
    gaps.push({ a: ord(next) - 1, b: ord(to), from: e.timeMs, till: e.timeMs + 60000 });
    return;
  }
  if (part && n <= SKIP_OK) {
    // (a quiz: a few words left out are each a mistake, and it goes on: see `examPart` in onPosition)
    const over = [...wordsBetween(next, to)].slice(0, -1).filter((x) => part.keys.includes(x) && !mushaf.marks.has(x) && !dismissed.has(x));
    dropWaiting(next); mushaf.unsay(over);
    for (const x of over) { extra.set(x, mistakeOf(x, "skipped_passage")); mushaf.setMark(x, "skipped_passage"); }
    gaps.push({ a: ord(next) - 1, b: ord(to), from: e.timeMs, till: e.timeMs + 60000 });
    if (over.length) { liveCount(); if (settings.vibrate) navigator.vibrate?.(70); setTimeout(syncSeg, 0); }
    return;
  }
  dropWaiting(next);
  // what the engine reported past the last word read was not; and what it had not reported yet, up to there, was
  if (ord(lastPos) > ord(from)) mushaf.unsay([...wordsBetween(next, lastPos)]);
  else if (ord(lastPos) < ord(from)) mushaf.markSaid([...wordsBetween(lastPos, from)]);
  for (const [id, at] of omitted) if (ord(at) > ord(from) - 2 && ord(at) < ord(to) + 2) omitted.delete(id);
  for (const [id, x] of owed) { const o = ordK(x); if (o > ord(from) - 2 && o < ord(to) + 2) { owed.delete(id); mushaf.setOwed(x, false); } }
  gaps.push({ a: ord(next) - 1, b: ord(to) + 1, from: e.timeMs, till: Infinity });
  cand = null; backCand = null;
  const far = n + 1 > reach(from);
  if (jumpKind(from, to) === "moved") noteSimilar(from, to);
  hold(far ? "moved" : "forgot", to, from, lastOrigin, far);
  const h = stopped();
  if (!h) return;
  h.to = to; h.ms = e.timeMs; h.near = { n: 0, last: 0 }; heardAt = to; insisted = 0;
  // (a few words: read on all the same, the follow goes along, as for a word the engine says was left out)
  if (n <= SKIP_OK) S.heldBy = "ear"; else h.long = true;
  if (h.key && n <= 2) { extra.set(h.key, mistakeOf(h.key, "omitted_word")); if (mushaf.marks.has(h.key)) mushaf.setMark(h.key, "omitted_word"); }
}
/** the follow taken to a word this ear hears, as if the engine had reported it */
function earPlace(at: Pos, ms: number) {
  const a = ayahAt(at.id);
  synth = true;
  try { onPosition({ type: "position", state: "locked", timeMs: ms, observed: [{ word: { surah: a.s, ayah: a.a, word: at.w } }] } as unknown as PositionEvent); } finally { synth = false; }
}
function onEar(e: EarEvent) {
  if (e.type === "gap") return onGap(e);
  if (e.type === "back") return onBack(e);
  if (e.type === "unheard") return void unheard.push({ a: ord(posOf(e.from)), b: ord(posOf(e.to)) });
  heardPlace(e);
}
/** the reader went back and has the words left out: the stop is over (the engine finds such a return some words late) */
function onBack(e: BackEvent) {
  const h = S.held;
  if (!live || !h?.to || S.exam && S.goingOn) return;
  const next = posOf(e.to), at = posOf(e.at);
  if (ord(next) > ord(h.at) + 1 || ord(at) <= ord(h.at) || ord(at) - ord(h.at) > 12) return;
  earPlace(at, e.timeMs);
}
function heardPlace(e: PlaceEvent) {
  earPos = posOf(e.at); earT = Date.now(); earWell = e.well;
  if (e.well) earRead.set(ord(earPos), earT);
  if (!live || S.held || !lastPos || !e.well || liveKind === "talqin") return;
  // (the engine is still elsewhere, after a return: the words are followed by this ear until it is back)
  const d = ord(earPos) - ord(lastPos);
  if (d > 0 && d <= 3 && engAt && Math.abs(ord(engAt) - ord(earPos)) > 12) earPlace(earPos, e.timeMs);
}
export function onEvent(e: EngineEvent | EarEvent) {
  if (!live && !starting) return;
  diagEvent(e);
  if (e.type === "gap" || e.type === "back" || e.type === "ear" || e.type === "unheard") onEar(e);
  else if (e.type === "position") onPosition(e);
  else if (e.type === "checker") {
    // (7.54: kept out of the take's end too: the engine's own list at the end brought it back, not being among the
    // ignored)
    if (impossible(e)) ignored.add(e.id); else onChecker(e);
  }
}
/** a note the word itself rules out: «ترك الشدّة» on a word written with no shadda. (Engine 2.4.0 gave one on
 *  «وَهُوَ» in 47:2 when a reciter read «وهو الحقّ من ربهم» twice: the next word's shadda, on the wrong word.) */
function impossible(e: Extract<EngineEvent, { type: "checker" }>) {
  if (e.errorClass !== "missing_shadda") return false;
  const word = ayahOr(ayahId(e.location.surah, e.location.ayah))?.w[e.location.word - 1];
  return !!word && !word.includes("\u0651");
}
// ---------- jumps: forgetting an ayah, or moving to another place ----------
export type Pos = { id: number; w: number };
/** the words (counted from the start of the mushaf) the reciter was stopped at in this take */
export let stops: number[] = [];
export let run = 0;
/** words shown from a place the engine had not yet locked on (its guess on the open page), until its first lock; null after it */
export let unsure: string[] | null = [];
/** where the engine's evidence for the last followed word began */
export let lastOrigin = "";
// a word, two or three left out are only pointed out (the engine marks them); more than that stops the follow
// until the reciter goes back for them
export const SKIP_OK = 3;
// the first words of a take only settle where the reciter is (the engine's first guess can be wrong);
// after them the place is fixed until the microphone is stopped
export const SETTLED = 6;
/** an earlier ayah heard for a word or two: not followed until a third word in a row is heard there */
let backCand: { last: { id: number; w: number }; n: number } | null = null;
export let cand: { id: number; w: number } | null = null; // a far place heard once: a second word there confirms the move
export let ordCum: number[] | null = null;
/** position of a word counted from the start of the Quran */
export function ord(p: { id: number; w: number }) {
  if (!ordCum) { ordCum = [0]; let c = 0; for (let i = 1, a = ayahOr(1); a; a = ayahOr(++i)) ordCum[i] = c += a.w.length; }
  return (ordCum[p.id - 1] ?? 0) + p.w;
}
// the engine can report the first word or two of the next ayah before they are read
export const EARLY = 2;
export const earlyOnly = (a: { id: number; w: number }) => a.w <= EARLY && ayahAt(a.id).w.length > a.w;
/** how many words are left unread going forward from a to c. `fresh`: the engine has just found this place anew;
 *  then, when c is past a's ayah and only that ayah's first word or two were heard, those count as unread too
 *  (they were the engine's guess before it found where the reciter really went) */
export function unread(a: { id: number; w: number }, c: { id: number; w: number }, fresh = false) {
  const n = ord(c) - ord(a) - 1;
  return fresh && c.id > a.id && earlyOnly(a) ? n + a.w : n;
}
export function back(p: { id: number; w: number }, n: number) {
  let { id, w } = p;
  for (; n > 0; n--) { if (w > 1) w--; else if (ayahOr(id - 1)) { id--; w = ayahAt(id).w.length; } }
  return { id, w };
}
/** the half page a word is in, numbered through the mushaf (the same halves the hifz plan uses) */
export function halfOf(p: { id: number; w: number }) {
  const pg = pageOf(p.id), sp = pageSplit(pg);
  return pg * 2 + (sp && ord(p) > ord(sp) ? 1 : 0);
}
export const isAyahEnd = (p: { id: number; w: number }) => p.w >= ayahAt(p.id).w.length;
/** continuing from the anchor: on from it leaving at most a few words out, or going back to repeat (up to half a page) */
export function nearAnchor(a: { id: number; w: number }, c: { id: number; w: number }, fresh = false) {
  // after the last word of the mushaf nothing can be skipped: a khatm goes on to al-Fatiha
  if (isAyahEnd(a) && !ayahOr(a.id + 1)) return true;
  if (ord(c) >= ord(a)) return unread(a, c, fresh) <= SKIP_OK;
  // (back: by how far it is from where the reciter is, not by the page's halves)
  return ord(a) - ord(c) <= reach(a);
}
export function jumpKind(last: { id: number; w: number }, cur: { id: number; w: number }, fresh = false): "forgot" | "moved" | null {
  if (nearAnchor(last, cur, fresh)) return null;
  const d = ord(cur) - ord(last);
  const sameSurah = ayahAt(cur.id).s === ayahAt(last.id).s;
  return d > 0 && sameSurah && cur.id - last.id <= 12 ? "forgot" : "moved";
}
/** المتشابهات: the ayah the reciter should have gone on with, and the one they slipped into instead */
export type Similar = { a: number; b: number; n: number; t: number };
export const SIM_KEY = "tasmee.similar";
export function loadSimilar(): Record<string, Similar> {
  // (each pair checked: two ayahs that exist, a count and a time; a spoiled value kept «أخطائي» from opening)
  try {
    const v: unknown = JSON.parse(localStorage.getItem(SIM_KEY) ?? "{}"), out: Record<string, Similar> = {};
    if (!v || typeof v !== "object" || Array.isArray(v)) return {};
    for (const x of Object.values(v as Record<string, Partial<Similar> | null>)) {
      if (!x || typeof x !== "object" || !Number.isInteger(x.a) || !Number.isInteger(x.b) || !ayahOr(x.a!) || !ayahOr(x.b!)) continue;
      out[`${x.a}-${x.b}`] = { a: x.a!, b: x.b!, n: typeof x.n === "number" && x.n >= 1 && x.n < 1e6 ? Math.round(x.n) : 1, t: typeof x.t === "number" && Number.isFinite(x.t) ? x.t : 0 };
    }
    return out;
  } catch { return {}; }
}
export function noteSimilar(at: { id: number; w: number }, went: { id: number; w: number }) {
  const a = isAyahEnd(at) ? at.id + 1 : at.id, b = went.id;
  if (!ayahOr(a) || !ayahOr(b) || Math.abs(a - b) <= 1) return;
  const all = loadSimilar(), k = `${a}-${b}`;
  all[k] = { a, b, n: (all[k]?.n ?? 0) + 1, t: Date.now() };
  try { localStorage.setItem(SIM_KEY, JSON.stringify(all)); } catch {}
}
/**
 * The reading left its place (words left out, or another place altogether): the follow stays at the last word read,
 * waiting for the next one, until that word is read (or opened with «افتح عليّ»). What was read meanwhile is not
 * shown and nothing of the stretch between is marked or given away (the owner, 12-18: «لا يكشف ولا يعلّم المتجاوز،
 * يوقف لين أقرأ الصح»). With الأخطاء on it is one mistake of that place, however many times the reading leaves it:
 * shown on the word when the page is in view, and only as its place (the word itself hidden) while the ayahs are.
 * `far`: beyond half a page, where التنقّل would have followed; turning it on takes the mistake back.
 */
export function hold(kind: "forgot" | "moved", cur: { id: number; w: number }, at = lastPos!, origin = lastOrigin, far = false) {
  flushPend();
  const next = isAyahEnd(at) ? { id: at.id + 1, w: 1 } : { id: at.id, w: at.w + 1 };
  const na = ayahOr(next.id), ca = ayahOr(cur.id);
  if (!na || !ca) return; // nothing left to go back to
  lastPos = at;
  const ap = pageOf(isAyahEnd(at) ? next.id : at.id);
  if (settings.follow && mushaf.page !== ap && !touchHold.on()) mushaf.go(ap);
  mushaf.setCurrent(wkey(ayahAt(at.id).s, ayahAt(at.id).a, at.w));
  const k = wkey(na.s, na.a, next.w);
  const counts = !plainTake && settings.showMistakes;
  const first = counts && !stops.includes(ord(next)) && !mushaf.marks.has(k) && !dismissed.has(k) && !extra.has(k);
  stops.push(ord(next));
  if (first) { extra.set(k, mistakeOf(k, kind === "forgot" ? "skipped_passage" : "moved")); stopKeys.add(k); }
  const mine = counts ? extra.get(k) : undefined;
  if (mine && !mushaf.marks.has(k)) { if (settings.veil) mushaf.setStop(k); else mushaf.setMark(k, mine.cls); }
  liveCount(); blindDirty();
  if (S.exam) setTimeout(syncSeg, 0); // (the question's line counts it)
  // (a quiz does not name the place)
  const where = hidePlace() ? "حيث وقفت" : `${surahName(na.s)} آية ${arNum(na.a)}`;
  S.held = { at, msg: counts ? `خطأ · أكمل من ${where}` : "للانتقال فعّل «التنقّل»", origin, kind, key: first ? k : "", far };
  diag("stop", kind, k, lastPos ? wkey(ayahAt(lastPos.id).s, ayahAt(lastPos.id).a, lastPos.w) : "", first ? 1 : 0, far ? 1 : 0);
  $("live-chip").classList.add("held");
  $("live-txt").textContent = S.held.msg;
  if (settings.vibrate) navigator.vibrate?.([90, 60, 90]);
  wrongAt = wrongFrom = Date.now();
  // what a stop is, said once ever; and at a far place (each take once), where التنقّل is
  let tip = false;
  try { if (counts && !localStorage.getItem("tasmee.stopTip")) { localStorage.setItem("tasmee.stopTip", "1"); tip = true; } } catch {}
  if (tip) toast(settings.veil
    ? `<b>قرأت من غير موضعك</b><br>يقف التتبّع عند الكلمة المنتظَرة ولا يكشفها. اقرأها ليكمل، أو اضغط «افتح عليّ».`
    : `<b>قرأت من غير موضعك</b><br>يقف التتبّع عند الكلمة المعلَّمة. اقرأها ليكمل.`, "act", 7000);
  else if (far && !farTold && !hidePlace()) {
    farTold = true;
    toast(`القراءة من موضع بعيد لا تُتابَع<br><small>للانتقال فعّل</small> <button class="linkbtn" data-roam>التنقّل</button>`, "act", 5000);
    document.querySelectorAll<HTMLElement>("#toast [data-roam]").forEach((b) => (b.onclick = () => { b.closest(".t")?.remove(); modeSheet(); }));
  }
}
let wrongAt = 0, wrongFrom = 0, farTold = false;
/** the words a reading stopped at: the mistake of such a place stays when the word is read after all */
const stopKeys = new Set<string>();
/** stopped, and what is read is still not the word waited for: said again (the owner: «يقول لك خطأ، خطأ») */
function stillWrong() {
  const chip = $("live-chip");
  $("live-txt").textContent = S.held!.msg;
  if (Date.now() - wrongAt < 1500) return;
  wrongAt = Date.now();
  chip.classList.remove("again"); void chip.offsetWidth; chip.classList.add("again");
  if (settings.vibrate) navigator.vibrate?.(60);
}
/** The stop is over. `moved`: not by reading the word waited for but because التنقّل was turned on: the reciter
 *  meant to be elsewhere, so a far place is no mistake (words left out nearby still are). */
export function unhold(moved: boolean) {
  const h = S.held;
  if (!h) return;
  const at = h.at, next = isAyahEnd(at) ? { id: at.id + 1, w: 1 } : { id: at.id, w: at.w + 1 }, na = ayahOr(next.id);
  const k = na ? wkey(na.s, na.a, next.w) : "";
  if (mushaf.stop) mushaf.setStop(null);
  if (moved && h.far && h.key) { extra.delete(h.key); stopKeys.delete(h.key); if (mushaf.marks.get(h.key) === "moved") mushaf.setMark(h.key, null); }
  // (the word is read now, or left behind: the mistake of its place shows on it)
  else if (k && extra.has(k) && !mushaf.marks.has(k)) mushaf.setMark(k, extra.get(k)!.cls);
  diag("go");
  S.held = null; S.heldBy = "";
  for (const g of gaps) if (g.till === Infinity) g.till = (h.ms ?? 0) + (Date.now() - wrongFrom);
  $("live-chip").classList.remove("held", "again");
  if (moved) { lastPos = null; lastOrigin = ""; cand = null; run = 0; jumps = []; $("live-txt").textContent = "يبحث عن موضعك…"; }
  liveCount(); blindDirty();
  if (S.exam) setTimeout(syncSeg, 0);
}
/**
 * (7.55, the owner: «كثير ما تطلع كلمات أنا حتى ما قرأتها») Before its first lock the engine only guesses, from among
 * up to tens of places. A guess on the open page was shown as it came, and from its ayah's start: one word heard as
 * «نوم» showed forty-six words of آية الكرسي to a reader at its tenth. Now a guess is shown when it is one of three
 * places at the most, or rests on three words in a row with next to nothing wrong in them (measured on 124
 * recordings of six reciters: 188 such guesses, none wrong), and only the words it rests on.
 */
function goodGuess(e: PositionEvent) {
  const o = e.observed[0], a = o?.span?.start, b = o?.word;
  if (!o || !a || !b) return true;
  const n = ord({ id: ayahId(b.surah, b.ayah), w: b.word }) - ord({ id: ayahId(a.surah, a.ayah), w: a.word }) + 1;
  return e.observed.length <= 3 || (n >= 3 && (typeof o.cost !== "number" || o.cost <= 0.1));
}
export const ST: Record<string, string> = { acquiring: "يبحث عن موضعك…", ambiguous: "يتحقق من الموضع…", lost: "فقد موضعك، تابع التلاوة…" };
const pageEndOf = (pg: number): Pos => { const id = pageRange(pg)[1]; return { id, w: ayahAt(id).w.length }; };
/** a word the engine did not report itself, when what was heard shows it was read: followed as if it had been */
let synth = false, endT = 0;
function reachEnd(end: Pos, like: PositionEvent) {
  const a = ayahAt(end.id), o = like.observed[0];
  if (!o) return;
  synth = true;
  try { onPosition({ ...like, state: "locked", withdrawn: undefined, observed: [{ ...o, word: { surah: a.s, ayah: a.a, word: end.w } }] } as PositionEvent); } finally { synth = false; }
}
/** The engine now and then does not report a word, and when that is the last word of a page (or of the part being
 *  repeated) the reciter, done, waits for a page that never turns (the owner: «خلصت الصفحة وما قلب للي بعدها»).
 *  At a word or two before that end: once a voice went on after the last word reported (long enough for what is
 *  left) and then fell silent, with nothing more from the engine, the end is taken as reached. A reciter who
 *  stopped there without a sound is still waited for. */
function armEnd(cur: Pos, end: Pos, e: PositionEvent, done: () => boolean) {
  const l0 = live, armed = Date.now(), left = ord(end) - ord(cur);
  // (when, on this clock, the sound the engine had heard by this word ended: its events come a little late)
  const heardTo = l0?.audioAt && typeof e.timeMs === "number" ? Math.min(armed, l0.audioAt + e.timeMs + 150) : armed;
  const tick = () => {
    if (!live || live !== l0 || !lastPos || ord(lastPos) !== ord(cur) || S.held || done()) return;
    const now = Date.now();
    if (now - lastVoiceAt >= 1500 && voicedSince(heardTo) >= 250 * left) return reachEnd(end, e);
    if (now - armed < 20000) endT = window.setTimeout(tick, 300);
  };
  endT = window.setTimeout(tick, 600);
}
/** The basmala said between two surahs (or before a take's first one) is not a place in the mushaf, but the engine
 *  can take it for the one that is written: the first ayah of الفاتحة, or the end of النمل ٣٠. Heard right after a
 *  surah's last words, or before anything was read while another page is open, it is not gone to and counts for
 *  nothing (the owner: «البسملة بين السور أحياناً يحسبها خطأ»). A reciter who really went there reads on: the ayah
 *  after it is followed as any other place is, and the basmala before it is then taken as read. */
const isBasmala = (w: { surah: number; ayah: number; word: number }) => (w.surah === 1 && w.ayah === 1) || (w.surah === 27 && w.ayah === 30 && w.word >= 5);
let basmalaAt = 0; // the written basmala last heard as one said between surahs (its ayah), for the reading that goes on from it
const basmalaFrom = (id: number): Pos => ({ id, w: ayahAt(id).s === 27 ? 5 : 1 });
/** at the last words of a surah: a basmala may come next, which is no place in the mushaf */
export const surahEnding = (p: Pos) => { const a = ayahAt(p.id); return a.a === surahAt(a.s).n && a.w.length - p.w <= SKIP_OK; };
function seamBasmala(id: number): boolean {
  if (!lastPos) return pageOf(id) !== mushaf.page;
  if (Math.abs(lastPos.id - id) <= 1 || !ayahOr(lastPos.id + 1)) return false; // reading there itself; or a khatm going on to الفاتحة
  return surahEnding(lastPos);
}
/**
 * التلقين, a part of a few words (7.62, the owner: «أقول حاميم حاميم حاميم ما يلتقط لي… الأشياء القصيرة جداً صعب عليها
 * التقاطها»). The engine finds a place by several words, and of a part this short it can say nothing, or name another
 * place that has the same words («ما في السموات», «يهدي الله»). By the masters' own readings: «حم», «طه» and «الم» alone
 * were hardly ever settled on, and of the parts of two to four words one in nine was not, always such a phrase. So here
 * the last word is enough, wherever in the mushaf the engine takes the same words to be; and a part it says nothing of
 * is taken by the voice: one word as soon as it has been said, two to four when they have been said a second time.
 */
const SHORT_TURN = 4;
let turnT = 0;
type Turn = NonNullable<typeof S.talqin>;
/** the reader has read this part: once their voice falls silent the تلقين goes on */
function turnRead(tq: Turn) {
  const l = live, t0 = Date.now(), k = unkey(itemAt(tq.keys, tq.keys.length - 1));
  tq.passed = true; clearInterval(turnT); clearTimeout(endT); dropWaiting();
  mushaf.markSaid(tq.keys); mushaf.setCurrent(wkey(k[0], k[1], k[2])); lastPos = tq.end; blindDirty();
  const go = () => {
    if (live !== l || S.talqin !== tq) return;
    if (Date.now() - lastVoiceAt < 350 && Date.now() - t0 < 2500) return void setTimeout(go, 100);
    tq.onEnd();
  };
  go();
}
/** the reader's turn has begun: a short part is listened for by the voice too (see `SHORT_TURN`) */
export function watchTurn(tq: Turn) {
  clearInterval(turnT);
  const n = tq.keys.length, l = live;
  if (n > SHORT_TURN) return;
  let from = Date.now(), said = 0;
  turnT = window.setInterval(() => {
    if (live !== l || S.talqin !== tq || tq.passed) return void clearInterval(turnT);
    const now = Date.now();
    if (now < S.quietUntil) { from = now; return; }
    if (now - lastVoiceAt < 1000) return;
    const v = voicedSince(from);
    if (v) from = now; // (less than the words take is a knock, or a breath)
    if (v >= Math.max(300, 170 * n) && ++said >= (n === 1 ? 1 : 2)) turnRead(tq);
  }, 150);
}
/** what the engine reports in the turn of a short part. True: nothing more is to be done with it. */
function shortTurn(e: PositionEvent): boolean {
  const tq = S.talqin, w = e.observed[0]?.word;
  if (liveKind !== "talqin" || !tq || tq.keys.length > SHORT_TURN || !w) return false;
  const n = tq.keys.length, end = tq.keys[n - 1];
  const at = (o: { surah: number; ayah: number; word: number }) => tq.keys.indexOf(wkey(o.surah, o.ayah, o.word));
  // («acquiring» names where the engine waits for the reading to begin: the part's first word tells nothing)
  if (e.state === "acquiring") { if (n > 1 && at(w) === n - 1 && Date.now() >= S.quietUntil) { turnRead(tq); return true; } return false; }
  if (e.state === "lost") return false;
  const text = (s: number, a: number, i: number) => plain(ayahOr(ayahId(s, a))?.w[i - 1] ?? "");
  const part = tq.keys.slice(-2).map((k) => text(...unkey(k)));
  // (every place the engine weighs, and the same words elsewhere: the last two of the part, or its only one)
  const read = e.observed.some(({ word: o }) => wkey(o.surah, o.ayah, o.word) === end
    || (text(o.surah, o.ayah, o.word) === part[part.length - 1] && (n === 1 || text(o.surah, o.ayah, o.word - 1) === part[0])));
  if (read) { if (Date.now() >= S.quietUntil) turnRead(tq); return true; }
  return at(w) < 0; // (elsewhere: not gone to)
}
export function onPosition(e: PositionEvent) {
  // (التلقين: while the reciter reads, or between two stretches, nothing heard is taken for the reader's)
  if (liveKind === "talqin" && S.talqin?.passed) return;
  if (shortTurn(e)) return;
  // (the wait for a page's end ends when a place is heard. Only a place the engine is sure of: from its 3.0.0 it gives an
  // «ambiguous» guess for any sound, a hum too, and each one ended the wait, so the page never turned.)
  if (!synth && e.state === "locked") clearTimeout(endT);
  $("live-chip").classList.toggle("locked", e.state === "locked");
  // the engine took back words it had shown (the reciter started at another ayah than the declared one)
  if (e.withdrawn?.length) {
    const gone = e.withdrawn.map((x) => wkey(x.surah, x.ayah, x.word));
    flushPend();
    takeBack(gone); blindDirty();
    // the take's start moved, by the engine's own judgement and not by the reciter jumping: the place starts afresh
    // from where the engine now says the reciter is
    if (!S.held) { lastPos = null; lastOrigin = ""; cand = null; run = 0; }
  }
  const w = e.observed[0]?.word;
  // (while the follow is stopped, or the reading is outside the wird, the chip says where to go on from, and the engine's
  // guess of a place does not take that away: from its 3.0.0 it gives one for any sound)
  const say = (t: string) => { if (!S.held && !outsideWird) $("live-txt").textContent = t; };
  if (!w || e.state === "lost" || e.state === "acquiring") { say(ST[e.state] ?? ""); return; }
  const id = ayahId(w.surah, w.ayah);
  // A quiz's question is the only place its reading can be: a like phrase elsewhere in the mushaf («وهو الذي ينزّل
  // الغيث» heard for «هو الذي ينزّل على عبده») is not gone to, and its words are not shown as read.
  const examPart = S.exam && !S.goingOn ? S.exam.parts[S.exam.i] ?? null : null;
  if (examPart && e.state === "locked" && !examPart.keys.includes(wkey(w.surah, w.ayah, w.word))) return;
  if (!S.held && !examPart && isBasmala(w) && seamBasmala(id)) { basmalaAt = id; return; }
  // The last word of a page passed over on the way into the next one (the engine reported the next page's first
  // word in its place, or two words at once): the page's end is reached first, so its reading is counted and the
  // page turns, in the wird too, where the next page may not be one to read on into.
  if (e.state === "locked" && lastPos && !S.held && !synth && !examPart) {
    const lp = pageOf(lastPos.id);
    if (advancedFrom !== lp && pageOf(id) === lp + 1) {
      const end = pageEndOf(lp);
      if (ord(lastPos) < ord(end) && unread(lastPos, { id, w: w.word }) <= SKIP_OK) reachEnd(end, e);
    }
    // (the same where today's half ends in the middle of the page)
    const half = todaysHalf(lp);
    if (half && !half.pageEnd && ord(lastPos) < ord(half.end) && ord({ id, w: w.word }) > ord(half.end) && unread(lastPos, { id, w: w.word }) <= SKIP_OK) reachEnd(half.end, e);
  }
  // A take of the memorization wird stays in the wird: reading on into a page that is not one of today's is not
  // followed (the owner: «ما يخليني أتقدم»). To read elsewhere the microphone is stopped, which ends the wird's take.
  // (7.29: the same for any wird the mushaf is locked to: ورد التثبيت and today's pages of the khatma too, and with
  // التنقّل on as well, which goes only between the wird's own pages)
  const out = outOfWird({ id, w: w.word });
  if (out && e.state !== "locked") { say(ST[e.state] ?? ""); return; } // (a guess, of a place that is not the wird's)
  if (out) {
    // (with الأخطاء off a place outside the wird is left unfollowed quietly, as it always was)
    // Said only when the reading is really elsewhere: a page started over makes the engine run on a word or two past
    // its end into the next page, and going back to the start is not leaving (the owner: «رجعت البداية»).
    outRun++;
    if (!S.held && !plainTake && outRun >= (Date.now() > S.quietUntil ? 4 : 6)) { outsideWird = true; $("live-chip").classList.add("held", "out"); $("live-txt").textContent = `خارج الورد · اقرأ من ${backTo()}`; }
    return;
  }
  if (e.state === "locked") outRun = 0;
  if (e.state === "locked" && typeof e.timeMs === "number") {
    const t = ayahTimes.get(id);
    if (!t) ayahTimes.set(id, [e.timeMs, e.timeMs]); else { t[0] = Math.min(t[0], e.timeMs); t[1] = Math.max(t[1], e.timeMs); }
  }
  // (back in the wird: at a place the engine is sure of)
  if (outsideWird && e.state === "locked") { outsideWird = false; $("live-chip").classList.remove("out"); if (!S.held) $("live-chip").classList.remove("held"); }
  if (e.state !== "locked") {
    const near = lastPos ? Math.abs(id - lastPos.id) <= 1 : pageOf(id) === mushaf.page;
    if (!near || !(run >= SETTLED || goodGuess(e))) { say(ST[e.state] ?? ""); return; }
  }
  // the engine's first lock is somewhere else altogether than the guess shown before it: the guess was wrong, and
  // its words were not read
  if (e.state === "locked") {
    if (unsure?.length && lastPos && pageOf(id) !== pageOf(lastPos.id) && Math.abs(ord({ id, w: w.word }) - ord(lastPos)) > 30) {
      takeBack(unsure); blindDirty();
      lastPos = null; lastOrigin = ""; cand = null; run = 0;
    }
    // (7.55: the lock tells where the reading began: what a guess had shown outside it was not read, and the words
    // read before the guess are shown with it)
    else if (unsure?.length && lastPos) {
      const o = e.observed[0]?.span?.start;
      if (o) {
        const from = { id: ayahId(o.surah, o.ayah), w: o.word };
        const inIt = new Set(ord(from) <= ord({ id, w: w.word }) ? wordsBetween(from, { id, w: w.word }) : []);
        const gone = unsure.filter((k) => !inIt.has(k));
        if (inIt.size) { if (gone.length) { takeBack(gone); blindDirty(); } lastPos = null; lastOrigin = ""; cand = null; run = 0; }
      }
    }
    unsure = null;
  }
  // ---- stay where the reciter should be: a forgotten ayah or a move elsewhere stops the follow ----
  const here = { id, w: w.word };
  if (e.state === "locked") for (const o of omitted.values()) if (ord(here) <= ord(o)) o.back = true;
  if (e.state === "locked" && !synth) engAt = here;
  // the engine tells where its evidence for this place begins. When it has begun anew (`since`: where it began
  // before) at the anchor, or a few words after it, the reciter read on from there and the engine only caught up
  // late: the words from there on were read, not skipped. (Evidence that has not begun anew proves nothing: the
  // engine keeps following through a few skipped words.)
  const sp = e.state === "locked" ? e.observed[0]?.span?.start : undefined;
  const origin = sp ? { id: ayahId(sp.surah, sp.ayah), w: sp.word } : null;
  const okey = origin ? `${origin.id}:${origin.w}` : "";
  const readOn = (a: Pos, limit: number, since: string, slack = SKIP_OK) => !!origin && okey !== since && ord(here) > ord(a) && ord(here) - ord(a) <= limit
    && (ord(origin) <= ord(a) + 1 || unread(a, origin, true) <= slack);
  const fresh = !!okey && okey !== (S.held ? S.held.origin : lastOrigin);
  let caughtUp = false, released = false;
  let arrived: Pos | null = null; // followed to another place: the word that first showed it
  // التنقّل: the reading is followed wherever it goes (never in a quiz, whose place is always kept)
  const follow = roam();
  if (S.held && follow) unhold(true); // (التنقّل was turned on mid-take: the reciter meant to be where they are)
  if (S.held) {
    // Back at the stop: a word near it, or evidence that began there after the stop (not the far place they were
    // stopped in). The engine needs a few words to find a place again, so evidence that begins a little after the
    // word waited for is the reciter back at it (the owner: «يرجع للموضع وما يلقطه»): 67:3 read again from its start
    // was found at its seventh word, with evidence from the fifth, and the stop stayed until the take's end.
    // (stopped for a word left out: a place a few words past it is where the reading was when it was stopped, not a return)
    let near = nearAnchor(S.held.at, here, fresh) && !(S.heldBy && ord(here) > ord(S.held.at) + 1);
    caughtUp = !near && readOn(S.held.at, 40, S.held.origin, RETURN_OK);
    const h = S.held;
    if (h.to && synth) near = true; // (its own ear heard him back)
    else if (h.to && h.near && (near || caughtUp)) {
      // Stopped by the app's own ear, seconds before the engine has seen that the reading is elsewhere: the engine goes on
      // saying it is here, and when it does see it, begins anew where the reading went on. Neither is a return. A return:
      // new evidence from here, or three words here one after another; and nothing where the other ear hears him.
      const there = earWell && !!earPos && Date.now() - earT < 2500 && ord(earPos) >= ord(h.to);
      const on = !!origin && okey !== h.origin && ord(origin) >= ord(h.to) - 1;
      if (ord(here) > h.near.last) h.near.n++; else if (ord(here) < h.near.last) h.near.n = 1;
      h.near.last = ord(here);
      const anew = !!origin && okey !== h.origin && !on;
      if (there || on || (e.timeMs ?? 0) < (h.ms ?? 0) || !(anew || h.near.n >= 3)) { near = caughtUp = false; if (ord(here) <= ord(h.at) + 1) return; }
    }
    if (!caughtUp && !near) {
      let goOn = false;
      if (e.state === "locked") {
        if (S.heldBy && ord(here) > ord(S.held.at) + 1 && ord(here) - ord(S.held.at) <= 40) { if (!heardAt || ord(here) > ord(heardAt)) insisted++; goOn = insisted >= INSIST && !S.held.long; }
        heardAt = here;
        if (!goOn) stillWrong();
      }
      if (!goOn) return;
    }
    unhold(false); released = true;
    document.querySelectorAll("#toast .t.act").forEach((t) => t.remove()); // the stop's message has had its answer
  } else if (lastPos && run >= (examPart ? 2 : SETTLED) && e.state === "locked" && !(repeatPage && Date.now() < S.quietUntil)) {
    // (a quiz's question says where the reading is from its first words: its place is fixed after three of them)
    // Back in an earlier ayah (where going back to repeat is allowed): followed only once three words in a row
    // are heard there. One or two can be a like phrase said in place of this one («لا يعلمون» for «لا يؤمنون» took
    // the page back to the ayah that has it), or the engine's own slip.
    if (here.id < lastPos.id && ord(lastPos) - ord(here) > 6 && nearAnchor(lastPos, here, fresh)) {
      if (backCand && ord(here) > ord(backCand.last) && ord(here) - ord(backCand.last) <= 2) { backCand.last = here; backCand.n++; }
      else if (!backCand || ord(here) !== ord(backCand.last)) backCand = { last: here, n: 1 };
      if (backCand.n < 3) return;
      backCand = null;
    } else if (backCand) {
      // the reading went on from where it was: the word left unheard there was said as the other place has it
      const heard = backCand.last; backCand = null;
      const missed = ord(here) - ord(lastPos) >= 2 && ord(here) - ord(lastPos) <= 4 ? [...wordsBetween(lastPos, here)].slice(1, -1) : [];
      const txt = (p: Pos) => ayahAt(p.id).w[p.w - 1] ?? "";
      const k = missed.find((x) => { const [a, b, c] = unkey(x); return (ayahOr(ayahId(a, b))?.w[c - 1] ?? "") !== txt(heard) && !mushaf.marks.has(x); });
      if (k && settings.showMistakes && !plainTake) {
        const [a, b, c] = unkey(k);
        extra.set(k, mistakeOf(k, "wrong_word")); mushaf.setMark(k, "wrong_word"); liveCount();
        if (settings.vibrate) navigator.vibrate?.(25);
        toast(`${CLASS_AR.wrong_word ?? "خطأ"}: <b class="qw">${esc(ayahOr(ayahId(a, b))?.w[c - 1] ?? "")}</b>`, "", 2400);
        noteSimilar(lastPos, heard);
      }
    }
    // once settled, the reciter stays in this place until the microphone is stopped: never follow a move
    const kind = jumpKind(lastPos, here, fresh);
    // The reciter went back to read some words again (or the engine heard a like phrase earlier on the page for a
    // moment) and is now where they had reached: every word between was already read in this take, so nothing is
    // skipped. (Found with a reciter who repeats phrases: «وأنّ الذين آمنوا» in 47:3 was heard for a moment as
    // «والذين آمنوا» of 47:2, and going on was then called a forgotten ayah.)
    const gapW = ord(here) - ord(lastPos);
    const reread = kind === "forgot" && gapW <= 78 && [...wordsBetween(lastPos, here)].slice(1, -1).every((k) => mushaf.said.has(k) || waiting(k));
    if (kind && !synth && earHere()) { cand = null; return; }
    if (kind && (reread || (kind === "forgot" && (earHas(lastPos, here) || notHeard(posAt(lastPos, 1)))) || readOn(lastPos, 12, lastOrigin))) caughtUp = true;
    else if (kind) {
      // a far place heard once can be the engine's own mistake: a second word there confirms the move
      if (!(cand && ord(here) !== ord(cand) && nearAnchor(cand, here))) { cand = here; return; }
      const first = cand;
      cand = null;
      // only the first word or two of an ayah were "heard" and then another place: they were the engine's early guess, not read
      const early = !plainTake && earlyOnly(lastPos) && here.id !== lastPos.id && ayahOr(lastPos.id - 1);
      if (early) takeBack([...wordsBetween({ id: lastPos.id, w: 1 }, lastPos)]);
      // beyond half a page from where the reciter is (either way): another place altogether
      const far = Math.abs(gapW) > reach(lastPos);
      if (plainTake && !far && gapW > 0) {
        // الأخطاء off: a little further on, the reading is gone along with, and what it passed over was read, faster
        // than the engine heard it (the wird's page still counts as read to its end)
        caughtUp = true;
      } else if (follow) {
        // التنقّل: say where it went, and carry on from there; nothing is counted for what lies between
        if (kind === "moved" && !plainTake) noteSimilar(lastPos, here);
        if (far && !plainTake) toast(`انتقلت إلى ${surahName(w.surah)} · آية ${arNum(w.ayah)}`, "", 1800);
        arrived = first;
      } else {
        // The reading left its place: the follow stays at the word waited for, which is not given away, until it is
        // read (the owner: «يوقف لين أقرأ الصح»). Counted once, as a mistake of that place, when الأخطاء is on.
        if (kind === "moved" && !plainTake) noteSimilar(lastPos, here);
        hold(far ? "moved" : "forgot", here, early ? back(lastPos, lastPos.w) : lastPos, okey, far);
        return;
      }
    }
    cand = null;
  }
  $("live-txt").textContent = hidePlace() ? "يتابع تلاوتك…" : `${surahName(w.surah)} · آية ${arNum(w.ayah)}`;
  const p = pageOf(id);
  if (repeatPage && p !== repeatPage && Date.now() < S.quietUntil) return;
  // after we turn the page at its last word, the engine may still report that word: don't flip back for it
  const justLeft = p === advancedFrom && mushaf.page === advancedFrom + 1;
  // (a reciter looking at another page is not pulled back while a finger is on it, nor for a moment after)
  if (settings.follow && p !== mushaf.page && !justLeft && !touchHold.on()) mushaf.go(p);
  const cur = { id, w: w.word };
  let fill: string[] = [wkey(w.surah, w.ayah, w.word)];
  if (!lastPos) {
    // the first place heard: what the engine's evidence covers. (7.55: it was filled from the ayah's start, whatever
    // the reader began at: beginning in the middle of an ayah showed all of it before him. The evidence begins at the
    // very word the reading began at, in 123 of 124 recordings. What came before the microphone was ready is taken as
    // read: a first word alone, which its opening can cut, and up to the ayah's first dozen for one who was already
    // reading as it opened)
    const sp0 = e.observed[0]?.span?.start, o0 = origin ?? (sp0 ? { id: ayahId(sp0.surah, sp0.ayah), w: sp0.word } : null);
    const from = o0 && ord(o0) <= ord(cur) && ord(cur) - ord(o0) <= 60 ? (o0.w === 2 || (o0.w <= 12 && begunBefore()) ? { id: o0.id, w: 1 } : o0) : { id, w: 1 };
    fill = [...wordsBetween(basmalaAt && id === basmalaAt + 1 ? basmalaFrom(basmalaAt) : from, cur)];
  } else if (arrived) {
    // the word that first showed the new place was read too; what lies between the old place and it was not
    if (ord(arrived) > ord(lastPos)) jumps.push({ from: lastPos, to: arrived });
    if (ord(arrived) <= ord(cur)) fill = [...wordsBetween(arrived, cur)];
    // (the reading went on from a basmala taken for one said between surahs: it was the ayah itself)
    if (basmalaAt && arrived.id === basmalaAt + 1) fill = [...wordsBetween(basmalaFrom(basmalaAt), cur)];
  } else if (id > lastPos.id || (id === lastPos.id && w.word >= lastPos.w)) {
    // a place the engine has just found anew: its evidence begins at `origin`, and the words from there were read
    const anew = fresh && origin && ord(origin) > ord(lastPos) && ord(origin) <= ord(cur) ? origin : null;
    // (with الأخطاء off, from the old place: the engine lost fast reading, it was not skipped; and back at a stop,
    // from the word waited for: the engine found the place a few words late)
    const whole = released || (plainTake && ord(cur) - ord(lastPos) <= reach(lastPos));
    const gap = [...wordsBetween(whole ? lastPos : anew ?? lastPos, cur)];
    // (7.55: a word the engine did not report on the way is not shown as read. One alone was, until now. In 62 correct
    // recordings there was none, and in the others each stood at a word left out or said otherwise, or beside it: it
    // was shown to a reader who had not read it)
    // (but between two surahs: after the basmala a surah's first word, «حمٓ» above all, is passed over at times)
    const seam = gap.length === 3 && ayahAt(lastPos.id).s !== ayahAt(id).s;
    if (anew || caughtUp || gap.length <= 2 || seam || whole) fill = gap;
    // words left out between the old place and where the reading goes on: remembered, to show them if the engine says they were skipped
    const to = anew ?? cur;
    if (ord(to) - ord(lastPos) > (caughtUp ? 99 : 1)) jumps.push({ from: lastPos, to });
  }
  // A quiz: every word of the question passed over is a mistake of its own (the owner: «يحسب المتجاوز كله خطأ»),
  // shown in its place; one read after all (the reciter went back for it) is a mistake no longer.
  if (examPart && settings.showMistakes) {
    for (const k of fill) if (!stopKeys.has(k) && extra.get(k)?.cls === "skipped_passage" && mushaf.marks.get(k) === "skipped_passage") { extra.delete(k); mushaf.setMark(k, null); }
    if (lastPos && ord(cur) > ord(lastPos)) {
      const over = [...wordsBetween(lastPos, cur)].slice(1, -1).filter((k) => !fill.includes(k) && !mushaf.said.has(k) && !mushaf.marks.has(k) && !dismissed.has(k) && examPart.keys.includes(k));
      // (one word too: the owner wants every word passed over marked at once, not shown as «…»; read after all, it goes)
      for (const k of over) { extra.set(k, mistakeOf(k, "skipped_passage")); mushaf.setMark(k, "skipped_passage"); }
      if (over.length) { liveCount(); if (settings.vibrate) navigator.vibrate?.(70); setTimeout(syncSeg, 0); }
    }
  }
  basmalaAt = 0;
  const waits = (!examPart || (settings.veil && (!!pend || suspectedNear(cur)))) && !plainTake && settings.showMistakes && !follow && !released && !caughtUp && !arrived && !!lastPos && run >= SETTLED
    && (!!pend || ord(cur) - ord(lastPos) >= 2 || suspectedNear(cur));
  const step = lastPos ? ord(cur) - ord(lastPos) : 0, ck = wkey(w.surah, w.ayah, w.word);
  // (at the end of a page, or of what is being read, nothing comes after the word: it shows at once)
  const last = ord(cur) === ord(pageEndOf(p)) || (!!examPart && ord(cur) >= ord(examPart.end)) || (liveKind === "talqin" && !!S.talqin && ord(cur) >= ord(S.talqin.end))
    || (liveKind === "hifz" && !examPart && (() => { const d = drillOf(p), g = wirdSegment(p); return (!!d && d.step.keys[d.step.keys.length - 1] === ck) || (!!g && ord(cur) >= ord(g.end)); })());
  const hides = settings.veil && !plainTake && settings.showMistakes && !follow && !synth && !last, keep = hides && !released && !caughtUp && !arrived;
  let quiet = waits; // (nothing of this word is shown yet)
  if (hides && !lastPos) { fill.forEach(letGo); quiet = true; } // (the engine's suspicion of a word in what it heard first comes with it)
  else if (keep && step === 0 && waiting(ck)) quiet = true; // (the same word reported again)
  else if (hides && !keep && step > 1) {
    // (back at a stop, or found again after a while: what lies between was not reported word by word, and what the
    // engine suspects of it comes a moment later)
    if (tail) { const k = tail; tail = null; (pend ??= []).push(k); }
    (pend ??= []).push(...fill.filter((k) => !pend?.includes(k))); if (!pendT) pendT = setTimeout(pendTick, 600);
    quiet = true;
  }
  else if (waits) {
    if (tail) { const k = tail; tail = null; (pend ??= []).push(k); }
    (pend ??= []).push(...fill.filter((k) => !pend?.includes(k))); if (!pendT) pendT = setTimeout(pendTick, 600);
  } else if (keep && step === 1) {
    const was = tail; tail = null;
    if (was) letGo(was);
    const now = fill.filter((k) => k !== ck && k !== was && !late.has(k));
    if (now.length) mushaf.markSaid(now);
    tail = ck; tailAt = Date.now(); if (!tailT) tailT = window.setInterval(tailTick, 90);
    quiet = true;
  } else { flushPend(); mushaf.markSaid(fill); }
  if (unsure) unsure.push(...fill);
  // words of a skipped stretch that are read after all (the reciter went back for them) are no longer skipped
  for (const ks of skipSpans.values()) for (const k of fill) if (k !== ks[0] && mushaf.marks.get(k) === "skipped_passage" && ks.includes(k)) mushaf.setMark(k, null);
  blindDirty();
  if (!quiet) mushaf.setCurrent(ck);
  if (!lastPos || lastPos.id !== cur.id || lastPos.w !== cur.w) lastMoveAt = Date.now();
  // words read in a row from where the reciter started; a wrong first lock is not the place to hold them to
  run = lastPos && (caughtUp || released || nearAnchor(lastPos, cur)) ? run + Math.max(0, ord(cur) - ord(lastPos)) : 0;
  const was = lastPos;
  lastPos = cur;
  if (typeof e.timeMs === "number" && !synth) lastPosMs = e.timeMs;
  if (okey) lastOrigin = okey;
  // (after the origin is noted: the stop remembers it, and the same evidence heard again is not a return)
  stopForOmitted();
  if (S.held) return;
  // reached the last word of the page
  // (just after a repetition restarts, the engine can still echo the old last word: that is not a new pass)
  const echo = repeatPage === p && Date.now() < S.quietUntil;
  // The memorization wird runs only in a take started from it («ابدأ» in ورد الحفظ): ordinary reciting on the same
  // page is not turned into its halves, parts or repetitions.
  const seg = liveKind === "hifz" ? wirdSegment(p) : null;
  if (e.state === "locked" && !synth && !(S.exam && !S.goingOn)) {
    // (the end that comes next: of the part being learnt, of today's half, or of the page)
    const d0 = liveKind === "hifz" ? drillOf(p) : null;
    const dEnd = d0 ? (() => { const k = unkey(itemAt(d0.step.keys, d0.step.keys.length - 1)); return { id: ayahId(k[0], k[1]), w: k[2] }; })() : null;
    const tq0 = liveKind === "talqin" ? S.talqin : null;
    const ends: [Pos, () => boolean][] = tq0 ? [[tq0.end, () => S.talqin !== tq0 || tq0.passed]] : dEnd ? [[dEnd, () => !drillOf(p) || drillPassed === `${p}:${d0!.at.s}:${d0!.at.n}`]]
      : [...(seg && !seg.pageEnd ? [[seg.end, () => segPassed === `${p}`] as [Pos, () => boolean]] : []), [pageEndOf(p), () => advancedFrom === p]];
    const hit = ends.find(([x, done]) => ord(x) - ord(cur) >= 1 && ord(x) - ord(cur) <= 2 && !done());
    if (hit) armEnd(cur, hit[0], e, hit[1]);
  }
  // (a word that waits a moment to be shown was read)
  const covered = (keys: string[]) => keys.filter((k) => mushaf.said.has(k) || waiting(k)).length / Math.max(1, keys.length);
  const stayInWird = (pg: number) => !S.exam && !S.meQuiz && (S.wird ? pg >= TOTAL_PAGES || lockedOut(pg + 1) : liveKind === "hifz" && (pg >= TOTAL_PAGES || !inWird(pg + 1)));
  const restartWith = (keys: string[]) => setTimeout(() => { if (!live) return; dropWaiting(); clearEar(); mushaf.toStart(p, keys[0]); mushaf.unsay(keys); keys.forEach((k) => { mushaf.setMark(k, null); baseMarks.delete(k); }); lastPos = null; backCand = null; lastOrigin = ""; unsure = []; S.held = null; S.heldBy = ""; stops = []; cand = null; run = 0; advancedFrom = 0; segPassed = drillPassed = ""; $("live-chip").classList.remove("held"); mushaf.setCurrent(null); S.quietUntil = Date.now() + 6000; blindDirty(); }, 900);
  // the review quiz: the question's last word reached
  if (S.exam && !S.goingOn) {
    const pt = S.exam.parts[S.exam.i], e0 = S.exam, i0 = S.exam.i;
    clearTimeout(examEndT);
    if (pt && covered(pt.keys) >= 0.6) {
      if (ord(cur) >= ord(pt.end)) examStep();
      // (the engine can be waiting for a word after the last one to confirm it: at the word before the end, a few
      // seconds with nothing more heard end the part)
      else if (ord(pt.end) - ord(cur) <= 1) examEndT = window.setTimeout(() => { if (live && S.exam === e0 && e0.i === i0 && !S.goingOn) examStep(); }, 3500);
    }
    return;
  }
  // التلقين (ui/talqin.ts): the stretch repeated after the reciter was read to its end
  if (liveKind === "talqin" && S.talqin) {
    const tq = S.talqin;
    if (!tq.passed && Date.now() >= S.quietUntil && ord(cur) >= ord(tq.end)) {
      tq.passed = true;
      if (covered(tq.keys) < 0.6) { toast("لم أسمعه كاملاً، أعده", "", 2400); setTimeout(() => {
        if (S.talqin !== tq || !live) return;
        // (read again from its start: the engine begins again there, as at each repetition (ui/talqin.ts); it does not
        // follow a reading that goes back, and until 7.37 this one was left to it)
        const l = live, [fs, fa] = unkey(itemAt(tq.keys, 0)), [ls, la] = unkey(itemAt(tq.keys, tq.keys.length - 1));
        void l.reanchor(declared(ayahId(fs, fa), ayahId(ls, la))).then(() => {
          if (S.talqin !== tq || live !== l) return;
          restartKeys(tq.keys, pageOf(ayahId(fs, fa))); tq.passed = false;
        });
      }, 900); }
      else tq.onEnd();
      return;
    }
    if (tq.passed) return; // (the reciter is reading, or the next stretch is being set: nothing counts)
  }
  // a new page learnt part by part (ربط / تلقين): only the parts count until they are all done
  const dr = liveKind === "hifz" ? drillOf(p) : null;
  if (dr) {
    const step = dr.step;
    const endK = unkey(itemAt(step.keys, step.keys.length - 1));
    const end = { id: ayahId(endK[0], endK[1]), w: endK[2] };
    const tag = `${p}:${dr.at.s}:${dr.at.n}`;
    if (!echo && ord(cur) >= ord(end) && drillPassed !== tag) {
      drillPassed = tag;
      repeatPage = p;
      if (covered(step.keys) < 0.6) { toast(`لم أسمع ${step.label} كاملاً، أعده`, "", 2600); restartWith(step.keys); return; }
      const n = dr.at.n + 1;
      if (n < step.times) {
        drillSave(p, dr.at.s, n);
        restartWith(step.keys);
        syncSeg();
        drillCue(dr.steps, dr.at.s, true, true);
        return;
      }
      const nx = dr.at.s + 1;
      drillSave(p, nx, 0);
      if (settings.vibrate) navigator.vibrate?.(30);
      if (nx >= dr.steps.length) {
        // every part done: now the page as a whole, counted as its repetitions
        toast(`أتممت المقاطع ✓<br><small>الآن الصفحة كاملة، تُحسب تكراراتها</small>`, "", 3600);
        restartWith(seg ? seg.keys : mushaf.pageWordKeys(p));
        syncSeg();
        return;
      }
      const next = itemAt(dr.steps, nx);
      // the next part goes straight on from here, or goes back to join the parts read so far
      const keyOrd = (k: string) => { const [a, b, c] = unkey(k); return ord({ id: ayahId(a, b), w: c }); };
      const goesOn = keyOrd(itemAt(next.keys, 0)) > keyOrd(itemAt(step.keys, step.keys.length - 1));
      if (!goesOn) restartWith(next.keys);
      else S.quietUntil = Date.now() + 1500;
      syncSeg();
      drillCue(dr.steps, nx, !goesOn);
    }
    return;
  }
  // today's first half ends mid-page: count it there
  // (reached, or passed by a word or two the engine reported in its place)
  if (seg && !seg.pageEnd && !echo && ord(cur) >= ord(seg.end) && ord(cur) - ord(seg.end) <= SKIP_OK && (ord(cur) === ord(seg.end) || (!!was && ord(was) < ord(seg.end))) && segPassed !== `${p}`) {
    segPassed = `${p}`;
    const pass = covered(seg.keys) >= 0.6 ? onPagePass(p, seg.half) : null;
    if (pass?.again) { repeatPage = p; restartWith(seg.keys); }
    else if (!pass && covered(seg.keys) < 0.6) { repeatPage = p; toast("لم أسمع النصف كاملاً، أعده ليُحسب", "", 2600); restartWith(seg.keys); } // (the first time too: until 7.38 it was not counted and nothing said so)
    else if (pass) repeatPage = 0;
  }
  if (advancedFrom !== p && !echo && id === pageRange(p)[1] && w.word === ayahAt(id).w.length) {
    advancedFrom = p;
    khatmReached(p);
    // the page end counts for whole pages and for the second half; after the first half it only turns the page
    const counts = !seg || seg.pageEnd;
    const keys = seg?.pageEnd ? seg.keys : mushaf.pageWordKeys(p);
    const pass = counts && covered(keys) >= 0.6 ? onPagePass(p, seg?.half) : null;
    const restart = () => restartWith(keys);
    if (!pass?.again && S.leaving === p) { /* the take ends here, or goes to another page of the wird: see `wirdNext`, `khatmReached` */ }
    else if (pass?.again) {
      // more repetitions to go: stay on this page and hide it again for the next pass
      repeatPage = p;
      restart();
    } else if (!pass && counts && repeatPage === p) {
      // in the middle of repeating this page but most of it was not heard: don't count it, don't leave it
      toast("لم أسمع الصفحة كاملة، أعدها لتُحسب", "", 2600);
      restart();
    } else if (pass) {
      repeatPage = 0;
      if (stayInWird(p)) { repeatPage = p; restart(); }
      else if (settings.follow && p < TOTAL_PAGES) turnPage(p);
    } else if (stayInWird(p)) {
      // the next page is not of today's wird: the reading starts this page again instead of going on
      repeatPage = p; restart();
    } else if (settings.follow && p < TOTAL_PAGES) {
      // turn to the next page so its first ayah is in front of you before you need it
      turnPage(p);
    }
  }
}
/** The page turns to the next one once its last word is read: not under the reciter's finger (it waits until the
 *  page is let go), and it is looked at again after, in case the turn did not take. */
function turnPage(p: number) {
  const l0 = live;
  let tries = 0;
  const go = () => {
    if (!live || live !== l0 || advancedFrom !== p || mushaf.page !== p) return;
    if (touchHold.on()) return void setTimeout(go, 400);
    mushaf.go(p + 1);
    if (++tries < 3) setTimeout(go, 1500);
  };
  setTimeout(go, 900);
}
/** the reciter read on out of today's wird in a take started from it: said on the chip until they are back */
let outsideWird = false, outRun = 0;
let wirdSet: { t: number; set: Set<number> } | null = null;
/** today's half of a page of الجديد, in a take of ورد الحفظ that is reading it */
const todaysHalf = (pg: number) => (liveKind === "hifz" && (!S.wird || (S.wird.kind === "hifz" && (S.wird.part ?? "new") === "new")) ? wirdSegment(pg) : null);
/** the page a wird's take is on: where the reading is, or, before it is found (a take begun, a page started over), the one in view */
const wirdPage = () => (lastPos ? pageOf(lastPos.id) : mushaf.page);
/**
 * Is this place out of what a take started from a wird reads now? (7.59, the owner: «ما أريد أخرج… أقدر أقرأ من نصف الصفحة
 * اللي أنا فيها», «كل الأوراد… إذا فتحت من صفحة الورد وجالس أقرأ منها لا تخليني أطلع من الصفحة») Out: a page that is not
 * the wird's; the other half of today's page; and another page of the wird, while the page in hand is not read to its
 * end: after a repetition the page starts over, and one who read on was followed into the next. To take another page of
 * the wird first, the page is turned to it by hand. A page read to its end goes on to the next as ever, and a step back
 * over the page's edge, to join its first ayah to the one before, is still followed. (A move elsewhere from the middle
 * of a page, with التنقّل off, stops the follow with its own message.)
 */
export function outOfWird(at: Pos): boolean {
  if (S.exam || S.meQuiz || !live) return false;
  const pg = pageOf(at.id);
  if (S.wird ? lockedOut(pg) : liveKind === "hifz" && !inWird(pg)) return true;
  if (!S.wird && liveKind !== "hifz") return false;
  const on = wirdPage();
  if (pg !== on && pg !== mushaf.page && (lastPos ? roam() && Math.abs(ord(at) - ord(lastPos)) > reach(lastPos) : true)) return true;
  const half = todaysHalf(pg);
  if (!half) return false;
  const o = ord(at), k = unkey(itemAt(half.keys, 0));
  return o < ord({ id: ayahId(k[0], k[1]), w: k[2] }) || o > ord(half.end);
}
/** where the wird's reading is to go on from: the ayah it is in, or the beginning of its page, or of today's half */
function backTo() {
  const pg = wirdPage(), half = todaysHalf(pg), done = lastPos && ord(lastPos) >= ord(half?.end ?? pageEndOf(pg)); // (read to its end: it starts over)
  const k = lastPos && !done ? null : unkey(itemAt(half?.keys ?? mushaf.pageWordKeys(pg), 0));
  const a = k ? { s: k[0], a: k[1] } : ayahAt(lastPos!.id);
  return `${surahName(a.s)} آية ${arNum(a.a)}`;
}
/** is this page one of today's memorization wird (new, held back, الجوار, المراجعة, or one sent back to be read)? */
export function inWird(pg: number) {
  if (!wirdSet || Date.now() - wirdSet.t > 4000) {
    const pl = ensureDay(loadPlan()), d = pl.day;
    wirdSet = { t: Date.now(), set: new Set(d && pl.enabled ? [...d.newPages, ...(d.heldPages ?? []), ...nearPages(pl), ...d.farPages, ...mustRead(pl)] : []) };
  }
  return !wirdSet.set.size || wirdSet.set.has(pg);
}
/** Today's half page of الجديد on page p, if any: its words and where it ends. */
export type Seg = { keys: string[]; end: { id: number; w: number }; pageEnd: boolean; half: 1 | 2 };
export function wirdSegment(p: number): Seg | null {
  const plan = ensureDay(loadPlan());
  const d = plan.day;
  if (!plan.enabled || !d || !d.half || d.newPages[0] !== p) return null;
  const sp = pageSplit(p);
  if (!sp) return null;
  const all = mushaf.pageWordKeys(p);
  const cut = all.indexOf(wkey(ayahAt(sp.id).s, ayahAt(sp.id).a, sp.w)) + 1;
  const [, to] = pageRange(p);
  return d.half === 1
    ? { keys: all.slice(0, cut), end: sp, pageEnd: false, half: 1 }
    : { keys: all.slice(cut), end: { id: to, w: ayahAt(to).w.length }, pageEnd: true, half: 2 };
}
/** show where today's half page stops */
/** The part to recite now is coloured on the page, with one fixed line saying so: easier to follow by eye than a
 * mark at its end and passing messages. (While reciting only: a page being browsed is left as it is.) */
/** the follow starts afresh on these words (a stretch read again): they are no longer read, their marks go, and the
 *  mushaf shows their page */
export function restartKeys(keys: string[], pg: number, quiet = 1500) {
  if (!live) return;
  dropWaiting(); clearEar();
  if (mushaf.page !== pg) mushaf.go(pg, false); else mushaf.toStart(pg, keys[0]);
  mushaf.unsay(keys); keys.forEach((k) => { mushaf.setMark(k, null); baseMarks.delete(k); });
  lastPos = null; backCand = null; lastOrigin = ""; unsure = []; S.held = null; S.heldBy = ""; stops = []; cand = null; run = 0; advancedFrom = 0; segPassed = drillPassed = "";
  $("live-chip").classList.remove("held"); mushaf.setCurrent(null); S.quietUntil = Date.now() + quiet; blindDirty();
}
export function syncSeg() {
  if (!mushaf) return;
  mushaf.setSegEnd(null);
  const cue = $("cue");
  // (التلقين, the reader's turn: «أعد السماع» is there)
  document.body.classList.toggle("tq-turn", !!S.talqin && !!live && liveKind === "talqin" && !S.talqin.passed && !!S.talqin.again);
  document.body.classList.toggle("tq-on", !!S.talqin && !!live && liveKind === "talqin");
  if (S.talqin && live && liveKind === "talqin") { mushaf.setPart(S.talqin.keys); cue.classList.remove("big"); cue.innerHTML = S.talqin.cue; cue.hidden = false; return; }
  const on = !!live && !plainTake && liveKind === "hifz";
  const dr = on ? drillOf(mushaf.page) : null;
  const s = on && !dr ? wirdSegment(mushaf.page) : null;
  cue.classList.toggle("big", (!!S.exam || S.meQuiz) && !!live);
  if (S.meQuiz && live && S.meCue) { mushaf.setPart(null); cue.innerHTML = S.meCue; cue.hidden = false; return; }
  if (S.exam && live) {
    const pt = partNow(S.exam);
    mushaf.setPart(null);
    const n = new Set([...S.exam.errs, ...takeKeys((k) => pt.keys.includes(k))]).size;
    cue.innerHTML = `<b>${S.exam.parts.length > 1 ? `${S.exam.title} · السؤال ${arNum(S.exam.i + 1)} من ${arNum(S.exam.parts.length)}` : S.exam.title}</b><span>${S.exam.quiz && pt.ctx ? `بعد قوله: «<span class="qtxt">${esc(pt.ctx)}</span>»<br>` : ""}ابدأ من «<span class="qtxt">${esc(pt.say)}</span>»${pt.sura ? ` من سورة ${pt.sura}` : ""} ${pt.to}</span><small>غيباً · الأخطاء ${arNum(n)} · الحد ${arNum(S.exam.max)}</small><small class="cue-tip">خطأ فات التطبيق؟ اضغط مطوّلاً على الكلمة</small>`;
    cue.hidden = false; return;
  }
  if (on && S.cueSay && !dr && !wirdSegment(mushaf.page)) {
    mushaf.setPart(null);
    cue.innerHTML = `<b>${S.cueSay.replace("الجزء الملوّن", "الصفحة")}</b>`;
    cue.hidden = false; return;
  }
  if (dr) {
    const st = dr.step;
    mushaf.setPart(st.keys);
    cue.innerHTML = `<b>${S.cueSay ?? "اقرأ الجزء الملوّن"}</b><small>${st.label}${st.times > 1 ? ` · ${arNum(Math.min(dr.at.n + 1, st.times))} من ${arNum(st.times)}` : ""}</small>`;
  } else if (s) {
    mushaf.setPart(s.keys);
    cue.innerHTML = `<b>اقرأ النصف الملوّن</b><small>${s.half === 1 ? "النصف الأول" : "النصف الثاني"}</small>`;
  } else {
    mushaf.setPart(null);
    const info = live && !plainTake ? readCue(mushaf.page) : null;
    if (info) { cue.innerHTML = info; cue.hidden = false; return; }
  }
  cue.hidden = !dr && !s;
}
/** in a take started from a wird: which page of it this is, where it begins, and how many times it was read */
export function readCue(p: number): string | null {
  const from = mushaf.pageWordKeys(p).slice(0, 2).map((k) => { const [s2, a2, w2] = unkey(k); return ayahAt(ayahId(s2, a2)).w[w2 - 1]; }).join(" ")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, "").replace(/\u0671/g, "ا"); // (plain letters: the small line's font has no Quranic marks)
  const line = (name: string, n: number, t: number) => `<b>${name} · صفحة ${arNum(p)}</b><small>من «${esc(from)}» · ${arNum(Math.min(n, t))} من ${arNum(t)}</small>`;
  if (liveKind === "hifz") {
    const pl = loadPlan(), role = pl.enabled && pl.day ? roleOf(pl, p) : null;
    if (role === "new") return line("الجديد", pl.day!.reps[p] ?? 0, target(pl));
    if (role) return line(role === "near" ? "الجوار" : "المراجعة", revCount(pl, p), revTarget(pl, role));
  } else if (liveKind === "thabit") {
    const t = loadThabit(S.wird?.kind === "thabit" ? S.wird.id ?? "" : undefined);
    if (t.enabled && t.day?.pages.includes(p)) return line("التثبيت", t.day.reps[p] ?? 0, t.reps);
  }
  return null;
}
export let segPassed = ""; // the half-page end already counted (until the next repetition starts)
export let drillPassed = ""; // the part's end already counted (until its next repetition: «أعده» asks for the same one again)
export let examEndT = 0;

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  holdDayBy(() => S.exam?.day || S.examDay || (live ? S.takeDay : ""));
  document.addEventListener("visibilitychange", () => {
    clearTimeout(hiddenTimer);
    if (!document.hidden) {
      // back on another day (the app was left open overnight): the reminders, the home-screen widget and the weekly
      // backup follow the new day, as when the app is opened
      // (a wird the mushaf was locked to was yesterday's: the lock ends with its day)
      mushaf.retryFonts();
      if (!live) { dropDraft(); newDay(); }
      return;
    }
    appLeft();
    if (!live) commitPending();
    else keepDraft();
    if (live) hiddenTimer = window.setTimeout(() => { if (document.hidden && live) stopLive(); }, 30000);
  });
  addEventListener("pagehide", () => { commitPending(); keepDraft(); });
  $("mic").onclick = () => {
    if (live) return void stopLive();
    if (stopping) return void toast("لحظة، أُنهي التلاوة السابقة…", "", 1500);
    if (starting) { S.cancelStart = !S.cancelStart; micUI(S.cancelStart ? "idle" : "loading"); return; }
    // (the mushaf locked to a wird: the take is the wird's, from the page in view)
    if (lockedMic()) return;
    // just chose "continue from the last recitation": the engine knows where it picks up (to the end of that surah)
    const r = S.resumeAt && mushaf.page === pageOf(S.resumeAt) ? S.resumeAt : 0;
    S.resumeAt = 0;
    startLive(r ? passageFrom(r) : null);
  };
  // (while a long press is still held: no selection menu of the phone's either)
  document.addEventListener("contextmenu", (e) => { if (document.body.classList.contains("nosel")) e.preventDefault(); }, true);
  document.addEventListener("selectstart", (e) => { if (document.body.classList.contains("nosel")) e.preventDefault(); }, true);
}
