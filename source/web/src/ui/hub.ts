// الأوراد: the list of today's wirds.
import { stats, state } from "../store";
import { ensureDay, loadPlan, dayProgress, pagesN } from "../hifz";
import { khatmToday, loadKhatm, khatmDay } from "../khatm";
import { ICON, openSheet, toast, closeSheet, S } from "./common";
import { ensureThabit, loadThabit, thabitProgress } from "../thabit";
import { arNum, surahName, ayahAt, pageRange, pageOf } from "../data";
import { thabitLine, thabitSheet } from "./thabit";
import { plural } from "./shared";
import { shell, loadRems, remSummary, remindersSheet } from "./widget";
import { hifzSheet } from "./wird";
import { khatmSheet } from "./khatm";
import { mapView } from "./memmap";
import { quizMe } from "./exam";
import { historyView, reviewView } from "./history";
import { downloadsView, bookmarksView } from "./downloads";
import { settingsSheet } from "./settings";
import { live, starting } from "./live";
import { mushaf, player } from "./app";

/** الأوراد: today's two wirds as cards (what is left, and one button to start), then the tools as small tiles */
export function hifzHub() {
  const st = stats();
  const plan = ensureDay(loadPlan());
  const hp = dayProgress(plan);
  const k = khatmToday(loadKhatm()), kd = khatmDay(k);
  const last = lastRecited();
  const bar = (done: number, total: number) => `<div class="wbar"><i style="width:${total ? Math.min(100, Math.round((done / total) * 100)) : 0}%"></i></div>`;
  const card = (f: string, icon: string, t: string, on: boolean, done: boolean, line: string, d: number, tot: number, idle: string) =>
    `<button class="wcard${done ? " done" : ""}" data-f="${f}"><span class="ti">${done ? ICON.check : icon}</span>
      <span class="main"><b>${t}</b><small>${on ? line : idle}</small>${on ? bar(d, tot) : ""}</span>
      <span class="go">${on ? (done ? "تم" : "افتح") : "ابدأ"}</span></button>`;
  const tile = (f: string, icon: string, t: string, sub = "") => `<button class="wtile" data-f="${f}"><span class="ti">${icon}</span><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</button>`;
  const hDone = hp.total > 0 && hp.done >= hp.total;
  const th = ensureThabit(loadThabit(), plan.memorized), tp = thabitProgress(th);
  const tDone = tp.total > 0 && tp.done >= tp.total;
  // only the wirds the reciter keeps; the others are a tap away under «إضافة ورد»
  const kept = [plan.enabled, th.enabled, k.enabled].filter(Boolean).length;
  const body = openSheet("الأوراد", `
    <h3 class="wh">ورد اليوم</h3>
    ${kept ? "" : `<p class="note">لم تضف ورداً بعد. أضف ورد الحفظ، أو التثبيت، أو الختمة، أو أكثر من واحد.</p>`}
    ${plan.enabled ? card("hifz", ICON.book, "ورد الحفظ", true, hDone, hDone ? "أتممت ورد اليوم" : `أنجزت ${arNum(hp.total ? Math.round((hp.done / hp.total) * 100) : 0)}٪ من ورد اليوم`, hp.done, hp.total, "") : ""}
    ${th.enabled ? card("thabit", ICON.layers, "ورد التثبيت", true, tDone, tDone ? "أتممت ورد اليوم" : thabitLine(th), tp.done, tp.total, "") : ""}
    ${k.enabled ? card("khatm", ICON.repeat, "ورد الختمة", true, kd.met, kd.met ? "أتممت ورد اليوم" : `${arNum(kd.read)} من ${arNum(kd.goal)} صفحة · التالية ${arNum(k.pos)}`, kd.read, kd.goal, "") : ""}
    ${kept < 3 ? `<button class="${kept ? "add-wird" : "btn primary wide"}" data-f="addwird">${ICON.plus} إضافة ورد</button>` : ""}
    <h3 class="wh">أدوات</h3>
    <div class="wgrid">
      ${tile("resume", ICON.play, "أكمل تلاوتي", last ? `${surahName(ayahAt(last).s)} ${arNum(ayahAt(last).a)}` : "")}
      ${tile("quiz", ICON.target, "اختبرني")}
      ${tile("map", ICON.grid, "المحفوظ", plan.memorized.length ? pagesN(plan.memorized.length) : "")}
      ${tile("history", ICON.chart, "السجل", st.sessions ? `${plural(st.sessions, "تلاوة واحدة", "تلاوتان", "تلاوات", "تلاوة")}` : "")}
      ${tile("review", ICON.x, "أخطائي", st.weak.length ? plural(st.weak.length, "موضع", "موضعان", "مواضع", "موضعاً") : "")}
      ${shell()?.setReminders ? tile("rem", ICON.bell, "التذكيرات", loadRems().some((r) => r.on) ? remSummary() : "") : ""}
    </div>`);
  wireFeatureRows(body);
}
/** the wirds not yet kept, to start one */
export function addWird() {
  const plan = loadPlan(), th = loadThabit(), k = loadKhatm();
  const row = (f: string, icon: string, t: string, sub: string) =>
    `<li><button class="frow" data-f="${f}"><span class="ti">${icon}</span><span class="main"><b>${t}</b><small>${sub}</small></span><span class="chev">‹</span></button></li>`;
  const body = openSheet("إضافة ورد", `<ul class="flist">
    ${plan.enabled ? "" : row("hifz", ICON.book, "ورد الحفظ", "حفظ جديد كل يوم، مع الجوار والمراجعة")}
    ${th.enabled ? "" : row("thabit", ICON.layers, "ورد التثبيت", "لمن حفظ: صفحات من محفوظه يكررها كل يوم")}
    ${k.enabled ? "" : row("khatm", ICON.repeat, "ورد الختمة", "قراءة يومية حتى تختم القرآن")}
  </ul>`, { back: hifzHub });
  wireFeatureRows(body);
}
/** the furthest ayah of the last recitation that was heard (a mistake marked by hand has no recitation) */
export function lastRecited() {
  for (let i = state.sessions.length - 1; i >= 0; i--) if (state.sessions[i].ayahs.length) return Math.max(...state.sessions[i].ayahs);
  return 0;
}
export function wireFeatureRows(body: HTMLElement) {
  const last = lastRecited();
  body.querySelectorAll<HTMLElement>("[data-f]").forEach((b) => (b.onclick = () => {
    const f = b.dataset.f;
    if (f === "hifz") hifzSheet();
    else if (f === "khatm") khatmSheet();
    else if (f === "thabit") thabitSheet();
    else if (f === "addwird") addWird();
    else if (f === "map") mapView();
    else if (f === "quiz") quizMe();
    else if (f === "rem") remindersSheet();
    else if (f === "history") historyView();
    else if (f === "review") reviewView();
    else if (f === "downloads") downloadsView(settingsSheet);
    else if (f === "bookmarks") bookmarksView();
    else if (f === "listen") {
      if (live || starting) return toast("أوقف التلاوة أولاً ثم استمع");
      closeSheet(); const [from, to] = pageRange(mushaf.page); player.play(from, to);
    }
    else if (f === "resume" && !last) toast("لا تلاوة سابقة بعد. اضغط المايك وابدأ من أي موضع", "", 3000);
    else if (f === "resume" && last) { closeSheet(); const nx = Math.min(6236, last + 1); S.resumeAt = nx; mushaf.go(pageOf(nx)); setTimeout(() => mushaf.flash(nx), 350); }
  }));
}
