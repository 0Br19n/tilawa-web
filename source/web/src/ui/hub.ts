// الأوراد: the list of today's wirds.
import { talqinSheet } from "./talqin";
import { syncLock } from "./lock";
import { downloadsView, historyView, mapView, reviewView } from "./lazy";
import { stats, state } from "../store";
import { ensureDay, loadPlan, dayProgress, pagesN, ofPages } from "../hifz";
import { khatmToday, loadKhatm, khatmDay, khatmIds, khatmName, dropKhatm, addKhatm, useKhatm } from "../khatm";
import { ICON, openSheet, toast, closeSheet, S, esc } from "./common";
import { ensureThabit, loadThabit, thabitProgress, thabitIds, thabitName, dropThabit, addThabit, useThabit } from "../thabit";
import { arNum, pageRange, pageOf } from "../data";
import { thabitLine, thabitSheet, startThabit } from "./thabit";
import { plural } from "./shared";
import { shell, loadRems, remSummary, remindersSheet, useWird } from "./widget";
import { hifzSheet, startWird } from "./wird";
import { khatmSheet, khatmGo } from "./khatm";
import { quizMe } from "./exam";
import { settingsSheet } from "./settings";
import { live, starting } from "./live";
import { mushaf, player } from "./app";
import { bookmarksView } from "./listen";

/** الأوراد: today's two wirds as cards (what is left, and one button to start), then the tools as small tiles */
export function hifzHub() {
  syncLock(); // (a wird edited or stopped: the lock follows its pages, or ends)
  const st = stats();
  const plan = ensureDay(loadPlan());
  const hp = dayProgress(plan);
  // (7.31: several ورد تثبيت and ورد ختمة; one of the added ones left without being set up is cleared away)
  for (const id of thabitIds()) if (id && !loadThabit(id).enabled) dropThabit(id);
  for (const id of khatmIds()) if (id && !loadKhatm(id).enabled) dropKhatm(id);
  const ks = khatmIds().map((id) => khatmToday(loadKhatm(id))).filter((x) => x.enabled);
  const bar = (done: number, total: number) => `<div class="wbar"><i style="width:${total ? Math.min(100, Math.round((done / total) * 100)) : 0}%"></i></div>`;
  // Each wird a card in two parts (7.29, the owner): the yellow button goes on with today's wird from where it stopped
  // (the reading in the wird's order, then what is recited from memory), and the rest of the card opens the wird's
  // sheet. A wird done for today says so, and its button opens the sheet too.
  const card = (f: string, icon: string, t: string, done: boolean, line: string, d: number, tot: number) =>
    `<div class="wcard${done ? " done" : ""}"><button class="wc-main" data-f="${f}"><span class="ti">${done ? ICON.check : icon}</span>
      <span class="main"><b>${t}</b>${done ? "" : `<small>${line}</small>`}${bar(d, tot)}</span></button>
      <button class="go" data-go="${f}">${done ? "تمّ ورد اليوم ✓" : d > 0 ? "أكمل" : "ابدأ"}</button></div>`;
  const tile = (f: string, icon: string, t: string, sub = "") => `<button class="wtile" data-f="${f}"><span class="ti">${icon}</span><b>${t}</b>${sub ? `<small>${sub}</small>` : ""}</button>`;
  const hDone = hp.total > 0 && hp.done >= hp.total;
  const ths = thabitIds().map((id) => ensureThabit(loadThabit(id), plan.memorized)).filter((x) => x.enabled);
  // only the wirds the reciter keeps; the others are a tap away under «إضافة ورد»
  const kept = (plan.enabled ? 1 : 0) + ths.length + ks.length;
  const wk = (kind: string, id?: string) => (id ? `${kind}.${id}` : kind);
  const body = openSheet("الأوراد", `
    <h3 class="wh">ورد اليوم</h3>
    ${kept ? "" : `<p class="note">لم تضف ورداً بعد: للحفظ، أو التثبيت، أو الختمة.</p>`}
    ${plan.enabled ? card("hifz", ICON.book, "ورد الحفظ", hDone, `أنجزت ${arNum(hp.total ? Math.round((hp.done / hp.total) * 100) : 0)}٪ من ورد اليوم`, hp.done, hp.total) : ""}
    ${ths.map((th) => { const tp = thabitProgress(th); return card(wk("thabit", th.id), ICON.layers, esc(thabitName(th)), tp.total > 0 && tp.done >= tp.total, thabitLine(th), tp.done, tp.total); }).join("")}
    ${ks.map((k) => { const kd = khatmDay(k); return card(wk("khatm", k.id), ICON.repeat, esc(khatmName(k)), kd.met, `${arNum(kd.read)} من ${ofPages(kd.goal)} · التالية ${arNum(k.pos)}`, kd.read, kd.goal); }).join("")}
    <div class="wrow"><button class="${kept ? "add-wird" : "btn primary wide"}" data-f="addwird">${ICON.plus} إضافة ورد</button>
      ${lastRecited() ? `<button class="add-wird res" data-f="resume">${ICON.play} أكمل من حيث توقفت</button>` : ""}</div>
    <h3 class="wh">أدوات</h3>
    <div class="wgrid">
      ${tile("talqin", ICON.headph, "التلقين", "يقرأ القارئ وتعيد بعده")}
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
  const plan = loadPlan();
  const row = (f: string, icon: string, t: string, sub: string) =>
    `<li><button class="frow" data-f="${f}"><span class="ti">${icon}</span><span class="main"><b>${t}</b><small>${sub}</small></span><span class="chev">‹</span></button></li>`;
  const body = openSheet("إضافة ورد", `<ul class="flist">
    ${plan.enabled ? "" : row("hifz", ICON.book, "ورد الحفظ", "حفظ جديد كل يوم، مع الجوار والمراجعة")}
    ${loadThabit("").enabled ? row("newthabit", ICON.layers, "ورد تثبيت آخر", "لمن حفظ: صفحات من محفوظه يكررها كل يوم") : row("thabit", ICON.layers, "ورد التثبيت", "لمن حفظ: صفحات من محفوظه يكررها كل يوم")}
    ${loadKhatm("").enabled ? row("newkhatm", ICON.repeat, "ورد ختمة آخر", "قراءة يومية حتى تختم القرآن") : row("khatm", ICON.repeat, "ورد الختمة", "قراءة يومية حتى تختم القرآن")}
  </ul>`, { back: hifzHub });
  wireFeatureRows(body);
}
/** the furthest ayah of the last recitation that was heard (a mistake marked by hand has no recitation) */
export function lastRecited() {
  const last = [...state.sessions].reverse().find((s) => s.ayahs.length && s.kind !== "quiz");
  return last?.ayahs[last.ayahs.length - 1] ?? 0;
}
export function wireFeatureRows(body: HTMLElement) {
  const last = lastRecited();
  // «أكمل»: today's wird goes on from where it stopped
  body.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => (b.onclick = () => {
    const f = useWird(b.dataset.go ?? ""); // (which ورد تثبيت or ورد ختمة the card is)
    // (a wird done for today: its button opens its sheet, like the rest of the card)
    if (b.closest(".wcard")?.classList.contains("done")) return void (f === "hifz" ? hifzSheet() : f === "thabit" ? thabitSheet() : khatmSheet());
    if (live || starting) return void toast("أوقف التلاوة أولاً");
    if (f === "hifz") startWird(); else if (f === "thabit") startThabit(); else if (f === "khatm") khatmGo();
  }));
  body.querySelectorAll<HTMLElement>("[data-f]").forEach((b) => (b.onclick = () => {
    const f = useWird(b.dataset.f ?? "");
    if (f === "hifz") hifzSheet();
    else if (f === "khatm") khatmSheet();
    else if (f === "thabit") thabitSheet();
    // «إضافة ورد»: the first of its kind, or one more beside those kept
    else if (f === "newthabit") { useThabit(addThabit()); thabitSheet(); }
    else if (f === "newkhatm") { useKhatm(addKhatm()); khatmSheet(); }
    else if (f === "addwird") addWird();
    else if (f === "map") mapView();
    else if (f === "quiz") quizMe();
    else if (f === "rem") remindersSheet();
    else if (f === "history") historyView();
    else if (f === "review") reviewView();
    else if (f === "downloads") downloadsView(settingsSheet);
    else if (f === "bookmarks") bookmarksView();
    else if (f === "listen") {
      if (live || starting) return void toast("أوقف التلاوة أولاً ثم استمع");
      closeSheet(); const [from, to] = pageRange(mushaf.page); player.play(from, to);
    }
    else if (f === "talqin") talqinSheet();
    else if (f === "resume" && !last) toast("لا تلاوة سابقة بعد. اضغط المايك وابدأ من أي موضع", "", 3000);
    else if (f === "resume" && last) {
      const nx = Math.min(6236, last + 1);
      if (!mushaf.shows(pageOf(nx))) return void toast("المصحف على صفحات الورد الآن<br><small>اخرج من الورد بـ✕ أعلى الصفحة ثم أكمل تلاوتك</small>", "", 3400);
      closeSheet(); S.resumeAt = nx; mushaf.go(pageOf(nx)); setTimeout(() => mushaf.flash(nx), 350);
    }
  }));
}
