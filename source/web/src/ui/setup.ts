// إعداد ورد الحفظ: the setup steps of the memorization plan.
import { arNum, pageOf, ayahId, surahs, surahFirstPage, pageNames, firstSurahOfPage, TOTAL_PAGES, surahName, surahAt, itemAt } from "../data";
import { loadPlan, DEFAULT_PLAN, pagesN, previewReview, firstFree, setupPlan, savePlan, type TestMode } from "../hifz";
import { foldsOpen, hifzSheet, memPicker } from "./wird";
import { openSheet, ICON, $, toast, S, ask } from "./common";
import { hifzHub } from "./hub";
import { timesN, plural, memRanges } from "./shared";
import { qlenName } from "./exam";
import { thabitSync, loadThabit, thabitIds } from "../thabit";
import { syncSeg } from "./live";
import { syncReminder } from "./widget";
export function hifzSetup(edit = false) {
  const cur = loadPlan();
  const base = edit && cur.enabled ? cur : { ...DEFAULT_PLAN, start: 1, dir: 1 as const };
  let o: { start: number; startBy: "surah" | "page"; dir: 1 | -1; perDay: number; reps: number; near: number; far: number; farBy: "pages" | "days" | "juz"; farDays: number; juzN: number; revOrder: "auto" | "page" | "round"; before: number; gate: boolean; strict: boolean; revReps: number; nearReps: number; method: "page" | "link"; talqin: boolean; partReps: number; joinReps: number; tnew: boolean; tnear: TestMode; tfar: TestMode; tmaxNew: number; tmaxNear: number; tmaxFar: number; qnNear: number; qnFar: number; qlenNear: number; qlenFar: number } = { talqin: !!base.talqin, partReps: base.method === "link" ? base.partReps ?? 5 : 5, joinReps: base.joinReps ?? 2, tnew: !!base.test?.new, tnear: base.test?.near ?? "off", tfar: base.test?.far ?? "off", tmaxNew: base.test?.maxNew ?? -1, tmaxNear: base.test?.maxNear ?? -1, tmaxFar: base.test?.maxFar ?? -1, qnNear: base.test?.qnNear ?? 0, qnFar: base.test?.qnFar ?? 0, qlenNear: base.test?.qlenNear ?? 2, qlenFar: base.test?.qlenFar ?? 2, method: base.method ?? "page", gate: !!base.gate, strict: !!base.strict, revReps: base.revReps ?? 1, nearReps: base.nearReps ?? 1, start: base.start, startBy: base.startBy ?? "surah", dir: base.dir, perDay: base.perDay, reps: base.reps, near: base.near, far: base.far, farBy: base.farBy ?? "pages", farDays: base.farDays ?? 7, juzN: base.farJuz ?? 1, revOrder: base.revOrder ?? "auto", before: 0 };
  // the surah the plan was started from: a page can hold the end of one surah and the start of the next,
  // so look for the surah that begins (or, backwards, ends) on the start page — saving unchanged must not move the plan
  const lastPage = (i: number) => pageOf(ayahId(i + 1, surahAt(i + 1).n));
  // backwards: each surah is memorized from its first page, so look for the last surah beginning on the start page
  // (older plans kept the surah's last page as the start)
  const startSurah = (() => {
    // the surah that was picked, when several begin on the start page (the short surahs at the end)
    if (base.startSurah && surahFirstPage(base.startSurah) === o.start) return base.startSurah;
    const begins = surahs.map((_, i) => i + 1).filter((su) => surahFirstPage(su) === o.start);
    if (begins.length) return itemAt(begins, o.dir === 1 ? 0 : begins.length - 1);
    const ends = surahs.findIndex((_, i) => lastPage(i) === o.start) + 1;
    return (o.dir === -1 && ends) || firstSurahOfPage(o.start);
  })();
  // Four groups, each one question. A new plan answers them a step at a time; editing shows them all, as cards.
  // (a new plan asks about what is already memorized first: the new pages and the review are built on it)
  const grp = (n: number, t: string, d: string, inner: string) => (edit ? `<details class="more grp" data-g="${[2, 3, 4, 1, 5][n - 1]}" ${foldsOpen ? "open" : ""}><summary>${t}</summary><p class="gd">${d}</p>${inner}</details>`
    : `<section class="grp" data-g="${[2, 3, 4, 1, 5][n - 1]}"><h3>${t}</h3><p class="gd">${d}</p>${inner}</section>`);
  // pages marked in «المحفوظ» before there was a plan: the plan is built on them, or on what is chosen afresh here
  const recorded = !edit && !cur.enabled ? cur.memorized : [];
  let msrc: "app" | "new" = "app";
  const body = openSheet(edit ? "إعدادات الخطة" : "خطة حفظ جديدة", `
    <div class="${edit ? "" : "wz"}">
    ${edit ? "" : `<div class="wz-top"><div class="wz-dots" id="wz-dots"></div><span id="wz-n"></span></div>`}
    ${grp(1, "من أين تبدأ؟", "اتجاه حفظك، والسورة أو الصفحة التي تبدأ منها.", `
      <div class="pick2" data-k="dir"><button data-v="1"><b>من الفاتحة</b><small>نحو الناس</small></button><button data-v="-1"><b>من الناس</b><small>نحو الفاتحة، سورةً سورة</small></button></div>
      <div class="set"><span>تبدأ من</span><div class="seg" id="sby"><button data-v="surah">أول سورة</button><button data-v="page">صفحة</button></div></div>
      <div class="set" id="row-su"><span>السورة</span><select class="sel" id="su">${surahs.map((x, i) => `<option value="${i + 1}" ${i + 1 === startSurah ? "selected" : ""}>${arNum(i + 1)}. ${x.name}</option>`).join("")}</select></div>
      <div class="set" id="row-pg"><span>الصفحة<small id="pg-su"></small></span><input class="sel pg-in" id="pg" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" value="${o.start}" aria-label="رقم صفحة البداية"></div>
      <p class="note" id="skip-note"></p>
`)}
    ${grp(2, "كم تحفظ كل يوم؟", "الجديد: ما تحفظه اليوم وتكرره حتى يثبت.", `
      <div class="set"><span>صفحات الجديد كل يوم<small>من نصف صفحة فأكثر · الصفر يوقفه</small></span><div class="stepper"><button data-st="perDay:-1" aria-label="أنقص صفحات الجديد">−</button><output id="o-per"></output><button data-st="perDay:1" aria-label="زد صفحات الجديد">+</button></div></div>
      <div class="set" data-newrow><span>تكرار الجديد<small>كم مرة تتلوه غيباً ليُحسب محفوظاً</small></span><div class="stepper"><button data-st="reps:-1" aria-label="أنقص التكرار">−</button><output id="o-reps"></output><button data-st="reps:1" aria-label="زد التكرار">+</button></div></div>
      <div class="set col" data-newrow><span>طريقة حفظ الجديد<small id="o-how-note"></small></span><div class="seg wide" id="o-how"><button data-v="page">تكرار الصفحة</button><button data-v="link">بالربط</button></div></div>
      <details class="more" id="o-fine"><summary>تعديل دقيق للربط</summary>
        <div class="set"><span>تكرار كل مقطع</span><div class="stepper"><button data-st="partReps:-1" aria-label="أنقص تكرار المقطع">−</button><output id="o-preps"></output><button data-st="partReps:1" aria-label="زد تكرار المقطع">+</button></div></div>
        <div class="set"><span>تكرار الربط<small>المقاطع السابقة مع الجديد معاً</small></span><div class="stepper"><button data-st="joinReps:-1" aria-label="أنقص تكرار الربط">−</button><output id="o-jreps"></output><button data-st="joinReps:1" aria-label="زد تكرار الربط">+</button></div></div>
      </details>
      <div class="set" data-newrow><span>التلقين قبل القراءة<small>تسمع الجديد من القارئ أولاً (بإنترنت أو سورة محمّلة)</small></span><button class="sw" id="o-talqin" role="switch"></button></div>`)}
    ${grp(3, "كيف تراجع؟", "الجوار: آخر ما حفظته، كل يوم. والمراجعة: محفوظك الأقدم بالتناوب.", `
      <div class="set"><span>الجوار<small>آخر كم صفحة حفظتها · الصفر يوقفه</small></span><div class="stepper"><button data-st="near:-1" aria-label="أنقص الجوار">−</button><output id="o-near"></output><button data-st="near:1" aria-label="زد الجوار">+</button></div></div>
      <div class="set"><span>تكرار الجوار<small>كم مرة تقرأ كل صفحة منه</small></span><div class="stepper"><button data-st="nearReps:-1" aria-label="أنقص تكرار الجوار">−</button><output id="o-nrev"></output><button data-st="nearReps:1" aria-label="زد تكرار الجوار">+</button></div></div>
      <div class="set" id="farby-row"><span>المراجعة</span><div class="seg" id="farby"><button data-v="pages">بالصفحات</button><button data-v="days">بالأيام</button></div></div>
      <div class="set" id="far-row"><span id="far-lbl">صفحات كل يوم</span><div class="stepper"><button data-st="far:-1" aria-label="أنقص">−</button><output id="o-far"></output><button data-st="far:1" aria-label="زد">+</button></div></div>
      <p class="note calc" id="far-note"></p>
      <div class="set"><span>تكرار المراجعة<small>كم مرة تقرأ كل صفحة منها</small></span><div class="stepper"><button data-st="revReps:-1" aria-label="أنقص تكرار المراجعة">−</button><output id="o-rrev"></output><button data-st="revReps:1" aria-label="زد تكرار المراجعة">+</button></div></div>
      <details class="more" id="o-radv" ${base.farBy === "juz" || (base.revOrder ?? "auto") !== "auto" || foldsOpen ? "open" : ""}><summary>متقدمة</summary>
        <div class="set"><span>المراجعة بالأجزاء<small>كل يوم جزء من محفوظك بالدور</small></span><button class="sw" id="o-byjuz" role="switch"></button></div>
        <div class="set" id="juz-row"><span>أجزاء كل يوم</span><div class="stepper"><button data-st="juzN:-1" aria-label="أنقص الأجزاء">−</button><output id="o-juzn"></output><button data-st="juzN:1" aria-label="زد الأجزاء">+</button></div></div>
        <div class="set col"><span>ترتيب القراءة عند التكرار<small id="o-rord-note"></small></span><div class="seg wide" id="o-rord"><button data-v="auto">تلقائي</button><button data-v="page">صفحة صفحة</button><button data-v="round">دورات</button></div></div>
      </details>`)}
    ${grp(5, "القيود", "القيود تجعل الالتزام أصعب، لكنها تضمن أن ما تحفظه متقن. كلها اختيارية: شغّل ما تريد، وغيّرها متى شئت.", `
      <div class="set col"><span>إذا بقي من ورد أمس شيء<small id="o-hold-note"></small></span><div class="seg wide" id="o-hold"><button data-v="none">أكمل عادي</button><button data-v="new">أوقف الجديد</button><button data-v="all">أوقف الكل</button></div></div>
      <div class="set" data-newrow><span>تسميع الجديد<small>غيباً بعد التكرار، ولا يُحسب محفوظاً حتى تجتاز</small></span><button class="sw" id="o-tnew" role="switch"></button></div>
      <details class="more" id="o-mrow-new"><summary>تعديل دقيق لتسميع الجديد</summary>
        <div class="set"><span>أقصى عدد للأخطاء<small id="o-tmax-new-note"></small></span><div class="stepper"><button data-st="tmaxNew:-1" aria-label="أنقص أقصى الأخطاء">−</button><output id="o-tmax-new"></output><button data-st="tmaxNew:1" aria-label="زد أقصى الأخطاء">+</button></div></div>
      </details>
      <div class="set col"><span>الجوار<small id="o-tnear-note"></small></span><div class="seg wide" id="o-tnear"><button data-v="off">قراءة</button><button data-v="tasmee">تسميع</button><button data-v="quiz">اختبار</button></div></div>
      
      <details class="more" id="o-qfine-near"><summary id="o-qfine-near-t">تعديل دقيق</summary>
        <div class="set"><span>أقصى عدد للأخطاء<small id="o-tmax-near-note"></small></span><div class="stepper"><button data-st="tmaxNear:-1" aria-label="أنقص أقصى الأخطاء">−</button><output id="o-tmax-near"></output><button data-st="tmaxNear:1" aria-label="زد أقصى الأخطاء">+</button></div></div>
        <div id="o-qset-near">
        <div class="set"><span>عدد الأسئلة<small id="o-qn-near-note"></small></span><div class="stepper"><button data-st="qnNear:-1" aria-label="أنقص عدد الأسئلة">−</button><output id="o-qn-near"></output><button data-st="qnNear:1" aria-label="زد عدد الأسئلة">+</button></div></div>
        <div class="set"><span>مقدار كل سؤال</span><div class="stepper"><button data-st="qlenNear:-1" aria-label="أنقص مقدار السؤال">−</button><output id="o-qlen-near"></output><button data-st="qlenNear:1" aria-label="زد مقدار السؤال">+</button></div></div></div>
      </details>
      <div class="set col"><span>المراجعة<small id="o-tfar-note"></small></span><div class="seg wide" id="o-tfar"><button data-v="off">قراءة</button><button data-v="tasmee">تسميع</button><button data-v="quiz">اختبار</button></div></div>
      
      <details class="more" id="o-qfine-far"><summary id="o-qfine-far-t">تعديل دقيق</summary>
        <div class="set"><span>أقصى عدد للأخطاء<small id="o-tmax-far-note"></small></span><div class="stepper"><button data-st="tmaxFar:-1" aria-label="أنقص أقصى الأخطاء">−</button><output id="o-tmax-far"></output><button data-st="tmaxFar:1" aria-label="زد أقصى الأخطاء">+</button></div></div>
        <div id="o-qset-far">
        <div class="set"><span>عدد الأسئلة<small id="o-qn-far-note"></small></span><div class="stepper"><button data-st="qnFar:-1" aria-label="أنقص عدد الأسئلة">−</button><output id="o-qn-far"></output><button data-st="qnFar:1" aria-label="زد عدد الأسئلة">+</button></div></div>
        <div class="set"><span>مقدار كل سؤال</span><div class="stepper"><button data-st="qlenFar:-1" aria-label="أنقص مقدار السؤال">−</button><output id="o-qlen-far"></output><button data-st="qlenFar:1" aria-label="زد مقدار السؤال">+</button></div></div></div>
      </details>
      <p class="note" id="o-tnote">الأصل خطأ لكل نصف صفحة، فإن زدت أعدت الموضع. ما فات التطبيق سجّله بضغطة مطوّلة.</p>`)}
    ${grp(4, edit ? "أضف محفوظاً سابقاً" : recorded.length ? "محفوظك السابق" : "هل عندك محفوظ سابق؟", edit ? "صفحات أو سور تحفظها من قبل: تدخل في المراجعة ويتجاوزها الجديد." : recorded.length ? "تُبنى عليه الخطة: يدخل في المراجعة ويتجاوزه الجديد." : "يدخل في المراجعة ويتجاوزه الجديد. إن لم يكن عندك محفوظ فتجاوز هذه الخطوة.", `
      ${edit || !recorded.length ? "" : `<div class="pick2" id="msrc"><button data-v="app"><b>المسجّل في التطبيق</b><small>${pagesN(recorded.length)}</small></button><button data-v="new"><b>أحدده من جديد</b><small>بدل المسجّل</small></button></div>
      <p class="note" id="msrc-note"></p>`}
      ${edit || !recorded.length ? "" : `<button class="btn" id="m-more">${ICON.plus} أضف عليه</button>`}
      <div id="m-pick"></div>
      <div class="m-chosen" id="m-chosen"></div>`)}
    ${edit ? "" : `<div class="wz-sum" id="wz-sum"></div>`}
    <div class="btns${edit ? "" : " wz-nav"}">
      ${edit ? "" : `<button class="btn" id="wz-prev">السابق</button><button class="btn primary" id="wz-next">التالي</button>`}
      <button class="btn primary wide" id="hz-save">${edit ? "حفظ التعديل" : "ابدأ الخطة"}</button>
      ${edit ? `<button class="btn wide" id="hz-del" style="color:var(--carmine)">إيقاف الورد</button>` : ""}</div></div>`, { tall: true, back: edit ? hifzSheet : hifzHub });
  let step = 1;
  const STEPS = 5;
  const LIM: Record<string, [number, number]> = { partReps: [1, 10], joinReps: [0, 10], tmaxNew: [-1, 20], tmaxNear: [-1, 20], tmaxFar: [-1, 20], qnNear: [0, 40], qnFar: [0, 40], qlenNear: [1, 12], qlenFar: [1, 12], revReps: [1, 20], nearReps: [1, 20], reps: [0, 40], near: [0, 40], far: [0, 60], farDays: [0, 120], juzN: [0, 4], before: [0, 603] }; // (7.29: المراجعة down to zero whichever way it is counted)
  // ---- scattered memorized pages: whole surahs, or page ranges ----
  const picked = new Set<number>();
  const scPages = () => [...picked].sort((a, b) => a - b);
  /** has المراجعة an amount, the way it is counted now? (each way goes down to zero, which stops it) */
  const farOn = () => (o.farBy === "juz" ? o.juzN > 0 : o.farBy === "days" ? o.farDays > 0 : o.far > 0);
  // what the plan will count as memorized: the recorded pages (unless chosen afresh) and those picked here
  const memNow = () => new Set<number>([...(edit ? cur.memorized : msrc === "app" ? recorded : []), ...picked]);
  const lastPg = (su: number) => pageOf(ayahId(su, surahAt(su).n));
  // where the plan would start with what is chosen now, and how many pages come before it in this direction
  const startNow = () => {
    if (o.startBy === "page") { const pg = Math.round(Number($<HTMLInputElement>("pg").value)); return pg >= 1 && pg <= TOTAL_PAGES ? pg : 0; }
    return surahFirstPage(Number($<HTMLSelectElement>("su").value));
  };
  const draw = () => {
    body.querySelectorAll<HTMLElement>("[data-k]").forEach((g) => g.querySelectorAll<HTMLElement>("button").forEach((b) => b.classList.toggle("on", String((o as unknown as Record<string, number>)[g.dataset.k!]) === b.dataset.v)));
    $("o-reps").textContent = o.reps ? arNum(o.reps) : "بلا";
    $("o-rrev").textContent = o.revReps === 1 ? "مرة" : arNum(o.revReps);
    $("o-nrev").textContent = o.nearReps === 1 ? "مرة" : arNum(o.nearReps);
    body.querySelectorAll<HTMLElement>("#o-how button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.method));
    $("o-how-note").textContent = o.method === "link"
      ? `تقسم الصفحة مقاطع، تكرر كل مقطع ${timesN(o.partReps)}${o.joinReps ? ` وتربطه بما قبله ${timesN(o.joinReps)}` : ""}، ثم تكرر الصفحة كاملة`
      : "تكرر الصفحة كاملة العدد الذي تختاره";
    $("o-fine").hidden = o.method !== "link";
    $("o-preps").textContent = arNum(o.partReps); $("o-jreps").textContent = o.joinReps ? arNum(o.joinReps) : "بلا";
    const swv = (id: string, on: boolean) => { $(id).classList.toggle("on", on); $(id).setAttribute("aria-checked", String(on)); };
    swv("o-talqin", o.talqin); swv("o-tnew", o.tnew);
    const hold = o.strict ? "all" : o.gate ? "new" : "none";
    body.querySelectorAll<HTMLElement>("#o-hold button").forEach((b) => b.classList.toggle("on", b.dataset.v === hold));
    $("o-hold-note").textContent = hold === "all" ? "لا يفتح جديد ولا جوار ولا مراجعة حتى تتمّ ورد اليوم السابق كله"
      : hold === "new" ? "إن بقي من جوار أمس أو مراجعته شيء، لا يظهر الجديد حتى تتمّه" : "كل يوم يفتح ورده، ولو بقي من أمس شيء";
    const noteOf = (m: TestMode) => m === "tasmee" ? "تقرؤها كالعادة، ثم تسمّعها كلها غيباً والمصحف مخفي" : m === "quiz" ? "تقرؤها كالعادة، ثم اختبار من مواضع منها غيباً" : "تُحسب بالقراءة من المصحف";
    const mx = (n: number) => (n < 0 ? "تلقائي" : n ? arNum(n) : "بلا خطأ");
    for (const [k, m] of [["near", o.tnear], ["far", o.tfar]] as const) {
      body.querySelectorAll<HTMLElement>(`#o-t${k} button`).forEach((b) => b.classList.toggle("on", b.dataset.v === m));
      $(`o-t${k}-note`).textContent = noteOf(m); 
    }
    $("o-mrow-new").hidden = !o.tnew;
    $("o-tmax-new-note").textContent = o.tmaxNew < 0 ? (o.perDay === 0.5 ? "خطأ واحد لكل نصف صفحة" : "خطأ واحد لكل نصف صفحة: خطآن في الصفحة") : "في الصفحة الواحدة";
    $("o-tmax-new").textContent = mx(o.tmaxNew); $("o-tmax-near").textContent = mx(o.tmaxNear); $("o-tmax-far").textContent = mx(o.tmaxFar);
    const QLEN = qlenName;
    for (const [r, m, qn, ql] of [["near", o.tnear, o.qnNear, o.qlenNear], ["far", o.tfar, o.qnFar, o.qlenFar]] as const) {
      $(`o-qfine-${r}`).hidden = m === "off";
      $(`o-qset-${r}`).hidden = m !== "quiz";
      $(`o-qfine-${r}-t`).textContent = `تعديل دقيق ${m === "quiz" ? "لاختبار" : "لتسميع"} ${r === "near" ? "الجوار" : "المراجعة"}`;
      $(`o-tmax-${r}-note`).textContent = (r === "near" ? o.tmaxNear : o.tmaxFar) < 0 ? (m === "quiz" ? "خطأ واحد لكل نصف صفحة في الأسئلة كلها" : "خطأ واحد لكل نصف صفحة: خطآن في الصفحة") : m === "quiz" ? "في الأسئلة كلها" : "في الصفحة الواحدة";
      $(`o-qn-${r}`).textContent = qn ? arNum(qn) : "تلقائي";
      $(`o-qn-${r}-note`).textContent = qn ? "" : "بحسب صفحاتها: أقل من ٥ سؤالان، وإلى ١٥ ثلاثة، وإلى ٣٠ أربعة، وفوقها خمسة";
      $(`o-qlen-${r}`).textContent = QLEN(ql);
    } $("o-tnote").hidden = !o.tnew && o.tnear === "off" && o.tfar === "off";
    $("o-per").textContent = o.perDay === 0.5 ? "نصف" : o.perDay ? arNum(o.perDay) : "موقوف";
    // (no new pages: what is only about them is put away)
    body.querySelectorAll<HTMLElement>("[data-newrow]").forEach((el) => (el.hidden = !o.perDay));
    if (!o.perDay) { $("o-fine").hidden = true; $("o-mrow-new").hidden = true; }
    $("o-near").textContent = o.near ? arNum(o.near) : "موقوف";
    // المراجعة: pages a day, or a full pass over the older memorized pages every so many days
    const byDays = o.farBy === "days", byJuz = o.farBy === "juz";
    $("farby-row").hidden = $("far-row").hidden = byJuz;
    swv("o-byjuz", byJuz); $("juz-row").hidden = !byJuz;
    $("o-juzn").textContent = o.juzN ? arNum(o.juzN) : "موقوفة";
    body.querySelectorAll<HTMLElement>("#o-rord button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.revOrder));
    $("o-rord-note").textContent = o.revOrder === "auto" ? "يتبع طريقتك: إن أعدت الصفحة أعادها لك، وإن انتقلت لما بعدها مشى معك" : o.revOrder === "page" ? "كل صفحة تكرارها كله ثم التي بعدها" : "الصفحات كلها مرة، ثم تعيدها كلها";

    body.querySelectorAll<HTMLElement>("#farby button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.farBy));
    body.querySelectorAll<HTMLElement>('#far-row [data-st]').forEach((b) => (b.dataset.st = `${byDays ? "farDays" : "far"}:${b.dataset.st!.split(":")[1]}`));
    $("far-lbl").textContent = byDays ? "تختم محفوظك كل" : "صفحات كل يوم";
    $("o-far").textContent = byDays ? (o.farDays ? plural(o.farDays, "يوم", "يومين", "أيام", "يوماً") : "موقوفة") : o.far ? arNum(o.far) : "موقوفة";
    // what the choice comes to: by days → the pages a day it works out to; by pages → the days a full pass takes
    const st0 = startNow();
    const pv = previewReview({ start: st0 || o.start, dir: o.dir, near: o.near, before: 0, extra: scPages(), fresh: msrc === "new" }, edit && cur.enabled ? cur : undefined);
    const split = pv.mem ? `محفوظك ${pagesN(pv.mem)}${pv.near ? `، منها ${arNum(pv.near)} في الجوار` : ""}` : "لا محفوظ قديم بعد";
    const daysN = (n: number) => plural(n, "يوم واحد", "يومين", "أيام", "يوماً");
    $("far-note").textContent = (byJuz ? !o.juzN : byDays ? !o.farDays : false) ? "المراجعة موقوفة" : byJuz ? (pv.pool ? `${o.juzN === 1 ? "جزء" : o.juzN === 2 ? "جزآن" : `${arNum(o.juzN)} أجزاء`} كل يوم مما حفظت (المراجعة على ${pagesN(pv.pool)}: ${split})` : `لا شيء للمراجعة الآن (${split})`) : byDays
      ? (pv.pool ? `${pagesN(Math.ceil(pv.pool / o.farDays))} كل يوم الآن (المراجعة على ${pagesN(pv.pool)}: ${split})، وتزيد كلما زاد حفظك`
                 : `لا صفحات الآن (${split})، وتبدأ وتزيد كلما زاد حفظك`)
      : !o.far ? "المراجعة موقوفة"
      : (pv.pool ? `تختم المراجعة كل ${daysN(Math.ceil(pv.pool / o.far))} الآن (المراجعة على ${pagesN(pv.pool)}: ${split})، وتطول المدة كلما زاد حفظك`
                 : `لا شيء للمراجعة الآن (${split})`);
    if (!edit) {
      body.querySelectorAll<HTMLElement>("#msrc button").forEach((b) => b.classList.toggle("on", b.dataset.v === msrc));
      const mn = document.getElementById("msrc-note");
      if (mn) mn.textContent = msrc === "app" ? `${memRanges(recorded)}. وتقدر تضيف عليه من القائمة.` : "يُستبدل المسجّل بما تختاره هنا. اختر سوراً أو صفحات، أو تجاوز الخطوة إن لم يكن عندك محفوظ.";
    }
    {
      // where the new pages really begin: never on a memorized page
      const m = memNow(), first = st0 ? firstFree(o.dir, st0, m) : 0;
      const moved = !edit || st0 !== cur.start || o.dir !== cur.dir;
      $("skip-note").textContent = !st0 || !moved ? ""
        : !first ? "كل الصفحات في محفوظك: لم يبقَ جديد."
        : first !== st0 ? `${o.startBy === "page" ? `صفحة ${arNum(st0)}` : "أول هذه السورة"} في محفوظك، فيبدأ الجديد من صفحة ${arNum(first)} (${pageNames(first)}). لا يأتيك من محفوظك جديد أبداً.`
        : m.size ? `يبدأ الجديد من صفحة ${arNum(first)}، ويتجاوز محفوظك (${pagesN(m.size)}) أينما كان.` : "";
    }
    const sc = scPages();
    $("m-chosen").innerHTML = sc.length ? `<span>${msrc === "app" && recorded.length ? "تضيف عليه" : "اخترت"} ${pagesN(sc.length)}: ${memRanges(sc)}</span><button class="linkbtn" id="m-clear">امسح</button>` : "";
    document.getElementById("m-clear")?.addEventListener("click", () => { picked.clear(); draw(); });
    body.querySelectorAll<HTMLElement>("#sby button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.startBy));
    $("row-su").hidden = o.startBy !== "surah";
    $("row-pg").hidden = o.startBy !== "page";
    const pg = Number($<HTMLInputElement>("pg").value);
    $("pg-su").textContent = pg >= 1 && pg <= TOTAL_PAGES ? pageNames(pg) : "من ١ إلى ٦٠٤";
    if (edit) return;
    // a new plan: one step shown, and on the last one what was chosen, in a line each
    body.querySelectorAll<HTMLElement>(".grp").forEach((g) => (g.hidden = Number(g.dataset.g) !== step));
    $("wz-dots").innerHTML = Array.from({ length: STEPS }, (_, k) => `<i class="${k + 1 === step ? "on" : k + 1 < step ? "past" : ""}"></i>`).join("");
    $("wz-n").textContent = `${arNum(step)} من ${arNum(STEPS)}`;
    const lastStep = step === STEPS;
    $("wz-prev").hidden = step === 1;
    $("wz-next").hidden = lastStep;
    $("hz-save").hidden = !lastStep;
    $("wz-sum").hidden = !lastStep;
    if (lastStep) {
      const from = o.startBy === "page" ? `صفحة ${arNum(st0 || o.start)}` : `سورة ${surahName(Number($<HTMLSelectElement>("su").value))}`;
      const rev = !farOn() ? "موقوفة" : byJuz ? `${o.juzN === 1 ? "جزء" : o.juzN === 2 ? "جزآن" : `${arNum(o.juzN)} أجزاء`} يومياً` : byDays ? `تختمها كل ${daysN(o.farDays)}` : `${pagesN(o.far)} يومياً`;
      $("wz-sum").innerHTML = `<b>خطتك</b><ul>
        <li><span>البداية</span><span>${from} · ${o.dir === 1 ? "نحو الناس" : "نحو الفاتحة"}</span></li>
        <li><span>الجديد</span><span>${!o.perDay ? "موقوف (مراجعة فقط)" : `${o.perDay === 0.5 ? "نصف صفحة" : pagesN(o.perDay)} يومياً${o.method === "link" ? " · بالربط" : ""}${o.talqin ? " · مع التلقين" : ""}${o.reps ? ` · تكرار ${arNum(o.reps)}` : ""}`}</span></li>
        <li><span>الجوار</span><span>${o.near ? `آخر ${pagesN(o.near)}${o.nearReps > 1 ? ` · ${timesN(o.nearReps)} لكل صفحة` : ""}` : "موقوف"}</span></li>
        <li><span>المراجعة</span><span>${rev}${o.revReps > 1 ? ` · ${timesN(o.revReps)} لكل صفحة` : ""}</span></li>
        <li><span>القيود</span><span>${[o.strict ? "لا ورد قبل إتمام السابق" : o.gate ? "لا جديد قبل المراجعة" : "", o.tnew && o.perDay ? "تسميع الجديد" : "", o.tnear !== "off" ? `${o.tnear === "quiz" ? "اختبار" : "تسميع"} الجوار` : "", o.tfar !== "off" ? `${o.tfar === "quiz" ? "اختبار" : "تسميع"} المراجعة` : ""].filter(Boolean).join(" · ") || "بلا قيود"}</span></li>
        <li><span>محفوظك السابق</span><span>${pv.mem ? pagesN(pv.mem) : "لا شيء"}</span></li></ul>`;
    }
  };
  if (!edit) {
    $("wz-next").onclick = () => {
      if (step === 2 && !startNow()) return void toast("اكتب رقم صفحة من ١ إلى ٦٠٤");
      if (step === 1) { takePending(); fitStart(); }
      step = Math.min(STEPS, step + 1); draw(); body.scrollTop = 0;
    };
    $("wz-prev").onclick = () => { step = Math.max(1, step - 1); draw(); body.scrollTop = 0; };
    // the phone's back button, and the sheet's own: one step back, and out only from the first
    S.sheetStep = () => { if (step <= 1) return false; step--; draw(); body.scrollTop = 0; return true; };
  }
  body.querySelectorAll<HTMLElement>("#sby button").forEach((b) => (b.onclick = () => { o.startBy = b.dataset.v as "surah" | "page"; draw(); }));
  body.querySelectorAll<HTMLElement>("#msrc button").forEach((b) => (b.onclick = () => { msrc = b.dataset.v as "app" | "new"; if (more) more.hidden = msrc !== "app"; pickShown(); draw(); pick.redraw(); }));
  body.querySelectorAll<HTMLElement>("#o-hold button").forEach((b) => (b.onclick = () => { o.strict = b.dataset.v === "all"; o.gate = b.dataset.v === "new"; draw(); }));
  body.querySelectorAll<HTMLElement>("#o-tnear button").forEach((b) => (b.onclick = () => { o.tnear = b.dataset.v as TestMode; draw(); }));
  body.querySelectorAll<HTMLElement>("#o-tfar button").forEach((b) => (b.onclick = () => { o.tfar = b.dataset.v as TestMode; draw(); }));
  $("o-talqin").onclick = () => { o.talqin = !o.talqin; draw(); };
  $("o-byjuz").onclick = () => { o.farBy = o.farBy === "juz" ? "pages" : "juz"; draw(); };
  body.querySelectorAll<HTMLElement>("#o-rord button").forEach((b) => (b.onclick = () => { o.revOrder = b.dataset.v as "auto" | "page" | "round"; draw(); }));
  $("o-tnew").onclick = () => { o.tnew = !o.tnew; draw(); };
  body.querySelectorAll<HTMLElement>("#o-how button").forEach((b) => (b.onclick = () => { o.method = b.dataset.v as "page" | "link"; draw(); }));
  body.querySelectorAll<HTMLElement>("#farby button").forEach((b) => (b.onclick = () => { o.farBy = b.dataset.v as "pages" | "days"; draw(); }));
  $("pg").oninput = draw;
  $("su").onchange = draw;
  // the picker: in a new plan with recorded pages it opens from «أضف عليه»
  // The new pages begin only where something is not memorized: a surah memorized whole is not offered (the surah an
  // existing plan started from stays, as it is), one memorized in part says what is left of it, and the first one in
  // the plan's direction is picked.
  const fitStart = (choose = true) => {
    const m = memNow(), sel = $<HTMLSelectElement>("su");
    const left = (su: number) => { let n = 0; for (let pg = surahFirstPage(su); pg <= lastPg(su); pg++) if (!m.has(pg)) n++; return n; };
    const order = Array.from({ length: 114 }, (_, i) => (o.dir === 1 ? i + 1 : 114 - i));
    const free = order.filter((su) => left(su) > 0);
    const was = Number(sel.value);
    const list = [...new Set([...free, ...(edit ? [startSurah] : [])])].sort((a, b) => a - b);
    if (!list.length) return;
    sel.innerHTML = list.map((su) => { const n = left(su), all = lastPg(su) - surahFirstPage(su) + 1; return `<option value="${su}">${arNum(su)}. ${surahAt(su).name}${!n ? " · بداية خطتك" : n < all ? ` · بقي منها ${pagesN(n)}` : ""}</option>`; }).join("");
    const keep = !choose && list.includes(was);
    sel.value = String(keep ? was : free[0] ?? list[0]);
    const f0 = free[0];
    if (!keep && f0 !== undefined) $<HTMLInputElement>("pg").value = String(firstFree(o.dir, surahFirstPage(f0), m) || surahFirstPage(f0));
  };
  const pick = memPicker($("m-pick"), (pg) => memNow().has(pg), (pgs, on) => { for (const x of pgs) if (on) picked.add(x); else picked.delete(x); if (edit) fitStart(false); draw(); pick.redraw(); });
  // (what was ticked and not yet added counts as chosen when going on)
  const takePending = () => { const pend = $("m-pick").hidden ? [] : pick.pending(); if (pend.length) { pend.forEach((x) => picked.add(x)); pick.clear(); } };
  const more = document.getElementById("m-more");
  const pickShown = () => ($("m-pick").hidden = !!more && msrc === "app" && !more.classList.contains("on"));
  if (more) more.onclick = () => { more.classList.toggle("on"); pickShown(); };
  pickShown();
  fitStart(!edit);
  body.querySelectorAll<HTMLElement>("[data-k]").forEach((g) => g.querySelectorAll<HTMLElement>("button").forEach((b) => (b.onclick = () => {
    const v = Number(b.dataset.v);
    if (g.dataset.k === "dir" && v !== o.dir) {
      // the other direction starts at the other end: الفاتحة ↔ الناس (unless another surah or page was picked)
      const su = $<HTMLSelectElement>("su"), pg = $<HTMLInputElement>("pg");
      if (su.value === (v === -1 ? "1" : "114")) su.value = v === -1 ? "114" : "1";
      if (pg.value === (v === -1 ? "1" : String(TOTAL_PAGES)) || !pg.value) pg.value = v === -1 ? String(TOTAL_PAGES) : "1";
    }
    const turned = g.dataset.k === "dir" && v !== o.dir;
    (o as unknown as Record<string, number>)[g.dataset.k!] = v;
    if (turned) fitStart();
    draw();
  })));
  // keeping a − or + pressed keeps counting
  let wait = 0, tick = 0;
  const release = () => { clearTimeout(wait); clearInterval(tick); };
  body.querySelectorAll<HTMLElement>("[data-st]").forEach((b) => {
    const step = () => { const [k = "", dv] = b.dataset.st!.split(":");
      // pages a day: half a page, then whole pages
      // (7.29: down to zero, which stops الجديد: a wird of review only)
      if (k === "perDay") { const v = o.perDay; o.perDay = Number(dv) > 0 ? (v === 0 ? 0.5 : v < 1 ? 1 : Math.min(20, v + 1)) : v <= 0.5 ? 0 : v <= 1 ? 0.5 : v - 1; draw(); return; }
      const lim = LIM[k]; if (!lim) return; const [lo, hi] = lim; (o as unknown as Record<string, number>)[k] = Math.max(lo, Math.min(hi, ((o as unknown as Record<string, number>)[k] ?? 0) + Number(dv))); draw(); };
    b.onclick = step;
    b.onpointerdown = () => { release(); wait = window.setTimeout(() => (tick = window.setInterval(() => (b.isConnected ? step() : release()), 70)), 400); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = release;
  });
  $("hz-save").onclick = async () => {
    takePending();
    const m = memNow();
    if (o.startBy === "page") {
      const pg = Math.round(Number($<HTMLInputElement>("pg").value));
      if (!(pg >= 1 && pg <= TOTAL_PAGES)) { toast("اكتب رقم صفحة من ١ إلى ٦٠٤"); return; }
      // a start typed on a memorized page: the plan starts on the first page after it that is not
      o.start = !edit || pg !== cur.start ? firstFree(o.dir, pg, m) || pg : pg;
    } else {
      // backwards (from الناس) too, a surah is memorized from its first page to its last, then the surah before it
      o.start = surahFirstPage(Number($<HTMLSelectElement>("su").value));
    }
    release();
    const sc = scPages();
    // (7.29: each of the three can be zero, but not all of them, and not a wird of review with nothing memorized)
    if (!o.perDay && !o.near && !farOn()) return void toast("الجديد والجوار والمراجعة كلها موقوفة.<br><small>زد واحداً منها ليكون في الورد شيء</small>", "", 3600);
    if (!o.perDay && !previewReview({ start: o.start, dir: o.dir, near: o.near, before: 0, extra: sc, fresh: msrc === "new" }, edit && cur.enabled ? cur : undefined).mem)
      return void toast("الجديد موقوف ولا محفوظ عندك تراجعه.<br><small>زد الجديد، أو حدّد محفوظك أولاً</small>", "", 3800);
    // what is memorized is about to change: asked first
    if (!edit && msrc === "new" && recorded.length
      && !(await ask("استبدال المحفوظ المسجّل", `اخترت أن تحدد محفوظك من جديد: المسجّل في التطبيق (<strong>${pagesN(recorded.length)}</strong>) يُستبدل ${sc.length ? `بما اخترته هنا (<strong>${pagesN(sc.length)}</strong>)` : "<strong>بلا شيء</strong>، فتبدأ الخطة بلا محفوظ"}.`, "استبدل وابدأ", { danger: true }))) return;
    if (edit && sc.length
      && !(await ask("إضافة إلى المحفوظ", `تضيف <strong>${pagesN(sc.length)}</strong> إلى محفوظك (${memRanges(sc).replace(/^الصفحات? /, "")}). تدخل في المراجعة ولا تأتيك جديداً.`, "أضف واحفظ"))) return;
    const now = loadPlan(); // (as it is now, not as it was when this sheet opened: a take of the wird may have gone on under it)
    setupPlan({ ...o, farJuz: o.juzN, test: { new: o.tnew, near: o.tnear, far: o.tfar, maxNew: o.tmaxNew, maxNear: o.tmaxNear, maxFar: o.tmaxFar, qnNear: o.qnNear, qnFar: o.qnFar, qlenNear: o.qlenNear, qlenFar: o.qlenFar }, startSurah: o.startBy === "surah" ? Number($<HTMLSelectElement>("su").value) : undefined, extra: sc, fresh: msrc === "new" }, edit && now.enabled ? now : undefined);
    for (const id of thabitIds()) thabitSync(loadThabit(id), loadPlan().memorized);
    syncSeg();
    syncReminder();
    if (!edit) toast("بدأت خطة الحفظ");
    hifzSheet();
  };
  const del = document.getElementById("hz-del");
  if (del) del.onclick = async () => {
    const pl0 = loadPlan();
    if (!(await ask("إيقاف ورد الحفظ", `تُحذف خطة الحفظ: الجديد والجوار والمراجعة وما أنجزته اليوم منها. <strong>محفوظك (${pagesN(pl0.memorized.length)}) يبقى كما هو</strong>، وتقدر تبدأ عليه خطة جديدة متى أردت.`, "احذف الخطة", { danger: true }))) return;
    // the reminder is for the khatm wird too: it stays as it was set
    // what is memorized stays (المحفوظ, ورد التثبيت and اختبرني use it): only the daily wird stops
    const pl = loadPlan();
    savePlan({ ...DEFAULT_PLAN, memorized: pl.memorized, lastRev: pl.lastRev, reminder: cur.reminder }); syncSeg(); syncReminder(); hifzHub();
  };
  draw();
}
