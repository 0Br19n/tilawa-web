// خريطة المحفوظ: every page of the mushaf, coloured by how well it is held.
import { hifzHub } from "./hub";
import { ensureDay, loadPlan, pagesN, setMemorized, savePlan, newDone } from "../hifz";
import { state } from "../store";
import { pageOf, ayahId, juzFirstPage, TOTAL_PAGES, arNum } from "../data";
import { openSheet, ICON, $, ask, toast } from "./common";
import { memRanges, wireGo } from "./shared";
import { thabitSync, loadThabit, thabitIds } from "../thabit";
import { syncSeg } from "./live";
import { syncReminder } from "./widget";
import { memPicker } from "./wird";

/** المحفوظ: every page of the mushaf, coloured by how well it is held. */
export function mapView(back: () => void = hifzHub) {
  const plan = ensureDay(loadPlan());
  const mem = new Set(plan.memorized);
  const today = new Set(plan.day?.newPages ?? []);
  const info = new Map<number, { t: number; et: number; err: number }>();
  for (const s of state.sessions) {
    // (a mistake marked by hand counts on its page even when that page was not recited to the microphone)
    const pages = new Set([...s.ayahs.map(pageOf), ...s.mistakes.map((m) => pageOf(ayahId(m.s, m.a)))]);
    for (const pg of pages) {
      const errs = s.mistakes.filter((m) => pageOf(ayahId(m.s, m.a)) === pg).length;
      const i = info.get(pg) ?? { t: 0, et: 0, err: 0 };
      i.t = Math.max(i.t, s.start);
      // (reading from the page corrects nothing: until 7.38 it wiped «فيها أخطاء» off a page that was still weak)
      if ((s.kind !== "read" || errs) && s.start > i.et) { i.et = s.start; i.err = errs; }
      info.set(pg, i);
    }
  }
  const DAY = 86400000;
  const cls = (pg: number) => {
    if (today.has(pg)) return "c-new";
    const i = info.get(pg);
    if (mem.has(pg)) {
      if (!i) return "c-mem";
      if (i.err) return "c-weak";
      return Date.now() - i.t > 21 * DAY ? "c-old" : "c-strong";
    }
    return i ? "c-read" : "";
  };
  const rows = Array.from({ length: 30 }, (_, j) => {
    const a = juzFirstPage(j + 1), b = j < 29 ? juzFirstPage(j + 2) - 1 : TOTAL_PAGES;
    let cells = "";
    for (let pg = a; pg <= b; pg++) cells += `<button class="${cls(pg)}" data-page="${pg}" data-n="${arNum(pg)}" aria-label="صفحة ${arNum(pg)}"></button>`;
    return `<div class="jrow" data-juz="${j + 1}"><button class="jn" aria-label="الجزء ${arNum(j + 1)}" aria-expanded="false">${arNum(j + 1)}</button><div class="cells">${cells}</div></div>`;
  }).join("");
  const weak = [...mem].filter((pg) => info.get(pg)?.err).length;
  const NOTE = "كل سطر جزء. اضغط على الجزء ليكبر، ثم على الصفحة لتذهب إليها.";
  const body = openSheet("المحفوظ", `
    <div class="hero-stats"><div><b id="mp-n">${arNum(mem.size)}</b><small>صفحة محفوظة</small></div><div><b id="mp-pc">${arNum(Math.round((mem.size / 604) * 1000) / 10)}٪</b><small>من المصحف</small></div><div><b id="mp-weak">${arNum(weak)}</b><small>تحتاج تثبيتاً</small></div></div>
    <div class="btns" style="margin:10px 0 0"><button class="btn" id="mp-open">${ICON.grid} تعديل المحفوظ</button></div>
    <div class="mp-add" id="mp-panel" hidden>
      <p class="mp-q">أضف إلى محفوظك أو أزل منه، بحسب:</p>
      <div id="mp-pick"></div>
    </div>
    <div class="btns" id="mp-bar" style="margin:10px 0 4px" hidden><button class="btn primary" id="mp-edit"></button><button class="btn" id="mp-cancel">إلغاء</button></div>
    <div class="legend map-legend"><span><i class="c-weak"></i>فيها أخطاء</span><span><i class="c-old"></i>لم تُراجع منذ ٣ أسابيع</span><span><i class="c-mem"></i>محفوظة</span><span><i class="c-new"></i>جديد اليوم</span><span><i class="c-read"></i>تلوتها</span></div>
    <div class="map" id="map">${rows}</div>
    <p class="note" id="mp-note">${NOTE}</p>`, { tall: true, back });
  wireGo(body);
  /** what a change to what is memorized will do, said before it is made */
  const effect = (add: number[], rm: number[]): string => {
    const pl = ensureDay(loadPlan());
    const out: string[] = [];
    if (add.length) out.push(`تضيف <strong>${pagesN(add.length)}</strong> إلى محفوظك${rm.length ? "" : ` (${memRanges(add).replace(/^الصفحات? /, "")})`}.`);
    if (rm.length) out.push(`تزيل <strong>${pagesN(rm.length)}</strong> من محفوظك${add.length ? "" : ` (${memRanges(rm).replace(/^الصفحات? /, "")})`}.`);
    if (pl.enabled) {
      const today = add.filter((pg) => (pl.day?.newPages.includes(pg) && !newDone(pl, pl.day, pg)) || pl.day?.heldPages?.includes(pg));
      if (add.length) out.push(`ما تضيفه يدخل في المراجعة ولا يأتيك جديداً${today.length ? `، ومنه جديد اليوم (صفحة ${today.map(arNum).join(" و")}) فيأتي ما بعده مكانه` : ""}.`);
      if (rm.length) out.push("وما تزيله يخرج من الجوار والمراجعة، ويرجع جديداً في خطتك.");
    }
    return out.join(" ");
  };
  /** the change made: the plan, ورد التثبيت, and what is shown */
  const commit = (add: number[], rm: number[]) => {
    const pl = ensureDay(loadPlan());
    const n = setMemorized(pl, rm, false) + setMemorized(pl, add, true);
    savePlan(pl);
    for (const id of thabitIds()) thabitSync(loadThabit(id), pl.memorized);
    mem.clear(); pl.memorized.forEach((x) => mem.add(x));
    today.clear(); (pl.day?.newPages ?? []).forEach((x) => today.add(x));
    syncSeg(); syncReminder();
    body.querySelectorAll<HTMLElement>("#map [data-page]").forEach((c) => (c.className = cls(Number(c.dataset.page))));
    $("mp-n").textContent = arNum(mem.size);
    $("mp-pc").textContent = `${arNum(Math.round((mem.size / 604) * 1000) / 10)}٪`;
    $("mp-weak").textContent = arNum([...mem].filter((pg) => info.get(pg)?.err).length);
    pick.redraw();
    return n;
  };
  // ---- page by page: taps are only marked, and nothing changes until «حفظ التعديل» is confirmed ----
  const edit = $("mp-edit"), cancel = $("mp-cancel");
  let editing = false;
  const staged = new Map<number, boolean>(); // page → to be memorized (true) or taken out (false)
  const showEdit = () => {
    const add = [...staged.values()].filter(Boolean).length, rm = staged.size - add;
    edit.innerHTML = `${ICON.check} حفظ التعديل${staged.size ? ` (${arNum(staged.size)})` : ""}`;
    $("mp-bar").hidden = !editing;
    $("mp-open").hidden = editing; if (editing) $("mp-panel").hidden = true;
    $("mp-bar").classList.toggle("editing", editing); // (stays in sight above the map while editing)
    $("map").classList.toggle("editing", editing);
    $("mp-note").textContent = !editing ? NOTE
      : staged.size ? `${add ? `تضيف ${pagesN(add)}` : ""}${add && rm ? "، و" : ""}${rm ? `تزيل ${pagesN(rm)}` : ""}. لا يتغير شيء حتى تضغط «حفظ التعديل».`
      : "افتح الجزء، ثم اضغط على الصفحة لتضيفها أو تزيلها. لا يتغير شيء حتى تضغط «حفظ التعديل».";
  };
  const leaveEdit = () => {
    for (const pg of staged.keys()) body.querySelector<HTMLElement>(`#map [data-page="${pg}"]`)?.classList.remove("st-add", "st-rm");
    staged.clear(); editing = false; showEdit();
  };
  edit.onclick = async () => {
    if (!staged.size) return leaveEdit();
    const add = [...staged].filter(([, on]) => on).map(([pg]) => pg).sort((a, b) => a - b), rm = [...staged].filter(([, on]) => !on).map(([pg]) => pg).sort((a, b) => a - b);
    if (!(await ask("تعديل المحفوظ", effect(add, rm), "حفظ التعديل", { danger: !add.length }))) return;
    leaveEdit();
    commit(add, rm);
    
  };
  cancel.onclick = leaveEdit;
  // the squares are too small for a finger: a tap on a juz opens its row large, with the page numbers, and only there is a page chosen
  const openRow = (row: HTMLElement | null) => {
    body.querySelectorAll<HTMLElement>("#map .jrow.open").forEach((r) => { if (r !== row) { r.classList.remove("open"); r.querySelector(".jn")?.setAttribute("aria-expanded", "false"); } });
    if (!row) return;
    row.classList.add("open"); row.querySelector(".jn")?.setAttribute("aria-expanded", "true");
    row.scrollIntoView({ block: "nearest", behavior: "smooth" });
  };
  $("map").addEventListener("click", (ev) => {
    const row = (ev.target as HTMLElement).closest<HTMLElement>(".jrow");
    if (!row) return;
    const onNum = !!(ev.target as HTMLElement).closest(".jn");
    if (!row.classList.contains("open") || onNum) {
      ev.stopPropagation(); ev.preventDefault();
      openRow(row.classList.contains("open") ? null : row);
      return;
    }
    if (!editing) return;
    const b = (ev.target as HTMLElement).closest<HTMLElement>("[data-page]");
    if (!b) return;
    ev.stopPropagation(); ev.preventDefault(); // (not to the page: that is the map's tap when not editing)
    const pg = Number(b.dataset.page);
    if (staged.has(pg)) staged.delete(pg); else staged.set(pg, !mem.has(pg));
    b.classList.toggle("st-add", staged.get(pg) === true);
    b.classList.toggle("st-rm", staged.get(pg) === false);
    showEdit();
  }, true);
  // ---- whole surahs, juz or a stretch of pages at once ----
  const pick = memPicker($("mp-pick"), (pg) => mem.has(pg), async (pgs, on) => {
    const change = pgs.filter((pg) => mem.has(pg) !== on);
    if (!change.length) { toast(on ? "كلها في محفوظك من قبل" : "ليست في محفوظك", "", 2400); return true; }
    if (!(await ask(on ? "إضافة إلى المحفوظ" : "إزالة من المحفوظ", effect(on ? change : [], on ? [] : change), on ? "أضف" : "أزل", { danger: !on }))) return false;
    const n = commit(on ? change : [], on ? [] : change);
    toast(`${on ? "أُضيفت إلى محفوظك" : "أُزيلت من محفوظك"} ${pagesN(n)}`, "", 2400);
    return true;
  }, { remove: true, map: () => { editing = true; showEdit(); $("mp-bar").scrollIntoView({ block: "start", behavior: "smooth" }); } });
  $("mp-open").onclick = () => { const pn = $("mp-panel"); pn.hidden = !pn.hidden; $("mp-open").classList.toggle("on", !pn.hidden); };
}
