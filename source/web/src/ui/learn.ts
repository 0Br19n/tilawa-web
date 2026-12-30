// Learning a new page by its parts (ربط) or by listening first (تلقين), and going on through a wird's pages.
import { lockDone, syncLock } from "./lock";
import { ensureDay, loadPlan, savePlan, target, needTest, tasmeeOf, hasQuiz, quizOk, mustRead, setMustRead, recordPass, halfName, revTarget, revStyle, revNext } from "../hifz";
import { wirdSegment, syncSeg, live, liveKind, stopLive, stopping, plainTake, checkTake, roam, ignored, seenIds, lastPosMs, surahEnding, repeatPage, lastPos, run, SETTLED, ord, halfOf, back, owed, stops, jumps, wordsBetween, SKIP_OK, hold, omitted, stopForOmitted, inGap, notHeard, earHas, posK, stopped, outOfWird, takeBack, takeBackStop, flushPend, skipSpans, extra, liveCount, dismissed } from "./live";
import { mushaf, player } from "./app";
import { arNum, ayahAt, ayahId, pageOf, ayahOr, itemAt } from "../data";
import { toast, esc, S, $, CLASS_AR } from "./common";
import { readWird, hifzSheet } from "./wird";
import { settings } from "../store";
import { thabitCount } from "./thabit";
import { syncReminder } from "./widget";
import { timesN } from "./shared";
import type { AppChecker } from "../gate";
import { wkey, unkey } from "../mushaf";

// ---------- learning a new page by its parts (ربط) or by listening first (تلقين) ----------
export type DrillStep = { keys: string[]; times: number; listen: boolean; label: string };
/** the parts of today's new page p (or of its half), when the plan learns it part by part and it is not done */
export function drillOf(p: number): { steps: DrillStep[]; at: { s: number; n: number }; step: DrillStep } | null {
  const plan = ensureDay(loadPlan());
  const d = plan.day, how = plan.method ?? "page";
  if (how !== "link" || !plan.enabled || !d || !d.newPages.includes(p) || (d.reps[p] ?? 0) > 0) return null;
  const steps = drillSteps(p, plan);
  const at = d.drill?.[p] ?? { s: 0, n: 0 };
  const step = steps[at.s]; // (the part being learnt now)
  return step ? { steps, at, step } : null;
}
export function drillSteps(p: number, plan: { talqin?: boolean; partReps?: number; joinReps?: number }): DrillStep[] {
  const seg = wirdSegment(p);
  const keys = seg ? seg.keys : mushaf.pageWordKeys(p);
  // parts of whole ayahs, about two lines each (a long ayah is a part of its own)
  const parts: string[][] = [];
  let cur: string[] = [], ay = "";
  for (const k of keys) {
    const a = k.slice(0, k.lastIndexOf(":"));
    if (a !== ay && cur.length >= 18) { parts.push(cur); cur = []; }
    ay = a; cur.push(k);
  }
  const lastPart = parts[parts.length - 1];
  if (cur.length) { if (cur.length < 8 && lastPart) lastPart.push(...cur); else parts.push(cur); }
  if (parts.length < 2) return [];
  const label = (i: number) => `المقطع ${arNum(i + 1)}`;
  const out: DrillStep[] = [];
  parts.forEach((part, i) => {
    out.push({ keys: part, times: plan.partReps ?? 5, listen: !!plan.talqin, label: label(i) });
    // linking: after each part, the parts so far together (the whole page comes after, as its repetitions)
    if ((plan.joinReps ?? 2) > 0 && i > 0 && i < parts.length - 1) out.push({ keys: parts.slice(0, i + 1).flat(), times: plan.joinReps ?? 2, listen: false, label: `المقاطع ${arNum(1)}–${arNum(i + 1)}` });
  });
  return out;
}
export function drillSave(p: number, s: number, n: number) {
  const pl = ensureDay(loadPlan());
  if (!pl.day) return;
  pl.day.drill = { ...(pl.day.drill ?? {}), [p]: { s, n } };
  savePlan(pl);
  syncSeg();
}
/** what to read now: where the part starts and ends; and for تلقين, the part read aloud first */
export async function drillCue(steps: DrillStep[], i: number, back: boolean, heard = false) {
  const s0 = itemAt(steps, i), st = heard ? { ...s0, listen: false } : s0;
  const [fs, fa, fw] = unkey(itemAt(st.keys, 0));
  const first = ayahAt(ayahId(fs, fa)).w.slice(fw - 1, fw + 2).join(" ");
  if (!st.listen) { if (back) toast(`ابدأ من «<span class="qw">${esc(first)}</span>»`, "", 2400); return; }
  // تلقين: the engine hears nothing while the reciter's voice plays, then the reciter repeats it
  const [ls, la] = unkey(itemAt(st.keys, st.keys.length - 1));
  const l = live;
  if (!l) return;
  S.cueSay = "استمع للجزء الملوّن"; syncSeg();
  l.muted = true;
  await new Promise<void>((res) => setTimeout(res, back ? 1100 : 300));
  if (live !== l) { S.cueSay = null; syncSeg(); return; } // (stopped in the meantime: the reciter does not start)
  const said = await listenOnce(ayahId(fs, fa), ayahId(ls, la));
  if (!said && live === l) toast("تعذّر تشغيل صوت القارئ<br><small>كرّر الجزء من المصحف، أو حمّل السورة للاستماع بلا إنترنت</small>", "", 4000);
  S.cueSay = null;
  if (live !== l) { syncSeg(); return; }
  l.muted = false;
  S.quietUntil = Date.now() + 1200;
  S.cueSay = "كرّر الجزء الملوّن"; syncSeg(); S.cueSay = null;
}
/** the reciter reads ayahs from..to once; resolves when it ends (or is stopped): true if his voice was really heard.
 *  (7.32) A sound that never starts (no connection, a line too weak) is given up after a while instead of being waited
 *  for without end. */
export function listenOnce(from: number, to: number, cut?: [number, number]): Promise<boolean> {
  return new Promise((resolve) => {
    const prev = player.onState;
    let begun = false, heard = false, over = false, still = 0, watch = 0;
    const end = () => {
      if (over) return;
      over = true; clearInterval(watch); player.onState = prev; document.body.classList.remove("talqin");
      // (7.67: paused, from a headset or by another app: it is over, and not left there to begin again under the reader)
      if (player.id) player.stop();
      resolve(heard);
    };
    player.onState = (playing, err) => {
      prev(playing, err);
      if (playing) begun = true;
      // (7.67) a call: the reciter stands still and goes on after it. It was taken for his end: the reader's turn came in
      // the middle of the call, and the reciter then read on into the microphone
      else if (player.held === "phone") return;
      else if (begun || err) end();
    };
    document.body.classList.add("talqin");
    player.play(from, to, 1, 1, cut);
    let last = -1;
    watch = window.setInterval(() => {
      const at = player.pos;
      if (at > 0) heard = true;
      // (stopped, by its end or by the take's: also before its sound had begun, where this used to wait for ever, the
      // player hidden by «talqin» from then on)
      if (!player.playing) { if (player.held !== "phone") end(); return; }
      // (the sound stands still: not begun yet, or cut off in the middle)
      still = at === last ? still + 1 : 0; last = at;
      if (still >= 60) { player.stop(); end(); } // (12 seconds)
    }, 200);
  });
}
/** A page of the memorization wird read for its last time: the next page of the same part of the wird comes by itself
 *  (the page after it simply follows; another one is opened), and at the part's end the take ends, with what is left. */
export function wirdNext(p: number, role: "new" | "near" | "far") {
  if (liveKind !== "hifz" || !live) return;
  const plan = ensureDay(loadPlan()), d = plan.day;
  if (!d) return;
  const t = target(plan);
  const left = role === "new" ? d.newPages.filter((x) => (d.reps[x] ?? 0) < t) : [];
  // (المراجعة والجوار: the page after this one that still has readings left; page by page, one begun before comes first)
  const next = role === "new" ? left.find((x) => x > p) ?? left[0] : revNext(plan, role, p);
  if (next === p + 1) return; // it follows by itself: the page turns and the reading goes on
  S.leaving = p;
  const l = live;
  setTimeout(() => {
    if (live !== l) return;
    if (next !== undefined) {
      S.goingOn = true; stopLive();
      const go = () => (stopping ? setTimeout(go, 300) : readWird(ensureDay(loadPlan()), next));
      setTimeout(go, 800);
      return;
    }
    const pl = ensureDay(loadPlan()), name = role === "new" ? "الجديد" : role === "near" ? "الجوار" : "المراجعة";
    const owes = !pl.day ? "" : role === "new" ? (pl.day.newPages.some((x) => needTest(pl, x)) ? "تسميعه" : "")
      : tasmeeOf(pl, role).left.length ? "تسميعه" : hasQuiz(pl, role) && !quizOk(pl, role) ? "اختباره" : "";
    stopLive().then(() => {
      toast(owes ? `أتممت قراءة ${name} ✓<br>بقي <b>${owes} غيباً</b>، من ورد الحفظ` : `أتممت ${name} اليوم ✓`, "", 4200);
      lockDone("hifz"); // (the wird's reading all done: the mushaf is free again; with another part left, it stays locked)
      if ($("sheet").hidden) hifzSheet();
    });
  }, 1600);
}
/** A full pass over a page of today's ورد: count it and tell the reciter. */
export function onPagePass(p: number, half?: 1 | 2): { again: boolean } | null {
  if (S.exam) return null; // a recital from memory is judged by itself, and is not a reading of the wird
  if (plainTake && !checkTake) return null; // reading with الأخطاء off, outside the wird, is not a repetition of what is being memorized
  const plan = loadPlan();
  // Outside a take started from a wird: today's new page is not counted at all, and a page of الجوار, المراجعة or
  // التثبيت read to its end is counted quietly, without being started over for its next time.
  const inWird = liveKind === "hifz" || liveKind === "thabit";
  const isNew = plan.enabled && !!ensureDay(plan).day?.newPages.includes(p);
  // (a page sent back by a failed recital: this reading of it with the mushaf is its review)
  if (plan.enabled && mustRead(plan).includes(p) && !settings.veil) setMustRead(plan, [p], false);
  const r: ReturnType<typeof recordPass> = plan.enabled && (liveKind === "hifz" || !isNew) ? recordPass(plan, p) : { role: null };
  // ورد التثبيت counts the whole page (a half of the memorization wird is not one)
  const th = !half ? thabitCount(p, !r.role) : null;
  if (r.role || th) S.passes++;
  syncLock(); // (a page sent back to be read is read: today's pages of the wird may have changed)
  if (!inWird) { if (r.role) syncReminder(); return r.role || th ? { again: false } : null; }
  if (!r.role) return th;
  syncReminder(); // what is left of today's wird has changed
  if (r.role === "new") {
    const t = target(plan);
    const what = half ? `${halfName(half)} من صفحة ${arNum(p)}` : `صفحة ${arNum(p)}`;
    if (r.done && needTest(plan, p)) {
      toast(`أتممت تكرار ${what} ✓<br>بقي <b>تسميعها غيباً</b>: يأتي بعد إتمام قراءة الورد`, "", 4200);
      if (settings.vibrate) navigator.vibrate?.([40, 60, 40]);
      wirdNext(p, "new");
      return { again: false };
    }
    if (r.done) {
      toast(r.reps === t ? `أتممت تكرار ${what} ${timesN(t)} ✓` : `${what}: ${timesN(r.reps!)}`, "", 3200);
      if (settings.vibrate) navigator.vibrate?.([40, 60, 40]);
      wirdNext(p, "new");
      return { again: false };
    }
    toast(`التكرار ${arNum(r.reps!)} من ${arNum(t)}`, "", 2200);
    return { again: true };
  }
  if (th?.again) return th; // a review page that is also one of today's to consolidate: stay for its next time
  const rt = revTarget(plan, r.role), name = r.role === "near" ? "الجوار" : "المراجعة";
  if (!r.done) {
    toast(`${name}: صفحة ${arNum(p)} · القراءة ${arNum(r.reps!)} من ${arNum(rt)}`, "", 2200);
    // all the pages once and then again (the reciter's way, or as chosen): on to the next page, this one comes back in its turn
    if (revStyle(plan, r.role) === "round" && revNext(plan, r.role, p) !== p) { wirdNext(p, r.role); return { again: false }; }
    return { again: true };
  }
  if (r.released) toast(`أتممت المراجعة ✓<br>الجديد اليوم: صفحة ${plan.day!.newPages.map(arNum).join(" و")}`, "", 4000);
  else toast(`${name}: صفحة ${arNum(p)} ✓${rt > 1 ? ` (${timesN(rt)})` : ""}`, "", 2200);
  wirdNext(p, r.role);
  return { again: false };
}
/** the start of the basmala in the engine's letters, as it gives what it heard («بِسۡ…», «…ِسۡمِ…») */
const BASMALA = /^بiس|iسمi/;
export function onChecker(e: AppChecker) {
  if (!settings.showMistakes || plainTake) return;
  const l = e.location;
  // Between a surah's last words and the first ones heard of the next, the reciter says the basmala, and the engine
  // lines it up against the words around it: «بسم الله» against «نصر الله» made a mistake of تفخيم there, and its
  // madds a «تقصير المدّ» some ayahs back (the owner: «البسملة بين السور أحياناً يحسبها خطأ»). What the engine first
  // says in that gap is not about the reciter's reading; a mistake it had already raised before the gap is.
  if ((e.state === "suspected" || e.state === "confirmed") && !seenIds.has(e.id)) {
    seenIds.add(e.id);
    if (lastPos && surahEnding(lastPos) && typeof e.timeMs === "number" && e.timeMs - lastPosMs > 1500) { ignored.add(e.id); return; }
    // (and the basmala itself given as the wrong word or the added one at a surah's opening: «بسم الله» for «حمٓ»)
    if ((e.errorClass === "wrong_word" || e.errorClass === "added_word") && l.ayah === 1 && l.word <= 3 && l.surah !== 1 && BASMALA.test(e.observed ?? "")) { ignored.add(e.id); return; }
  }
  // starting a page over (repetitions) looks to the engine like a jump: its reaction there is not the reciter's mistake
  if (e.state === "suspected" || e.state === "confirmed") {
    if (ignored.has(e.id) || Date.now() < S.quietUntil || (repeatPage && pageOf(ayahId(l.surah, l.ayah)) !== repeatPage)) { ignored.add(e.id); return; }
    // a word the reciter has not reached, or a place the follow refused to move to: what the engine thinks of it is not their mistake
    const at = { id: ayahId(l.surah, l.ayah), w: l.word };
    if (lastPos && (S.held || run >= SETTLED) && (ord(at) > ord(lastPos) + 6 || halfOf(at) < halfOf(back(lastPos, 2)) - 1)) { ignored.add(e.id); return; }
  }
  const k = wkey(l.surah, l.ayah, l.word);
  // (a quiz: only its question is judged; what the engine thinks of another place is not the reciter's)
  if (S.exam && !S.goingOn && (e.state === "suspected" || e.state === "confirmed") && !(S.exam.parts[S.exam.i]?.keys.includes(k) ?? true)) { ignored.add(e.id); return; }
  // (a wird's take: a place out of what is being read is not followed, and nothing there is a mistake)
  if ((e.state === "suspected" || e.state === "confirmed") && outOfWird({ id: ayahId(l.surah, l.ayah), w: l.word })) { ignored.add(e.id); return; }
  // (words the follow was stopped for already, by the app's own ear: one mistake, not another for each of them)
  if ((e.state === "suspected" || e.state === "confirmed") && !S.confirmed.has(e.id) && inGap({ id: ayahId(l.surah, l.ayah), w: l.word }, e.timeMs, e.errorClass === "omitted_word" || e.errorClass === "skipped_passage")) { ignored.add(e.id); return; }
  if ((e.state === "suspected" || e.state === "confirmed") && !S.confirmed.has(e.id) && e.errorClass === "skipped_passage" && notHeard({ id: ayahId(l.surah, l.ayah), w: l.word })) { ignored.add(e.id); omitted.delete(e.id); return; }
  // a mistake the reciter removed in this take stays removed, whatever the engine says of that word afterwards
  if ((e.state === "suspected" || e.state === "confirmed") && dismissed.has(k)) { ignored.add(e.id); return; }
  // an omission the reciter has read past: shown quietly as a word still owed, until it is confirmed or taken back
  const omits = e.errorClass === "omitted_word" || e.errorClass === "skipped_passage";
  // (التنقّل: nothing stops the follow, so a word the engine's verifier says was left out is told there and then)
  if (e.state === "suspected" && !e.soft && e.errorClass === "omitted_word" && roam() && settings.confirm === "next-word") e = { ...e, state: "confirmed" };
  if (e.state === "suspected") {
    if (e.due && !mushaf.marks.has(k)) { owed.set(e.id, k); mushaf.setOwed(k, true); }
    if (omits) { omitted.set(e.id, { ...omitted.get(e.id), id: ayahId(l.surah, l.ayah), w: l.word, soft: e.soft, many: e.errorClass === "skipped_passage" }); stopForOmitted(); }
    return;
  }
  if (e.state === "confirmed" && S.confirmed.has(e.id)) return; // (told already)
  // Taken back after the verifier had agreed that the word was left out. A reader who goes back for it is seen to go back:
  // so it was, every time, with real readers; where the reading had only gone on, the word had been left out (30 of 30 in
  // the planted recordings). So the stop stays, or is still to come, until the word is read.
  if (e.kept && omits && (S.held ? S.heldBy === e.id : omitted.has(e.id) && !omitted.get(e.id)!.back)) {
    const w = owed.get(e.id); if (w) { owed.delete(e.id); mushaf.setOwed(w, false); }
    return;
  }
  if (omitted.delete(e.id) && e.state !== "confirmed") flushPend(); // (taken back: what waited behind it was read)
  const ow = owed.get(e.id);
  if (ow) { owed.delete(e.id); mushaf.setOwed(ow, false); }
  if (e.state === "confirmed") {
    S.confirmed.set(e.id, e);
    mushaf.setMark(k, e.errorClass);
    const word = ayahOr(ayahId(l.surah, l.ayah))?.w[l.word - 1] ?? "";
    const from0 = { id: ayahId(l.surah, l.ayah), w: l.word };
    const skip = e.errorClass === "skipped_passage";
    // (التنقّل: the reciter goes where they like, and nothing is counted for what lies between)
    if (skip && roam()) { S.confirmed.delete(e.id); mushaf.setMark(k, extra.get(k)?.cls ?? null); ignored.add(e.id); liveCount(); return; }
    // the engine can take a while to be sure of a skip. If the reciter was already stopped for it (and may have gone
    // back for it since), it has been announced and dealt with
    const known = omits && stops.some((o) => Math.abs(o - ord(from0)) <= 3);
    // the stretch that was left out, where the follow saw the reading go over it
    let ks: string[] = [];
    if (skip && !known) {
      const j = jumps.find((j) => ord(j.from) <= ord(from0) + 3 && ord(j.to) > ord(from0));
      if (j) ks = [...wordsBetween(from0, back(j.to, 1))];
    }
    if (ks.length > SKIP_OK && earHas(from0, posK(itemAt(ks, ks.length - 1)))) { S.confirmed.delete(e.id); mushaf.setMark(k, extra.get(k)?.cls ?? null); ignored.add(e.id); liveCount(); return; } // (the app's own ear heard them read)
    const at = back(from0, 1);
    if (skip && !known && ks.length > SKIP_OK && !plainTake && live && !S.held && lastPos && run >= SETTLED && ord(lastPos) > ord(from0) && ord(at) < ord(from0)) {
      // more than a few words were left out and the follow had gone along: stop until the reciter goes back for them
      S.heldBy = e.id; hold("forgot", lastPos, at); const h = stopped(); if (h) h.long = true;
    } else if (!known) {
      toast(`${CLASS_AR[e.errorClass] ?? "خطأ"}: <b>${esc(word)}</b>`, "", 2400);
      if (settings.vibrate) navigator.vibrate?.(70);
    }
    if (ks.length) {
      // (a word or two at its start may show as read: the engine's guess before it found where the reciter went)
      takeBack(ks);
      ks.slice(1).forEach((x) => mushaf.setMark(x, "skipped_passage"));
      skipSpans.set(e.id, ks);
    }
  } else if (e.state === "resolved" || e.state === "uncertain") {
    // (the engine took back the skip it had stopped the follow at: the stop ends as any other, its marker with it.
    // Until 7.37 the marker stayed, a «⋯» at the end of the text of «بلا مصحف» to the take's end)
    if (S.heldBy === e.id && S.held) takeBackStop();
    if (S.confirmed.delete(e.id)) {
      mushaf.setMark(k, extra.get(k)?.cls ?? null);
      skipSpans.get(e.id)?.forEach((x) => mushaf.setMark(x, null));
    }
  }
  liveCount();
}
