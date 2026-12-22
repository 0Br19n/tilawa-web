// ورد التثبيت: its sheet, its setup, and starting its readings and quizzes.
import { lockWird, lockDone, syncLock, unlockIf } from "./lock";
import { mapView } from "./lazy";
import { thabitQuizOwed, ensureThabit, loadThabit, thabitPass, thabitOwes, thabitMax, thabitTested, thabitQuizMax, thabitQuizN, thabitQuizPassed, thabitProgress, thabitPool, saveThabit, thabitIds, thabitNow, thabitName, dropThabit, useThabit, type Thabit } from "../thabit";
import { arNum, TOTAL_PAGES, uniqName } from "../data";
import { pagesN, loadPlan, todayKey, ensureDay } from "../hifz";
import { useWird, syncReminder, pageLabel, pageFirstWords, confirmDone, shell } from "./widget";
import { toast, S, $, closeSheet, ask, openSheet, ICON, esc } from "./common";
import { settings } from "../store";
import { live, liveKind, stopLive, stopping, startLive, pagePassage, starting } from "./live";
import { mushaf } from "./app";
import { examRun, partOf, quizParts, quizMe } from "./exam";
import { sheetAt, startWird, hifzSheet } from "./wird";
import { timesN, plural, wireGo } from "./shared";
import { hifzHub } from "./hub";
import { khatmToday, loadKhatm, khatmName } from "../khatm";
import { khatmGo, khatmSheet } from "./khatm";

/** where today's ورد التثبيت stands, in words: pages read, and what is still owed from memory */
export function thabitLine(t: Thabit): string {
  const d = t.day; if (!d) return "";
  const read = d.pages.filter((p) => (d.reps[p] ?? 0) >= t.reps).length, n = d.pages.length;
  const owes = t.test ? d.pages.filter((p) => (d.reps[p] ?? 0) >= t.reps && !d.tested?.includes(p)).length : 0;
  return `قرأت ${arNum(read)} من ${arNum(n)}${owes ? ` · بقي تسميع ${owes === n ? "الورد" : pagesN(owes)}` : read >= n && thabitQuizOwed(t) ? " · بقي الاختبار" : ""}`;
}
/** a page read to its end, for ورد التثبيت. `say`: the toast is this one's (the memorization wird said nothing) */
export function thabitCount(p: number, say: boolean): { again: boolean } | null {
  // (7.31, several of them: a take started from one counts for that one; ordinary reciting counts for the first of
  // them that has this page today)
  const mem = loadPlan().memorized;
  // (the take's own wird: another one's card may have been pressed since, and until 7.38 the pages were then lost)
  const wid = liveKind === "thabit" && S.wird?.kind === "thabit" ? S.wird.id ?? "" : thabitNow();
  let t = ensureThabit(loadThabit(wid), mem), r = thabitPass(t, p);
  if (!r && liveKind !== "thabit") for (const id of thabitIds()) { if (id === thabitNow()) continue; t = ensureThabit(loadThabit(id), mem); r = thabitPass(t, p); if (r) break; }
  if (!r) return null;
  syncReminder();
  if (r.done) {
    const next = t.day!.pages.find((x) => (t.day!.reps[x] ?? 0) < t.reps);
    if (say) toast(`التثبيت: أتممت صفحة ${arNum(p)} ✓${next ? `<br><small>التالية: صفحة ${arNum(next)}</small>` : thabitOwes(t).length || thabitQuizOwed(t) ? `<br><small>بقي ${thabitQuizOwed(t) ? "الاختبار" : "التسميع"} غيباً، من ورد التثبيت</small>` : "<br><small>أتممت ورد التثبيت اليوم</small>"}`, "", 3200);
    if (settings.vibrate) navigator.vibrate?.([40, 60, 40]);
    // the next page of today's set, when it is not the one after this (that one comes by itself)
    // (only a take started from ورد التثبيت is moved: ordinary reciting is left where it is)
    const l = live;
    if (l && liveKind === "thabit" && next && next !== p + 1) { S.leaving = p; setTimeout(() => { if (live === l) { S.goingOn = true; stopLive(); const go = () => (stopping ? setTimeout(go, 300) : (useThabit(wid), startThabit())); setTimeout(go, 800); } }, 1600); }
    else if (l && liveKind === "thabit" && !next) { S.leaving = p; setTimeout(() => { if (live === l) stopLive().then(() => { lockDone("thabit"); if ($("sheet").hidden) { useThabit(wid); thabitSheet(); } }); }, 1600); }
    return { again: false };
  }
  if (say) toast(`التثبيت: التكرار ${arNum(r.reps)} من ${arNum(t.reps)}`, "", 2200);
  return { again: true };
}
export function startThabit() {
  // (its sheet can be opened over a take that is running: the wird is not begun over it, its pages locked under it)
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  const t = ensureThabit(loadThabit(), loadPlan().memorized);
  if (!t.enabled || !t.day) return thabitSheet();
  const next = t.day.pages.find((p) => (t.day!.reps[p] ?? 0) < t.reps);
  const owed = thabitOwes(t)[0];
  if (!next && owed !== undefined) return thabitTasmee(owed);
  if (!next && thabitQuizOwed(t)) return thabitQuiz();
  if (!next) return toast("أتممت ورد التثبيت اليوم، بارك الله فيك ✓");
  closeSheet();
  lockWird("thabit", undefined, next);
  mushaf.go(next, false);
  S.nextKind = "thabit";
  setTimeout(() => { S.nextKind = "thabit"; startLive(pagePassage(next), true); }, 300);
}
/** التسميع of a page of ورد التثبيت, after its readings */
export function thabitTasmee(p: number) {
  const wid = thabitNow(), mine = () => ensureThabit(loadThabit(wid), loadPlan().memorized), t = mine(); // (this wird, whichever card is pressed meanwhile)
  if (!thabitOwes(t).includes(p)) return thabitSheet();
  examRun({ title: `تسميع صفحة ${arNum(p)}`, kind: "thabit", id: `page${wid && `.${wid}`}.t:${p}:${t.day!.key}`, day: t.day!.key, max: thabitMax(t), i: 0, errs: [], parts: [partOf(mushaf.pageWordKeys(p), p, "إلى آخر الصفحة")],
    done: (pass) => {
      useThabit(wid);
      if (pass) { thabitTested(mine(), p); toast(`اجتزت تسميع صفحة ${arNum(p)} ✓`, "", 3200); }
      else toast(`لم تجتز تسميع صفحة ${arNum(p)}. راجعها من المصحف ثم أعد التسميع`, "", 4800);
      S.examDay = "";
      syncReminder(); thabitSheet();
      const nx = pass ? thabitOwes(mine()).find((x) => x !== p) : undefined;
      if (nx !== undefined) ask(`اجتزت تسميع صفحة ${arNum(p)} ✓`, `التالية: تسميع صفحة <strong>${arNum(nx)}</strong> (${pageLabel(nx)}). تبدأ الآن؟`, "ابدأ", { no: "لاحقاً" }).then((yes) => { if (yes) { useThabit(wid); thabitTasmee(nx); } });
    } });
}
/** the quiz of ورد التثبيت: from the day's pages, after their readings */
export function thabitQuiz(again = false) {
  const wid = thabitNow(), mine = () => ensureThabit(loadThabit(wid), loadPlan().memorized), t = mine();
  if (again && t.day?.quizOk) return void examRun({ title: "اختبار التثبيت · تجربة", quiz: true, kind: "quiz", max: thabitQuizMax(t), i: 0, errs: [], parts: quizParts(t.day.pages, thabitQuizN(t), 2),
    done: (pass, bad) => { toast(pass ? "<b>اجتزت التجربة ✓</b>" : `لم تجتز التجربة: ${bad.length > 1 ? "الصفحات" : "صفحة"} ${bad.map(arNum).join("، ")}<br><small>اختبارك الأول محفوظ كما هو</small>`, "", 5000); thabitSheet(); } });
  if (!thabitQuizOwed(t)) return thabitSheet();
  examRun({ title: "اختبار التثبيت", quiz: true, id: `thabit${wid && `.${wid}`}:${t.day!.key}`, day: t.day!.key, kind: "thabit", max: thabitQuizMax(t), i: 0, errs: [], parts: quizParts(t.day!.pages, thabitQuizN(t), 2),
    done: (pass, bad) => {
      useThabit(wid);
      if (pass) { thabitQuizPassed(mine()); toast("<b>اجتزت اختبار التثبيت ✓</b>", "", 3600); }
      else toast(`لم تجتز اختبار التثبيت. راجع من المصحف: ${bad.length > 1 ? "الصفحات" : "صفحة"} ${bad.map(arNum).join("، ")}، ثم أعد الاختبار`, "", 5600);
      S.examDay = "";
      syncReminder(); thabitSheet();
    } });
}
/** ورد التثبيت: today's pages, each with its count */
export function thabitSheet() {
  syncLock();
  const t = ensureThabit(loadThabit(), loadPlan().memorized);
  if (!t.enabled || !t.day) return thabitSetup();
  const d = t.day, pr = thabitProgress(t);
  const pct = pr.total ? Math.round((pr.done / pr.total) * 100) : 0;
  const pool = thabitPool(t, loadPlan().memorized);
  const title = thabitName(t);
  const at = sheetAt(title);
  const body = openSheet(title, `
    <div class="ring-row"><svg viewBox="0 0 54 54"><circle class="rb" cx="27" cy="27" r="22"/><circle class="rf" cx="27" cy="27" r="22" pathLength="100" stroke-dasharray="${pct} 100"/></svg>
      <span><b>${pr.total && pr.done >= pr.total ? "أتممت ورد اليوم ✓" : `ورد اليوم: ${thabitLine(t)}`}</b><small>${t.src === "range" ? `من صفحة ${arNum(t.from)} إلى ${arNum(t.to)}` : `محفوظك: ${pagesN(pool.length)}`} · ${pagesN(t.perDay)} يومياً · ${timesN(t.reps)} لكل صفحة</small></span></div>
    ${d.pages.length ? `<button class="btn primary wide" id="th-go" style="width:100%">${ICON.mic} ابدأ ورد التثبيت</button>
    <h3>صفحات اليوم</h3>
    ${pr.total && pr.done < pr.total ? `<button class="linkbtn donebtn" id="th-alldone">${ICON.check} أتممت ورد اليوم</button>` : ""}
    ${d.pages.map((p) => {
      const n = d.reps[p] ?? 0;
      return `<div class="newcard ${n >= t.reps ? "done" : ""}"><button class="nc-main" data-page="${p}"><span class="nc-pg">صفحة ${arNum(p)}</span><span class="qtxt">${pageFirstWords(p)}…</span><small>${pageLabel(p)}</small>${n >= t.reps ? `<small class="nc-drill">تمّت القراءة ✓</small>` : ""}</button>
        <div class="nc-count"><button data-rep="-1:${p}" aria-label="أنقص">−</button><output>${arNum(Math.min(n, t.reps))}<small>/${arNum(t.reps)}</small></output><button data-rep="1:${p}" aria-label="زد">+</button></div></div>`;
    }).join("")}
    ${thabitOwes(t).length ? `<div class="set exrow"><span>التسميع<small>${pagesN(thabitOwes(t).length)} غيباً والمصحف مخفي · أقصى الأخطاء ${arNum(thabitMax(t))} للصفحة</small></span><button class="btn" id="th-tasmee">${ICON.mic} ابدأ</button></div>` : ""}
    ${t.quiz && d.pages.length ? `<div class="set exrow"><span>اختبار التثبيت<small>${d.quizOk ? "اجتزته ✓ · الإعادة للتجربة ونتيجتك محفوظة" : `${plural(thabitQuizN(t), "سؤال واحد", "سؤالان", "أسئلة", "سؤالاً")}، كل سؤال نصف صفحة · أقصى الأخطاء ${arNum(thabitQuizMax(t))}${thabitQuizOwed(t) ? "" : " · بعد إتمام القراءة"}`}</small></span>${d.quizOk ? `<button class="btn" id="th-requiz">${ICON.target} أعد</button>` : thabitQuizOwed(t) ? `<button class="btn" id="th-quiz">${ICON.target} ابدأ</button>` : ""}</div>` : ""}
    <p class="note" style="margin-top:12px">يُعدّ التكرار بتلاوة الصفحة كاملة بالمايك، وما بقي ينتقل لغد.</p>
    ${t.rounds ? `<p class="note">دورات التثبيت التي أتممتها: ${arNum(t.rounds)}</p>` : ""}`
    : `<p class="note held">${t.src === "mem" ? "لا محفوظ معلَّماً بعد. علّم ما تحفظه في «المحفوظ»، أو اختر صفحات من الإعدادات." : "لا صفحات في هذا المدى."}</p>`}
    <div class="btns">
      <button class="btn" id="th-map">${ICON.grid} المحفوظ</button>
      <button class="btn" id="th-edit">${ICON.sliders} إعدادات التثبيت</button>
    </div>`, { tall: true, back: hifzHub });
  body.scrollTop = at;
  wireGo(body);
  document.getElementById("th-go")?.addEventListener("click", startThabit);
  document.getElementById("th-alldone")?.addEventListener("click", () => confirmDone(t.id ? `thabit.${t.id}` : "thabit", title, thabitSheet));
  document.getElementById("th-quiz")?.addEventListener("click", () => thabitQuiz());
  document.getElementById("th-requiz")?.addEventListener("click", () => thabitQuiz(true));
  document.getElementById("th-tasmee")?.addEventListener("click", () => { const p = thabitOwes(t)[0]; if (p !== undefined) thabitTasmee(p); });
  $("th-map").onclick = () => mapView(thabitSheet);
  $("th-edit").onclick = () => thabitSetup(true);
  body.querySelectorAll<HTMLElement>("[data-rep]").forEach((b) => (b.onclick = () => {
    const [dv = NaN, pg = NaN] = b.dataset.rep!.split(":").map(Number);
    const tt = ensureThabit(loadThabit(), loadPlan().memorized);
    tt.day!.reps[pg] = Math.max(0, Math.min(tt.reps, (tt.day!.reps[pg] ?? 0) + dv));
    saveThabit(tt); syncReminder(); thabitSheet();
  }));
}
export function thabitSetup(edit = false) {
  const cur = loadThabit();
  const mem = loadPlan().memorized;
  const o: Pick<Thabit, "perDay" | "reps" | "src" | "from" | "to" | "test" | "quiz" | "max"> = edit ? { perDay: cur.perDay, reps: cur.reps, src: cur.src, from: cur.from, to: cur.to, test: cur.test, quiz: cur.quiz, max: cur.max } : { perDay: 3, reps: 3, test: false, quiz: false, max: -1, src: mem.length ? "mem" : "range", from: 582, to: 604 };
  const body = openSheet(edit ? "إعدادات التثبيت" : "ورد التثبيت", `
    ${edit ? "" : `<p class="note">صفحات من محفوظك كل يوم بتكرار، يدور عليه كله ثم يعيد.</p>`}
    <div class="set"><span>ما تثبّته</span><div class="seg" id="th-src"><button data-v="mem">محفوظي</button><button data-v="range">من صفحة إلى صفحة</button></div></div>
    <p class="note calc" id="th-mem"></p>
    <div class="scat-range" id="th-range"><span>من صفحة</span><input class="sel pg-in" id="th-a" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" value="${o.from}" aria-label="من صفحة"><span>إلى</span><input class="sel pg-in" id="th-b" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" value="${o.to}" aria-label="إلى صفحة"></div>
    <div class="set"><span>صفحات كل يوم</span><div class="stepper"><button data-st="perDay:-1" aria-label="أنقص الصفحات">−</button><output id="th-per"></output><button data-st="perDay:1" aria-label="زد الصفحات">+</button></div></div>
    <div class="set"><span>تكرار كل صفحة</span><div class="stepper"><button data-st="reps:-1" aria-label="أنقص التكرار">−</button><output id="th-reps"></output><button data-st="reps:1" aria-label="زد التكرار">+</button></div></div>
    <div class="set col"><span>بعد القراءة<small id="th-test-note"></small></span><div class="seg wide" id="th-test"><button data-v="off">قراءة فقط</button><button data-v="tasmee">تسميع</button><button data-v="quiz">اختبار</button></div></div>
    <details class="more" id="th-fine"><summary>تعديل دقيق</summary>
      <div class="set"><span>أقصى عدد للأخطاء<small id="th-max-note"></small></span><div class="stepper"><button data-st="max:-1" aria-label="أنقص">−</button><output id="th-max"></output><button data-st="max:1" aria-label="زد">+</button></div></div>
    </details>
    <p class="note calc" id="th-sum"></p>
    <div class="set"><span>اسم الورد<small>اختياري</small></span><input class="sel nm-in" id="th-name" type="text" maxlength="30" value="${esc(edit ? cur.name ?? "" : "")}" placeholder="ورد التثبيت" aria-label="اسم الورد"></div>
    <div class="btns"><button class="btn primary wide" id="th-save">${edit ? "حفظ التعديل" : "ابدأ ورد التثبيت"}</button>
    ${edit ? `<button class="btn wide" id="th-del" style="color:var(--carmine)">إيقاف الورد</button>` : ""}</div>`, { tall: true, back: edit ? thabitSheet : hifzHub });
  const LIMT: Record<string, [number, number]> = { perDay: [1, 60], reps: [1, 50], max: [-1, 20] };
  body.querySelectorAll<HTMLElement>("#th-test button").forEach((b) => (b.onclick = () => { o.test = b.dataset.v === "tasmee"; o.quiz = b.dataset.v === "quiz"; draw(); }));
  const draw = () => {
    body.querySelectorAll<HTMLElement>("#th-src button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.src));
    $("th-range").style.display = o.src === "range" ? "" : "none";
    $("th-mem").textContent = o.src === "mem" ? (mem.length ? `محفوظك المعلَّم: ${pagesN(mem.length)} (من «المحفوظ» وخطة الحفظ)` : "لم تعلّم محفوظاً بعد: علّمه في «المحفوظ»، أو اختر «من صفحة إلى صفحة».") : "";
    $("th-per").textContent = arNum(o.perDay);
    $("th-reps").textContent = arNum(o.reps);
    const tm = o.test ? "tasmee" : o.quiz ? "quiz" : "off";
    body.querySelectorAll<HTMLElement>("#th-test button").forEach((b) => b.classList.toggle("on", b.dataset.v === tm));
    $("th-test-note").textContent = o.test ? "بعد تكرار كل صفحة تسمّعها غيباً والمصحف مخفي" : o.quiz ? "بعد قراءة صفحات اليوم اختبار من مواضع منها غيباً. الأسئلة بحسب عدد الصفحات" : "تتمّ الصفحة بقراءتها";
    $("th-fine").hidden = !o.test && !o.quiz;
    $("th-max").textContent = o.max < 0 ? "تلقائي" : o.max ? arNum(o.max) : "بلا خطأ";
    $("th-max-note").textContent = o.quiz ? (o.max < 0 ? "خطأ واحد لكل سؤال (نصف صفحة)" : "في الأسئلة كلها") : o.max < 0 ? "خطأ واحد لكل نصف صفحة: خطآن في الصفحة" : "في الصفحة الواحدة";
    o.from = Math.round(Number($<HTMLInputElement>("th-a").value)); o.to = Math.round(Number($<HTMLInputElement>("th-b").value));
    const ok = o.src === "mem" || (o.from >= 1 && o.to <= TOTAL_PAGES && o.from <= o.to);
    const n = o.src === "mem" ? mem.length : ok ? o.to - o.from + 1 : 0;
    const days = n ? Math.ceil(n / o.perDay) : 0;
    const per = Math.min(o.perDay, n), reads = per * o.reps;
    const perTxt = per === 1 ? "صفحة واحدة" : per === 2 ? "صفحتين" : pagesN(per);
    $("th-sum").textContent = n ? `تقرأ كل يوم ${perTxt}، ${o.reps === 1 ? "مرة واحدة" : `${timesN(o.reps)} لكل صفحة`}${reads > per ? ` (${plural(reads, "قراءة", "قراءتان", "قراءات", "قراءة")})` : ""}، وتمرّ على ${n === 1 ? "الصفحة" : `الصفحات الـ${arNum(n)}`} ${days <= 1 ? "كل يوم" : `كل ${plural(days, "يوم", "يومين", "أيام", "يوماً")}`}.` : "";
  };
  body.querySelectorAll<HTMLElement>("#th-src button").forEach((b) => (b.onclick = () => { o.src = b.dataset.v as "mem" | "range"; draw(); }));
  body.querySelectorAll<HTMLElement>("[data-st]").forEach((b) => (b.onclick = () => {
    const [k = "", dv] = b.dataset.st!.split(":"); const lim = LIMT[k]; if (!lim) return; const [lo, hi] = lim;
    (o as unknown as Record<string, number>)[k] = Math.max(lo, Math.min(hi, ((o as unknown as Record<string, number>)[k] ?? 0) + Number(dv))); draw();
  }));
  $("th-a").oninput = $("th-b").oninput = draw;
  $("th-save").onclick = () => {
    if (o.src === "range" && !(o.from >= 1 && o.to <= TOTAL_PAGES && o.from <= o.to)) return void toast("اكتب أرقام صفحات من ١ إلى ٦٠٤");
    if (o.src === "mem" && !mem.length) return void toast("علّم محفوظك في «المحفوظ» أولاً، أو اختر «من صفحة إلى صفحة»");
    const t = loadThabit();
    const changed = !t.enabled || t.src !== o.src || t.from !== o.from || t.to !== o.to || t.perDay !== o.perDay;
    Object.assign(t, o, { enabled: true });
    const nm0 = (document.getElementById("th-name") as HTMLInputElement | null)?.value.replace(/[<>&"]/g, "").trim().slice(0, 30);
    const nm = nm0 ? uniqName(nm0, thabitIds().filter((i) => i !== (t.id ?? "") && loadThabit(i).enabled).map((i) => thabitName(loadThabit(i)))) : "";
    if (nm) t.name = nm; else delete t.name;
    // (begun anew: a day left from before it was stopped is not gone on with, its pages are of the old choice)
    if (!edit) { t.at = o.src === "range" ? o.from - 1 : 0; t.rounds = 0; t.day = null; }
    // a new choice of pages builds today's set again, unless some of it was already read
    if (changed && t.day && !Object.values(t.day.reps).some((n) => n > 0)) { const first = t.day.pages[0]; t.day = null; if (edit && first) t.at = first - 1; }
    saveThabit(t);
    if (!edit) toast("بدأ ورد التثبيت");
    syncReminder();
    thabitSheet();
  };
  const del = document.getElementById("th-del");
  if (del) del.onclick = async () => {
    if (!(await ask("إيقاف ورد التثبيت", "يتوقف ورد التثبيت وتُحذف إعداداته. محفوظك يبقى كما هو.", "أوقف الورد", { danger: true }))) return;
    // (one of the added ones goes for good; the first is only stopped)
    const was = loadThabit(); if (was.id) dropThabit(was.id); else { delete was.name; saveThabit({ ...was, enabled: false }); }
    unlockIf("thabit"); syncReminder(); hifzHub();
  };
  draw();
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  /** a tapped reminder opens what it reminded of */
  (window as unknown as { onOpenFrom: () => void }).onOpenFrom = () => {
    const o = shell()?.takeOpen?.() ?? "";
    // «أتممت» on a row of the widget: that part counted as done today (its reading and what it recites), with «تراجع»
    if (o.startsWith("done:")) {
      S.askClose?.(false);
      const [g = "", day] = o.slice(5).split("@");
      // (pressed on a widget still showing another day: nothing is counted, the wirds are shown instead)
      if (day && day !== todayKey()) { hifzHub(); return toast("بدأ يوم جديد: هذا ورد اليوم، لم يُحسب شيء", "", 4000); }
      const nm: Record<string, string> = { new: "الجديد", near: "الجوار", far: "المراجعة" };
      const kd = useWird(g);
      hifzHub();
      return void confirmDone(g, nm[g] ?? (kd === "thabit" ? thabitName(loadThabit()) : kd === "khatm" ? khatmName(loadKhatm()) : "الورد"), undefined, true);
    }
    // a row of the home-screen widget: that part of the wird starts at once (its reading, or what is recited from memory)
    if (o.startsWith("go:")) {
      if (live || starting) return toast("أوقف التلاوة أولاً");
      S.askClose?.(false); closeSheet();
      const g = o.slice(3);
      if (g === "new" || g === "near" || g === "far") { const pl = ensureDay(loadPlan()); return pl.enabled && pl.day ? startWird(g) : hifzSheet(); }
      const kd = useWird(g);
      if (kd === "thabit") return startThabit();
      if (kd === "khatm") { const kk = khatmToday(loadKhatm()); return kk.enabled ? khatmGo(kk) : khatmSheet(); }
      return hifzSheet();
    }
    const ko = useWird(o);
    if (o === "quiz") quizMe(); else if (o === "hifz") hifzSheet(); else if (ko === "khatm") khatmSheet(); else if (ko === "thabit") thabitSheet(); else if (o === "all") hifzHub();
  };
}
