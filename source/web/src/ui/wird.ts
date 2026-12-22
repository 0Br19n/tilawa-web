// ورد الحفظ: starting it, its sheet, and choosing what is already memorized.
import { hifzSetup, mapView } from "./lazy";
import { markTested, quizPassed, ensureDay, loadPlan, target, nearPages, needTest, tasmeeOf, hasQuiz, quizOk, halfName, dayProgress, revTarget, revCount, roundsRead, readDone, pagesN, lateDone, mustRead, testMax, quizSize, openToday, bumpReview, unbumpReview, savePlan, recordPass, releaseHeld, revNext, unpassPage } from "../hifz";
import { tasmeePage, revQuiz, nextExam, qlenName } from "./exam";
import { toast, closeSheet, S, $, ICON, openSheet, undoToast } from "./common";
import { mushaf } from "./app";
import { pageSplit, arNum, ayahAt, TOTAL_PAGES, surahFirstPage, pageOf, surahs, juzFirstPage, surahAt, itemAt } from "../data";
import { startLive, pagePassage, live, starting, syncSeg, wirdSegment } from "./live";
import { drillOf, drillCue } from "./learn";
import { syncReminder, pageLabel, pageFirstWords, allRows, wordsAfter, confirmDone } from "./widget";
import { memRanges, plural, wireGo } from "./shared";
import { hifzHub } from "./hub";
import { logW, WLOG, WDAYS } from "../wlog";
import { lockWird, syncLock, partOf } from "./lock";

export function startWird(only?: "new" | "near" | "far") {
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  const plan = ensureDay(loadPlan());
  if (!plan.day) return;
  const t = target(plan);
  if (only) {
    // one part of the wird: its reading, then what it recites from memory
    const d = plan.day;
    const pg = only === "new" ? d.newPages.find((p) => (d.reps[p] ?? 0) < t) : revNext(plan, only);
    if (pg === undefined) {
      const tp = only === "new" ? d.newPages.find((p) => needTest(plan, p)) : tasmeeOf(plan, only).left.find((p) => needTest(plan, p));
      if (tp !== undefined) return tasmeePage(tp);
      if (only !== "new" && hasQuiz(plan, only) && !quizOk(plan, only)) return revQuiz(only);
      return toast(`أتممت ${only === "new" ? "الجديد" : only === "near" ? "الجوار" : "المراجعة"} اليوم ✓`);
    }
    return readWird(plan, pg);
  }
  // the reading first (new, الجوار, المراجعة), then what is recited from memory: التسميع and the quizzes
  const next = plan.day.newPages.find((p) => (plan.day!.reps[p] ?? 0) < t)
    ?? revNext(plan, "near") ?? revNext(plan, "far");
  if (!next) { const ex = nextExam(plan); if (ex) return ex(); }
  if (!next) return toast("أتممت ورد اليوم، بارك الله فيك ✓");
  readWird(plan, next);
}
/** a take of the wird's reading, from this page */
export function readWird(plan: ReturnType<typeof loadPlan>, next: number) {
  if (!plan.day || live || starting) return;
  closeSheet();
  S.nextKind = "hifz";
  lockWird("hifz", partOf(next), next); // (the mushaf keeps to the pages of this part of the wird until ✕ or the part is read)
  mushaf.go(next, false);
  if (plan.day.half && next === plan.day.newPages[0]) {
    const sp = pageSplit(next);
    if (sp) toast(plan.day.half === 1 ? `${halfName(1)}: الجزء الملوّن، إلى آية ${arNum(ayahAt(sp.id).a)}` : `${halfName(2)}: الجزء الملوّن، بعد آية ${arNum(ayahAt(sp.id).a)}${sp.w < ayahAt(sp.id).w.length ? " (من منتصفها)" : ""}`, "", 3500);
  }
  // tell the engine which page is coming, so it locks on it from the first words
  setTimeout(() => startLive(pagePassage(next, next === plan.day!.newPages[0] ? plan.day!.half : undefined), true).then(() => {
    const dr = live ? drillOf(next) : null;
    if (dr) { syncSeg(); drillCue(dr.steps, dr.at.s, dr.at.s > 0 || dr.at.n > 0, dr.at.n > 0); }
    else if (live && plan.talqin && plan.day!.newPages.includes(next) && !(plan.day!.reps[next] ?? 0)) {
      // a new page read whole: heard from the reciter once, before its first reading
      const seg = wirdSegment(next);
      drillCue([{ keys: seg ? seg.keys : mushaf.pageWordKeys(next), times: 1, listen: true, label: "" }], 0, false);
    }
  }), 300);
}
/** where a sheet was scrolled to, when it is drawn again after a tap in it (0 when it is opened afresh) */
export const sheetAt = (title: string) => ($("sheet-title").textContent === title && !$("sheet").hidden ? $("sheet-body").scrollTop : 0);
/** which of الجوار / المراجعة is opened page by page (kept: who counts page by page finds it open) */
export const pbpOpen = new Set<string>((() => { try { const v: unknown = JSON.parse(localStorage.getItem("tasmee.pbp") ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && /^(m-)?(new|near|far)$/.test(x)) : []; } catch { return []; } })());
/** the plan put back as it was before a tap made by mistake */
/** `before`: the plan, the wird's log and its days as they were (the three that a counted reading writes to: until
 *  7.37 the plan alone was put back, and the log kept the lines of a reading taken back) */
const PLAN_KEYS = ["tasmee.hifz", WLOG, WDAYS];
export const planNow = () => PLAN_KEYS.map((k) => localStorage.getItem(k));
export function undoPlan(before: (string | null)[]) {
  PLAN_KEYS.forEach((k, i) => { try { if (before[i] == null) localStorage.removeItem(k); else localStorage.setItem(k, before[i]!); } catch { /* full: left as it is */ } });
  syncSeg(); syncReminder();
  if ($("sheet-title").textContent === "ورد الحفظ" && !$("sheet").hidden) hifzSheet();
}
/** (the automated tests work the sheets with every fold open) */
export const foldsOpen = !!navigator.webdriver;
export function hifzSheet() {
  syncLock();
  const plan = ensureDay(loadPlan());
  if (!plan.enabled || !plan.day) return hifzSetup();
  const d = plan.day;
  const t = target(plan);
  const prog = dayProgress(plan);
  const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
  const near = nearPages(plan);
  const chip = (p: number, done: boolean, kind: "near" | "far", rt = revTarget(plan, kind)) =>
    `<div class="pchip ${done ? "done" : ""}"><button class="pc-go" data-page="${p}"><b>${arNum(p)}</b><small>${pageLabel(p)}</small></button><div class="nc-count"><button data-untick="${kind}:${p}" aria-label="أنقص قراءة لصفحة ${arNum(p)}" ${revCount(plan, p) ? "" : "disabled"}>−</button><output class="pc-n">${arNum(revCount(plan, p))}<small>/${arNum(rt)}</small></output><button data-tick="${kind}:${p}" aria-label="قرأت صفحة ${arNum(p)} مرة" ${done ? "disabled" : ""}>+</button></div></div>`;
  // الجوار and المراجعة: each one card, read whole and counted by rounds like the new page; page by page only on request
  const revCard = (role: "near" | "far", pgs: number[]) => {
    const rt = revTarget(plan, role), n = roundsRead(plan, role), done = readDone(plan, role);
    const nx = revNext(plan, role) ?? Math.min(...pgs);
    const some = pgs.filter((x) => revCount(plan, x) > n).length;
    return `<div class="newcard ${done ? "done" : ""}"><button class="nc-main" data-page="${nx}"><span class="nc-pg">${memRanges(pgs)}</span><span class="qtxt">${pageFirstWords(nx)}…</span><small>${pagesN(pgs.length)}${some && !done ? ` · ${arNum(some)} منها قُرئت في هذه الدورة` : ""}</small>${done ? `<small class="nc-drill">تمّت القراءة ✓</small>` : ""}</button>
        <div class="nc-count"><button data-round="-1:${role}" aria-label="أنقص دورة">−</button><output>${arNum(n)}<small>/${arNum(rt)}</small></output><button data-round="1:${role}" aria-label="قرأتها كلها مرة">+</button></div></div>
      <details class="more pbp" data-pbp="${role}" ${pbpOpen.has(role) ? "open" : ""}><summary>صفحة صفحة</summary><div class="pchips">${pgs.map((x) => chip(x, (role === "near" ? d.nearDone : d.farDone).includes(x), role)).join("")}</div></details>`;
  };
  const at = sheetAt("ورد الحفظ");
  const body = openSheet("ورد الحفظ", `
    ${lateDone(plan) ? `<div class="set exrow"><span>أتممت الورد المتأخر ✓<small>هذا كان ورد يومٍ سابق. ورد اليوم جاهز متى أردت</small></span><button class="btn primary" id="hz-today">افتح ورد اليوم</button></div>`
      : d.late && plan.strict ? `<p class="note held">هذا ورد يومٍ سابق لم يتمّ. لا يفتح ورد جديد حتى تتمّه كله (من قيود خطتك).</p>` : ""}
    <div class="ring-row"><svg viewBox="0 0 54 54"><circle class="rb" cx="27" cy="27" r="22"/><circle class="rf" cx="27" cy="27" r="22" pathLength="100" stroke-dasharray="${pct} 100"/></svg>
      <span><b>${pct >= 100 ? "أتممت ورد اليوم ✓" : `ورد اليوم: ${arNum(pct)}٪`}</b><small>${plan.memorized.length ? `محفوظك ${arNum(plan.memorized.length)} من ٦٠٤ صفحة` : "لم تكتمل أول صفحة بعد"}</small></span></div>
    ${(() => {
      // each part of the wird a card like the home-screen widget's rows: where it stands, and one button for its next
      // step (read, then recite from memory, then the quiz). Counting by hand is folded under «تعديل يدوي».
      // what is recited from memory, after the reading: each a step with its own button
      const rows: Record<"new" | "near" | "far", string[]> = { new: [], near: [], far: [] };
      const row = (k: "new" | "near" | "far", title: string, sub: string, btn: string) => rows[k].push(`<div class="set exrow"><span>${title}<small>${sub}</small></span>${btn}</div>`);
      const again = (pgs: number[]) => (pgs.some((x) => mustRead(plan).includes(x)) ? " · راجعها من المصحف ثم أعد" : "");
      if (plan.test?.new) for (const p of d.newPages) row("new", `تسميع الجديد · صفحة ${arNum(p)}`, d.tested?.includes(p) ? "اجتزته ✓" : needTest(plan, p) ? `غيباً والمصحف مخفي · أقصى الأخطاء ${arNum(testMax(plan, "new"))}${again([p])}` : "بعد إتمام التكرار", needTest(plan, p) ? `<button class="btn" data-tasmee="${p}">${ICON.mic} ابدأ</button>` : "");
      for (const r of ["near", "far"] as const) {
        const nm = r === "near" ? "الجوار" : "المراجعة", ts = tasmeeOf(plan, r), ready = readDone(plan, r);
        if (ts.all.length) { const nx = ts.left.find((p) => needTest(plan, p)); row(r, `تسميع ${nm}`, !ts.left.length ? "اجتزته ✓" : `${ts.all.length > 1 ? `بقي ${pagesN(ts.left.length)} · ` : ""}صفحة صفحة، غيباً · أقصى الأخطاء ${arNum(testMax(plan, r))} للصفحة${nx ? again([nx]) : " · بعد قراءتها"}`, nx ? `<button class="btn" data-tasmee="${nx}">${ICON.mic} ابدأ</button>` : ""); }
        if (hasQuiz(plan, r)) row(r, `اختبار ${nm}`, quizOk(plan, r) ? "اجتزته ✓ · الإعادة للتجربة ونتيجتك محفوظة" : `${plural(quizSize(plan, r).n, "سؤال واحد", "سؤالان", "أسئلة", "سؤالاً")}، كل سؤال ${qlenName(quizSize(plan, r).len)} · أقصى الأخطاء ${arNum(testMax(plan, r, true))}${ready ? again(r === "near" ? near : d.farPages) : ` · بعد إتمام قراءة ${nm}`}`, quizOk(plan, r) ? `<button class="btn" data-quiz="${r}" data-again="1">${ICON.target} أعد</button>` : ready ? `<button class="btn" data-quiz="${r}">${ICON.target} ابدأ</button>` : "");
      }
      const wr = allRows(plan);
      const newCards = d.newPages.length ? d.newPages.map((p) => {
      const n = d.reps[p] ?? 0;
      const sp = d.half ? pageSplit(p) : null;
      const seg = sp ? (d.half === 1 ? `من أول الصفحة إلى آية ${arNum(ayahAt(sp.id).a)}` : `من بعد آية ${arNum(ayahAt(sp.id).a)} إلى آخر الصفحة`) : "";
      return `<div class="newcard ${n >= t ? "done" : ""}"><button class="nc-main" data-page="${p}"><span class="nc-pg">صفحة ${arNum(p)}${d.half ? ` · ${halfName(d.half)}` : ""}</span><span class="qtxt">${d.half === 2 && sp ? wordsAfter(sp) : pageFirstWords(p)}…</span><small>${seg || pageLabel(p)}</small>${(() => { const dr = drillOf(p); return dr ? `<small class="nc-drill">بالربط: ${dr.step.label} · ${arNum(dr.at.s + 1)} من ${arNum(dr.steps.length)} خطوات</small>` : ""; })()}${n >= t ? `<small class="nc-drill">تمّت القراءة ✓</small>` : ""}</button>
        <div class="nc-count"><button data-rep="-1:${p}" aria-label="أنقص">−</button><output>${arNum(Math.min(n, t))}<small>/${arNum(t)}</small></output><button data-rep="1:${p}" aria-label="زد">+</button></div></div>`;
    }).join("") : d.heldPages?.length ? `<p class="note held">بقي من مراجعة يومٍ سابق شيء، فالجديد (${d.half ? `${halfName(d.half)} من ` : ""}صفحة ${d.heldPages.map(arNum).join(" و")}) ينتظر حتى تتمّ الجوار والمراجعة، كما اخترت في إعدادات الخطة.</p>` : `<p class="note">${plan.memorized.length >= TOTAL_PAGES ? "أتممت حفظ القرآن كله، بارك الله لك. بقي لك الجوار والمراجعة." : "لا جديد اليوم."}</p>`;
      const part = (k: "new" | "near" | "far", icon: string, name: string, manual: string) => {
        const r = wr.find((x) => x.go === `go:${k}`);
        if (!r) return "";
        const owes = rows[k].length > 0 && !r.done && !r.x;
        const state = r.done ? "تمّ ✓" : r.x ? `${r.n && !/^[٠0]\//.test(r.n) ? `قرأت ${r.n.replace("/", " من ")}` : "لم يُقرأ بعد"}${rows[k].length ? ` · ثم ${k === "new" || tasmeeOf(plan, k as "near" | "far").all.length ? "تسميعه" : "اختباره"} غيباً` : ""}` : `قُرئ ✓${owes ? ` · بقي ${r.a === "اختبار" ? "الاختبار" : "التسميع"}` : ""}`;
        return `<div class="wpart${r.done ? " done" : ""}">
          <div class="wp-top"><span class="wp-ic">${icon}</span><span class="wp-t"><b>${name}</b><small>${r.s}</small></span>
            ${r.done ? `<span class="wp-ok">${ICON.check}</span>` : `${r.x ? `<button class="wp-b" data-done3="${k}">أتممت</button>` : owes ? `<button class="wp-b" data-sheikh="${k}">عند شيخ</button>` : ""}<button class="wp-b go" data-go3="${k}" ${k === "new" ? 'id="hz-go"' : ""}>${r.a || "ابدأ"}</button>`}</div>
          <details class="wp-more" data-pbp="m-${k}" ${pbpOpen.has(`m-${k}`) || foldsOpen ? "open" : ""}><summary><span>${state}</span><em>تعديل يدوي</em></summary>${manual}${rows[k].join("")}</details></div>`;
      };
      const held = !d.newPages.length && d.heldPages?.length;
      const out = (d.newPages.length ? part("new", ICON.book, "الجديد", newCards) : held ? `<div class="wpart"><div class="wp-top"><span class="wp-ic">${ICON.book}</span><span class="wp-t"><b>الجديد</b><small>صفحة ${d.heldPages!.map(arNum).join(" و")}</small></span></div><p class="note held" style="margin:8px 0 10px">ينتظر حتى تتمّ الجوار والمراجعة، كما اخترت في إعدادات الخطة.</p></div>` : newCards)
        + (plan.near && near.length ? part("near", ICON.layers, "الجوار", revCard("near", near)) : "")
        + (d.farPages.length ? part("far", ICON.repeat, "المراجعة", revCard("far", d.farPages)) : "");
      return out;
    })()}
    <div class="btns">
      <button class="btn" id="hz-map">${ICON.grid} المحفوظ</button>
      <button class="btn" id="hz-edit">${ICON.sliders} إعدادات الخطة</button>
    </div>`, { tall: true, back: hifzHub });
  body.scrollTop = at; // (a tap in the sheet does not send it back to its top)
  wireGo(body);
  body.querySelectorAll<HTMLElement>("[data-go3]").forEach((b) => (b.onclick = () => startWird(b.dataset.go3 as "new" | "near" | "far")));
  body.querySelectorAll<HTMLElement>("[data-done3]").forEach((b) => (b.onclick = () => { const k = b.dataset.done3!; confirmDone(k, k === "new" ? "الجديد" : k === "near" ? "الجوار" : "المراجعة", hifzSheet, true); }));
  document.getElementById("hz-today")?.addEventListener("click", () => { openToday(ensureDay(loadPlan())); syncSeg(); syncReminder(); hifzSheet(); });
  body.querySelectorAll<HTMLElement>("[data-quiz]").forEach((b) => (b.onclick = () => revQuiz(b.dataset.quiz as "near" | "far", !!b.dataset.again)));
  body.querySelectorAll<HTMLElement>("[data-tasmee]").forEach((b) => (b.onclick = () => tasmeePage(Number(b.dataset.tasmee))));
  body.querySelectorAll<HTMLDetailsElement>("[data-pbp]").forEach((el) => (el.ontoggle = () => { if (el.open) pbpOpen.add(el.dataset.pbp!); else pbpOpen.delete(el.dataset.pbp!); try { localStorage.setItem("tasmee.pbp", JSON.stringify([...pbpOpen])); } catch { /* full */ } }));
  body.querySelectorAll<HTMLElement>("[data-round]").forEach((b) => (b.onclick = () => {
    const [dv, role] = b.dataset.round!.split(":") as [string, "near" | "far"];
    const pl = ensureDay(loadPlan());
    const before = planNow();
    if (dv === "1") {
      if (readDone(pl, role)) return;
      if (bumpReview(pl, role)) toast(`أتممت المراجعة ✓ ظهر جديد اليوم`, "", 3000);
      undoToast(`حُسبت قراءة ${role === "near" ? "للجوار كله" : "للمراجعة كلها"}`, () => undoPlan(before), 6000);
    } else unbumpReview(pl, role);
    syncSeg(); syncReminder(); hifzSheet();
  }));
  $("hz-map").onclick = () => mapView(hifzSheet);
  body.querySelectorAll<HTMLElement>("[data-sheikh]").forEach((b) => (b.onclick = () => sheikhDone(b.dataset.sheikh as "new" | "near" | "far")));
  $("hz-edit").onclick = () => hifzSetup(true);
  body.querySelectorAll<HTMLElement>("[data-rep]").forEach((b) => (b.onclick = () => {
    const [dv = NaN, pg = NaN] = b.dataset.rep!.split(":").map(Number);
    const pl = ensureDay(loadPlan());
    if (!pl.day!.newPages.includes(pg)) return hifzSheet(); // (the day turned while the sheet was open)
    const was = pl.day!.reps[pg] ?? 0;
    pl.day!.reps[pg] = Math.max(0, Math.min(t, was + dv));
    if (pl.day!.reps[pg] !== was) logW(`قراءة الجديد · صفحة ${arNum(pg)}: ${arNum(pl.day!.reps[pg]!)} من ${arNum(t)}`, { by: "hand", day: pl.day!.key, ...(pl.day!.reps[pg]! >= t ? { ok: true } : {}) });
    savePlan(pl); syncSeg(); syncReminder(); hifzSheet();
  }));
  body.querySelectorAll<HTMLElement>("[data-tick]").forEach((b) => (b.onclick = () => {
    const [kind, pgs] = b.dataset.tick!.split(":");
    const pg = Number(pgs);
    const pl = ensureDay(loadPlan());
    const list = kind === "near" ? pl.day!.nearDone : pl.day!.farDone;
    const i = list.indexOf(pg);
    if (!(kind === "near" ? nearPages(pl) : pl.day!.farPages).includes(pg)) return hifzSheet(); // (the day turned while the sheet was open)
    if (i >= 0) return; // (its times are done: − takes one back)
    const rel = !!recordPass(pl, pg).released;
    if (rel || releaseHeld(pl)) toast(`أتممت المراجعة ✓ ظهر جديد اليوم`, "", 3000);
    // (a tap by mistake is taken back with the − beside it)
    syncSeg(); syncReminder(); hifzSheet();
  }));
  body.querySelectorAll<HTMLElement>("[data-untick]").forEach((b) => (b.onclick = () => {
    const [kind, pgs] = b.dataset.untick!.split(":") as [("near" | "far"), string];
    unpassPage(ensureDay(loadPlan()), kind, Number(pgs));
    syncSeg(); syncReminder(); hifzSheet();
  }));
}
/** memorized pages chosen by surah, juz or a stretch of pages: tap the kind, tick what you want, then «أضف».
 *  `has` marks what is already memorized; `apply` gets the pages (and whether to add or remove them). */
export function memPicker(host: HTMLElement, has: (pg: number) => boolean, apply: (pgs: number[], on: boolean) => void | boolean | Promise<void | boolean>, opts: { remove?: boolean; map?: () => void } = {}) {
  const span = (a: number, b: number) => { const r: number[] = []; for (let x = a; x <= b; x++) r.push(x); return r; };
  const suPages = (su: number) => span(surahFirstPage(su), pageOf(surahAt(su).first + surahAt(su).n - 1));
  const juPages = (j: number) => span(juzFirstPage(j), j < 30 ? juzFirstPage(j + 1) - 1 : TOTAL_PAGES);
  const pickS = new Set<number>(), pickJ = new Set<number>();
  let by: "" | "s" | "j" | "p" = "";
  host.innerHTML = `<div class="mpk">
    <div class="mpk-by"><button data-v="s">سورة<em></em></button><button data-v="j">جزء<em></em></button><button data-v="p">صفحات<em></em></button>${opts.map ? `<button data-map>صفحة صفحة</button>` : ""}</div>
    <div class="mpk-panel" id="mpk-s" hidden><div class="mpk-grid su">${surahs.map((x, i) => `<button data-s="${i + 1}"><i></i><span>${arNum(i + 1)}. ${x.name}</span></button>`).join("")}</div></div>
    <div class="mpk-panel" id="mpk-j" hidden><div class="mpk-grid ju">${Array.from({ length: 30 }, (_, j) => `<button data-j="${j + 1}"><i></i><span>الجزء ${arNum(j + 1)}</span></button>`).join("")}</div></div>
    <div class="mpk-panel" id="mpk-p" hidden><div class="mpk-pp"><span>من صفحة</span><input class="sel pg-in" id="mpk-a" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" aria-label="من صفحة"><span>إلى</span><input class="sel pg-in" id="mpk-b" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" aria-label="إلى صفحة"></div></div>
    <p class="note calc" id="mpk-sum" hidden></p>
    <div class="btns" id="mpk-btns" hidden><button class="btn primary" id="mpk-add">${ICON.plus} ${opts.remove ? "أضف إلى المحفوظ" : "أضف"}</button>${opts.remove ? `<button class="btn" id="mpk-rm">أزل من المحفوظ</button>` : ""}</div>
  </div>`;
  const q = <T extends HTMLElement>(sel: string) => host.querySelector<T>(sel)!;
  const rangeNow = (): number[] => {
    const va = q<HTMLInputElement>("#mpk-a").value, vb = q<HTMLInputElement>("#mpk-b").value;
    if (!va && !vb) return [];
    const a = Math.round(Number(va || vb)), b = Math.round(Number(vb || va));
    return a >= 1 && b <= TOTAL_PAGES && a <= b ? span(a, b) : [];
  };
  // (whatever was ticked under the three kinds goes together: nothing is dropped by looking at another kind)
  const pagesNow = (): number[] => {
    const set = new Set<number>();
    pickS.forEach((su) => suPages(su).forEach((x) => set.add(x)));
    pickJ.forEach((j) => juPages(j).forEach((x) => set.add(x)));
    rangeNow().forEach((x) => set.add(x));
    return [...set].sort((a, b) => a - b);
  };
  const draw = () => {
    host.querySelectorAll<HTMLElement>(".mpk-by button[data-v]").forEach((b) => b.classList.toggle("on", b.dataset.v === by));
    (["s", "j", "p"] as const).forEach((k) => (q(`#mpk-${k}`).hidden = by !== k));
    host.querySelectorAll<HTMLElement>("[data-s]").forEach((b) => { const su = Number(b.dataset.s); b.classList.toggle("on", pickS.has(su)); b.classList.toggle("have", suPages(su).every(has)); });
    host.querySelectorAll<HTMLElement>("[data-j]").forEach((b) => { const j = Number(b.dataset.j); b.classList.toggle("on", pickJ.has(j)); b.classList.toggle("have", juPages(j).every(has)); });
    const pg = pagesNow(), sum = q("#mpk-sum"), rg = rangeNow();
    host.querySelectorAll<HTMLElement>(".mpk-by button[data-v]").forEach((b) => { const n = b.dataset.v === "s" ? pickS.size : b.dataset.v === "j" ? pickJ.size : rg.length ? 1 : 0; b.classList.toggle("has", n > 0); b.querySelector("em")!.textContent = n && b.dataset.v !== "p" ? arNum(n) : n ? "✓" : ""; });
    sum.hidden = !by && !pg.length; q("#mpk-btns").hidden = !by && !pg.length;
    const parts = [pickS.size ? plural(pickS.size, "سورة واحدة", "سورتان", "سور", "سورة") : "", pickJ.size ? plural(pickJ.size, "جزء واحد", "جزءان", "أجزاء", "جزءاً") : "", rg.length ? (rg.length === 1 ? `الصفحة ${arNum(itemAt(rg, 0))}` : `الصفحات ${arNum(itemAt(rg, 0))}–${arNum(itemAt(rg, rg.length - 1))}`) : ""].filter(Boolean);
    const haveN = pg.filter(has).length;
    sum.textContent = !pg.length ? (by === "p" ? "اكتب رقم أول صفحة وآخر صفحة" : by === "s" ? "اضغط على السور التي تحفظها" : "اضغط على الأجزاء التي تحفظها")
      : `اخترت ${parts.join(" و")}: ${pagesN(pg.length)}${haveN === pg.length ? "، كلها في محفوظك" : haveN ? `، منها ${arNum(haveN)} في محفوظك` : ""}`;
  };
  host.querySelector<HTMLElement>("[data-map]")?.addEventListener("click", () => { by = ""; draw(); opts.map!(); });
  host.querySelectorAll<HTMLElement>(".mpk-by button[data-v]").forEach((b) => (b.onclick = () => { by = by === b.dataset.v ? "" : (b.dataset.v as "s" | "j" | "p"); draw(); }));
  host.querySelectorAll<HTMLElement>("[data-s]").forEach((b) => (b.onclick = () => { const su = Number(b.dataset.s); if (!pickS.delete(su)) pickS.add(su); draw(); }));
  host.querySelectorAll<HTMLElement>("[data-j]").forEach((b) => (b.onclick = () => { const j = Number(b.dataset.j); if (!pickJ.delete(j)) pickJ.add(j); draw(); }));
  q<HTMLInputElement>("#mpk-a").oninput = q<HTMLInputElement>("#mpk-b").oninput = draw;
  const clear = () => { pickS.clear(); pickJ.clear(); q<HTMLInputElement>("#mpk-a").value = ""; q<HTMLInputElement>("#mpk-b").value = ""; by = ""; draw(); };
  const go = async (on: boolean) => {
    const pg = pagesNow();
    if (!pg.length) return void toast(by === "p" ? "اكتب أرقام صفحات من ١ إلى ٦٠٤" : "اختر شيئاً أولاً");
    // (the pages are cleared only once they were taken: a question answered «لا» leaves what was ticked)
    if ((await apply(pg, on)) !== false) clear();
  };
  q("#mpk-add").onclick = () => go(true);
  if (opts.remove) q("#mpk-rm").onclick = () => go(false);
  draw();
  return { redraw: draw, pending: pagesNow, clear };
}

/** «عند شيخ»: the part's recital from memory (or its quiz) was done before a teacher: counted as passed, and so written
 *  in سجل الأوراد. With «تراجع». */
async function sheikhDone(k: "new" | "near" | "far") {
  if (live) return void toast("أوقف التلاوة أولاً");
  const name = k === "new" ? "الجديد" : k === "near" ? "الجوار" : "المراجعة";
  const pl0 = ensureDay(loadPlan());
  const quiz = k !== "new" && hasQuiz(pl0, k) && !quizOk(pl0, k);
  const what = quiz ? `اختبار ${name}` : `تسميع ${name}`;
  const { ask } = await import("./common");
  if (!(await ask(`سمّعت ${name} عند شيخ؟`, `يُحسب <strong>${what}</strong> مجتازاً اليوم، ويُكتب في سجل الأوراد أنه عند شيخ.`, "نعم، اجتزته", { no: "لا" }))) return;
  const keys = ["tasmee.hifz", WLOG, WDAYS], before = keys.map((x) => localStorage.getItem(x));
  const pl = ensureDay(loadPlan()), d = pl.day!;
  if (k === "new") { for (const p of d.newPages) if (!d.tested?.includes(p)) markTested(pl, p); }
  else { for (const p of tasmeeOf(pl, k).left) markTested(pl, p); if (hasQuiz(pl, k) && !quizOk(pl, k)) quizPassed(pl, k); }
  releaseHeld(pl); savePlan(pl);
  logW(`${what}: اجتزته عند شيخ`, { ok: true, by: "sheikh", day: d.key });
  syncSeg(); syncReminder(); hifzSheet();
  undoToast(`حُسب ${what} مجتازاً عند شيخ ✓`, () => { keys.forEach((x, i) => (before[i] == null ? localStorage.removeItem(x) : localStorage.setItem(x, before[i]!))); syncSeg(); syncReminder(); hifzSheet(); }, 8000);
}
