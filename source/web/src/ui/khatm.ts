// ورد الختمة: its sheet and setup.
import { lockWird, unlockWird, lockDone, syncLock, unlockIf, wirdReadingLeft } from "./lock";
import { loadKhatm, khatmDay, khatmToday, khatmPass, daysLeft, saveKhatm, khatmGoal, startKhatm, khatmIds, khatmName, dropKhatm, useKhatm, type Khatm } from "../khatm";
import { mushaf } from "./app";
import { syncReminder, pageLabel, confirmDone } from "./widget";
import { toast, closeSheet, openSheet, ICON, $, S, undoToast, ask, esc } from "./common";
import { arNum, pageRange, TOTAL_PAGES, pageNames, uniqName } from "../data";
import { startLive, stopLive, passageFrom, live, starting } from "./live";
import { plural } from "./shared";
import { hifzHub } from "./hub";
import { pagesN, ofPages } from "../hifz";

// ---------- ورد الختمة، قائمة الأوراد، قائمة المزايا ----------
/** a page of the khatma was recited to its end (most of it heard) */
export function khatmReached(p: number) {
  const keys = mushaf.pageWordKeys(p);
  if (keys.filter((x) => mushaf.said.has(x)).length < 0.6 * keys.length) return;
  // (7.31, several khatmas: the page counts for each of them that stands at it)
  let any = false;
  for (const id of khatmIds()) {
    const k = loadKhatm(id);
    if (!k.enabled || p !== k.pos) continue;
    const before = khatmDay(khatmToday(k)).met;
    const r = khatmPass(k, p);
    if (!r) continue;
    any = true;
    if (r === "khatm") toast(`<b>ختمت القرآن</b><br><small>${k.name ? `${k.name}: ` : ""}هذه ختمتك رقم ${arNum(k.done)}، وتبدأ الختمة التالية من الفاتحة</small>`, "", 6000);
    else if (!before && khatmDay(k).met) toast(`أتممت ${khatmName(k)} لليوم ✓`, "", 3000);
  }
  if (!any) return;
  syncReminder();
  // the day's pages read: the take ends and the khatma's sheet opens, as with the other wirds (7.59, the owner: «كل
  // الأوراد، لا تخليني أقدر أخرج»; until then the lock ended and the reading went on past the day's pages). «زد على وردك»
  // there reads on.
  const w = S.wird, l = live;
  if (w?.kind !== "khatm" || !l || wirdReadingLeft("khatm", w.id)) return;
  S.leaving = p;
  setTimeout(() => { if (live === l) stopLive().then(() => { lockDone("khatm"); if ($("sheet").hidden) { useKhatm(w.id ?? ""); khatmSheet(); } }); }, 1600);
}
export function khatmGo(k = khatmToday(loadKhatm())) {
  if (live || starting) return void toast("أوقف التلاوة أولاً");
  closeSheet();
  // (today's pages still to read: the mushaf keeps to them; «زد على وردك», after the day's goal, reads on freely)
  if (!khatmDay(k).met) lockWird("khatm", undefined, k.pos); else unlockWird();
  mushaf.go(k.pos, false);
  // the engine knows where the reading picks up: from this page to the end of its surah
  setTimeout(() => startLive(passageFrom(pageRange(k.pos)[0])), 300);
}
export function khatmSheet() {
  syncLock();
  const k = khatmToday(loadKhatm());
  if (!k.enabled) return khatmSetup();
  const d = khatmDay(k);
  const pct = Math.round((d.read / d.goal) * 100);
  const all = Math.round(((k.pos - 1) / TOTAL_PAGES) * 100);
  const title = khatmName(k);
  openSheet(title, `
    <div class="ring-row"><svg viewBox="0 0 54 54"><circle class="rb" cx="27" cy="27" r="22"/><circle class="rf" cx="27" cy="27" r="22" pathLength="100" stroke-dasharray="${pct} 100"/></svg>
      <span><b>${d.met ? "أتممت ورد اليوم ✓" : `ورد اليوم: ${arNum(d.read)} من ${ofPages(d.goal)}`}</b><small>من صفحة ${arNum(d.from)} إلى ${arNum(d.to)} · ${pageLabel(d.from)}</small></span></div>
    <button class="btn primary wide" id="kh-go" style="width:100%">${ICON.mic} ${d.met ? "زد على وردك" : "اقرأ من صفحة " + arNum(k.pos)}</button>
    <h3>الختمة</h3>
    <div class="bar"><i style="width:${all}%"></i></div>
    <p class="note">قرأت ${arNum(k.pos - 1)} من ٦٠٤ صفحة (${arNum(all)}٪)، وتختم بعد ${plural(daysLeft(k), "يوم واحد", "يومين", "أيام", "يوماً")} بهذا الورد${k.done ? ` · ختماتك: ${arNum(k.done)}` : ""}.</p>
    <div class="set"><span>صفحات اليوم<small>تُحسب حين تتلوها بالمايك، أو عدّها هنا</small></span>
      <div class="stepper"><button id="kh-back" aria-label="تراجع عن صفحة" ${k.pos > k.dayStart ? "" : "disabled"}>−</button><output>${arNum(d.read)}<small>/${arNum(d.goal)}</small></output><button id="kh-mark" aria-label="قرأت صفحة ${arNum(k.pos)}">+</button></div></div>
    <div class="btns">
      ${d.met ? "" : `<button class="btn" id="kh-all">${ICON.check} أتممت ورد اليوم</button>`}
      <button class="btn" id="kh-edit">${ICON.sliders} إعدادات الختمة</button>
    </div>`, { tall: true, back: hifzHub });
  $("kh-go").onclick = () => khatmGo(k);
  document.getElementById("kh-all")?.addEventListener("click", () => confirmDone(k.id ? `khatm.${k.id}` : "khatm", title, khatmSheet));
  $("kh-mark").onclick = () => {
    const kk = loadKhatm(), before = JSON.stringify(kk), pg = kk.pos;
    const r = khatmPass(kk, kk.pos);
    syncReminder();
    khatmSheet();
    if (r === "khatm") toast(`<b>ختمت القرآن</b>`, "", 5000);
    else if (before) undoToast(`حُسبت صفحة ${arNum(pg)}`, () => { saveKhatm(JSON.parse(before) as Khatm); syncReminder(); if ($("sheet-title").textContent === title && !$("sheet").hidden) khatmSheet(); });
  };
  // a page counted by mistake (by hand or by the mic) is taken back, down to where today's reading started
  document.getElementById("kh-back")?.addEventListener("click", () => { const kk = khatmToday(loadKhatm()); if (kk.pos > kk.dayStart) { kk.pos--; saveKhatm(kk); syncReminder(); } khatmSheet(); });
  $("kh-edit").onclick = () => khatmSetup(true);
}
export function khatmSetup(edit = false) {
  const cur = loadKhatm();
  let per = edit ? cur.perDay : 20;
  // «أختم خلال»: the pages shared out over that many days (20 a day for thirty days, 21 on the last four)
  let days = edit ? cur.days ?? 0 : 30;
  let from = edit ? cur.pos : 1;
  const DAYS = [7, 10, 15, 20, 30, 60];
  const body = openSheet(edit ? "إعدادات الختمة" : "ورد الختمة", `
    ${edit ? "" : `<p class="note">حدّد وردك اليومي، ويتابعك التطبيق حتى تختم ثم يبدأ ختمة جديدة.</p>`}
    <div class="set"><span>أختم خلال<small>يحسب عدد الصفحات اليومية</small></span><div class="seg" id="kh-days">${DAYS.map((n) => `<button data-v="${n}">${arNum(n)}</button>`).join("")}</div></div>
    <div class="set"><span>صفحات يومياً</span><div class="stepper"><button data-st="-1" aria-label="أنقص الصفحات">−</button><output id="kh-per"></output><button data-st="1" aria-label="زد الصفحات">+</button></div></div>
    <div class="set"><span>${edit ? "الصفحة التالية" : "تبدأ من صفحة"}<small id="kh-from-su"></small></span><input class="sel pg-in" id="kh-from" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" value="${from}" aria-label="صفحة البداية"></div>
    <div class="set"><span>اسم الورد<small>اختياري</small></span><input class="sel nm-in" id="kh-name" type="text" maxlength="30" value="${esc(edit ? cur.name ?? "" : "")}" placeholder="ورد الختمة" aria-label="اسم الورد"></div>
    <p class="note" id="kh-sum"></p>
    <div class="btns"><button class="btn primary wide" id="kh-save">${edit ? "حفظ التعديل" : "ابدأ الختمة"}</button>
    ${edit ? `<button class="btn wide" id="kh-del" style="color:var(--carmine)">إيقاف الورد</button>` : ""}</div>`, { tall: true, back: edit ? khatmSheet : hifzHub });
  const draw = () => {
    from = Math.round(Number($<HTMLInputElement>("kh-from").value));
    const ok = from >= 1 && from <= TOTAL_PAGES;
    $("kh-per").textContent = arNum(per);
    $("kh-from-su").textContent = ok ? pageNames(from) : "من ١ إلى ٦٠٤";
    body.querySelectorAll<HTMLElement>("#kh-days button").forEach((b) => b.classList.toggle("on", Number(b.dataset.v) === days));
    const plan0 = { perDay: per, days: days || undefined, pos: from };
    const left = ok ? daysLeft(plan0) : 0, extra = days ? TOTAL_PAGES - per * days : 0;
    // a juz is twenty pages: say so only when the amount is close to a round number of them
    const juz = per / 20;
    const jz = Math.abs(juz - 0.5) < 0.06 ? "قرابة نصف جزء" : juz >= 0.95 && Math.abs(juz - Math.round(juz)) < 0.13 ? `قرابة ${plural(Math.round(juz), "جزء", "جزأين", "أجزاء", "جزءاً")}` : "";
    $("kh-sum").textContent = ok ? `تختم بعد ${plural(left, "يوم واحد", "يومين", "أيام", "يوماً")} إن شاء الله، ويكون ورد اليوم ${pagesN(khatmGoal(plan0, from))}${jz ? ` (${jz})` : ""}${extra > 0 ? `، وفي آخر ${plural(extra, "يوم", "يومين", "أيام", "يوماً")} ${pagesN(per + 1)}` : ""}.` : "";
  };
  body.querySelectorAll<HTMLElement>("#kh-days button").forEach((b) => (b.onclick = () => { days = Number(b.dataset.v); per = Math.max(1, Math.floor(TOTAL_PAGES / days)); draw(); }));
  body.querySelectorAll<HTMLElement>("[data-st]").forEach((b) => (b.onclick = () => { per = Math.max(1, Math.min(TOTAL_PAGES, per + Number(b.dataset.st))); days = 0; draw(); }));
  $("kh-from").oninput = draw;
  $("kh-save").onclick = () => {
    if (!(from >= 1 && from <= TOTAL_PAGES)) return void toast("اكتب رقم صفحة من ١ إلى ٦٠٤");
    const nm0 = (document.getElementById("kh-name") as HTMLInputElement | null)?.value.replace(/[<>&"]/g, "").trim().slice(0, 30);
    const named = (me: string) => (nm0 ? uniqName(nm0, khatmIds().filter((i) => i !== me && loadKhatm(i).enabled).map((i) => khatmName(loadKhatm(i)))) : "");
    let nm = "";
    if (edit) { const k = loadKhatm(); nm = named(k.id ?? ""); const moved = k.pos !== from; k.perDay = per; k.days = days || undefined; k.pos = from; if (moved) k.dayStart = from; if (nm) k.name = nm; else delete k.name; saveKhatm(k); }
    else { const k = startKhatm(per, from, days); nm = named(k.id ?? ""); if (nm) { k.name = nm; saveKhatm(k); } toast("بدأت الختمة"); }
    syncReminder();
    khatmSheet();
  };
  const del = document.getElementById("kh-del");
  if (del) del.onclick = async () => {
    if (!(await ask("إيقاف ورد الختمة", "يتوقف ورد الختمة وتُحذف إعداداته وموضعك فيها.", "أوقف الورد", { danger: true }))) return;
    const was = loadKhatm(); if (was.id) dropKhatm(was.id); else { delete was.name; saveKhatm({ ...was, enabled: false }); }
    unlockIf("khatm"); syncReminder(); hifzHub();
  };
  draw();
}
