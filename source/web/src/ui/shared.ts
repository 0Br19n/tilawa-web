// Small helpers of several sheets, the result sheet of a take, a mistake's sheet and the ayah sheet.
import { downloadsView, reciterDownloads, reviewView } from "./lazy";
import { ayahAt, surahName, arNum, pageOf, pageRange, ayahId, juzOf, ayahOr, itemAt, usesLatinDigits, few as isFew } from "../data";
import { closeSheet, openSheet, $, S, esc, CLASS_AR, ICON, snapshot, undoToast, toast } from "./common";
import { mushaf, player } from "./app";
import { settings, state, addManualMistake, saveSettings, type Mistake } from "../store";
import { startLive, commitPending, dismissMistake, mistakeOf, live } from "./live";
import { loadPlan, dayProgress, ensureDay, pagesN, todayKey } from "../hifz";
import { wkey, unkey } from "../mushaf";
import { blindDirty } from "./veil";
import { TAFSIRS, tafsirOf } from "../tafsir";
import { onPage } from "./scrub";
import { listenSheet } from "./listen";
import { repHtml, repWire, repLabel } from "./player";
import { lockedMic } from "./lock";

// ---------- shared bits ----------
export function rangeText(ids: number[]) {
  if (!ids.length) return "";
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  const runs: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    const a = ayahAt(itemAt(sorted, i));
    while (j + 1 < sorted.length && itemAt(sorted, j + 1) === itemAt(sorted, j) + 1 && ayahAt(itemAt(sorted, j + 1)).s === a.s) j++;
    const b = ayahAt(itemAt(sorted, j));
    runs.push(a.a === b.a ? `${surahName(a.s)} ${arNum(a.a)}` : `${surahName(a.s)} ${arNum(a.a)}–${arNum(b.a)}`);
    i = j + 1;
  }
  return runs.slice(0, 4).join("، ") + (runs.length > 4 ? "…" : "");
}
export const fmtDur = (ms: number) => {
  const t = Math.round(ms / 1000), m = Math.floor(t / 60), s = t % 60;
  return m ? `${arNum(m)} د${s ? " " + arNum(s) + " ث" : ""}` : `${arNum(s)} ث`;
};
export const fmtMB = (b: number) => b > 1e9 ? `${arNum(Math.round(b / 1e8) / 10)} جيجا` : `${arNum(Math.max(1, Math.round(b / 1e6)))} ميجا`;
export const plural = (n: number, one: string, two: string, few: string, many: string) => n === 1 ? one : n === 2 ? two : isFew(n) ? `${arNum(n)} ${few}` : `${arNum(n)} ${many}`;
export const timesN = (n: number) => plural(n, "مرة", "مرتين", "مرات", "مرة");
export function wireGo(root: HTMLElement) {
  // (7.29: with the mushaf locked to a wird, a place outside it opens in the ayah's sheet and the mushaf stays: the
  // owner, «نتيجة بحث خارج الورد تُفتح في نافذة الآية ولا تنقل»)
  root.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => (b.onclick = () => {
    const id = Number(b.dataset.go);
    if (!mushaf.shows(pageOf(id))) return void ayahSheet(id);
    closeSheet();
    mushaf.go(pageOf(id));
    setTimeout(() => mushaf.flash(id), 350);
  }));
  root.querySelectorAll<HTMLElement>("[data-page]").forEach((b) => (b.onclick = () => {
    const pg = Number(b.dataset.page);
    if (!mushaf.shows(pg)) return void ayahSheet(pageRange(pg)[0]);
    closeSheet(); mushaf.go(pg);
  }));
}
export function summarySheet(recited: number[], ms: Mistake[], dur: number) {
  if (!recited.length) {
    openSheet("لم أتعرّف على التلاوة", `<p class="note">اقرأ بصوت أوضح وقرّب الجوال، ثم حاول مرة أخرى. يتعرّف التطبيق على رواية حفص.</p><div class="btns"><button class="btn primary wide" id="again">حاول مرة أخرى</button></div>`);
    $("again").onclick = () => { closeSheet(); if (!lockedMic()) startLive(); }; // (the mushaf locked to a wird: the new take is the wird's, as from the microphone)
    return;
  }
  const plan = loadPlan();
  const prog = plan.enabled ? dayProgress(ensureDay(plan)) : null;
  const draw = () => {
    const list = S.pending?.mistakes ?? ms;
    // the words mistaken today, this take's with them (it is saved when this sheet closes)
    const todayN = new Set([...todayMistakes().map((m) => wkey(m.s, m.a, m.w)), ...(S.pending && !S.pending.saved ? list.map((m) => wkey(m.s, m.a, m.w)) : [])]).size;
    const head = !settings.showMistakes
      ? `<div class="result-head"><div class="big">${arNum(recited.length)}</div><div>آية تلوتها</div></div>`
      : `<div class="result-head ${list.length ? "bad" : ""}"><div class="big">${list.length ? arNum(list.length) : "✓"}</div>
        <div>${list.length ? (list.length === 1 ? "خطأ واحد" : list.length === 2 ? "خطآن" : isFew(list.length) ? "أخطاء" : "خطأً") : "تلاوة بلا أخطاء"}</div></div>`;
    const body = openSheet("نتيجة التلاوة", `
      ${head}${prog && prog.total ? `<p class="meta-line" style="margin-bottom:6px">ورد اليوم: ${arNum(Math.round((prog.done / prog.total) * 100))}٪</p>` : ""}
      ${S.hintsUsed ? `<p class="meta-line" style="color:var(--gilt)">فُتح عليك ${S.hintsUsed === 1 ? "مرة واحدة" : S.hintsUsed === 2 ? "مرتين" : isFew(S.hintsUsed) ? `${arNum(S.hintsUsed)} مرات` : `${arNum(S.hintsUsed)} مرة`}</p>` : ""}
      <p class="meta-line">${rangeText(recited)}<br>${pagesN(new Set(recited.map(pageOf)).size)} · ${plural(recited.length, "آية واحدة", "آيتان", "آيات", "آية")} · ${fmtDur(dur)}</p>
      ${list.length ? `<h3>الأخطاء</h3><p class="note">إذا كان التطبيق مخطئاً في أحدها فاحذفه بـ ✕.</p>
        <ul class="list">${list.map((m) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? m.cls}</small></button><button class="dl-btn" data-dismiss="${wkey(m.s, m.a, m.w)}" aria-label="ليس خطأ، احذفه">${ICON.x}</button></div></li>`).join("")}</ul>` : ""}
      <div class="btns">
        <button class="btn primary" id="keep">${ICON.check} تم</button>
        <button class="btn" id="again">تلاوة جديدة</button>
        ${todayN ? `<button class="btn wide" id="today-err">راجع أخطاء اليوم (${arNum(todayN)})</button>` : ""}
      </div>`, { onClose: commitPending });
    const te = document.getElementById("today-err");
    if (te) te.onclick = () => { closeSheet(); reviewView("today"); };
    wireGo(body);
    body.querySelectorAll<HTMLElement>("[data-dismiss]").forEach((b) => (b.onclick = () => { const back = snapshot(); dismissMistake(b.dataset.dismiss!); S.sheetClose = null; draw(); undoToast("حُذف الخطأ", () => { back(); if (!$("sheet").hidden) draw(); }); }));
    $("again").onclick = () => { closeSheet(); if (!lockedMic()) startLive(); }; // (the mushaf locked to a wird: the new take is the wird's, as from the microphone)
    $("keep").onclick = () => { closeSheet(); };
  };
  draw();
}
/** Tapping a word the reciter was marked wrong on. */
export function mistakeSheet(k: string, then?: () => void) {
  const [s0, a, w] = unkey(k);
  const word = ayahOr(ayahId(s0, a))?.w[w - 1] ?? "";
  const cls = mushaf.marks.get(k);
  const score = (state.wscore ?? {})[k] ?? 0;
  openSheet("خطأ مسجّل", `
    <div class="ayah-view" style="color:var(--carmine)">${esc(word)}</div>
    <p class="meta-line">${surahName(s0)} · آية ${arNum(a)}${cls ? ` · ${CLASS_AR[cls] ?? ""}` : ""}${score ? ` · أخطأت فيها ${timesN(score)}` : ""}</p>
    <p class="note" style="text-align:center">إذا قرأتها صحيحة والتطبيق أخطأ في السماع، فاحذفها.</p>
    <div class="btns"><button class="btn primary" id="mk-del">${ICON.x} ليست خطأ، احذفها</button>${then ? `<button class="btn" id="mk-more">الآية والتفسير</button>` : `<button class="btn" id="mk-close">رجوع</button>`}</div>`);
  $("mk-del").onclick = () => { const back = snapshot(); dismissMistake(k, mushaf.marks.has(k) ? "take" : "all"); closeSheet(); undoToast("حُذف الخطأ", back); };
  const more = document.getElementById("mk-more"); if (more && then) more.onclick = then;
  const cl = document.getElementById("mk-close"); if (cl) cl.onclick = closeSheet;
}
// ---------- ayah sheet ----------
/** The reciter marks a word as his own mistake after the take (the engine missed it). */
export function recordOwnMistake(k: string) {
  const back = snapshot();
  const m = mistakeOf(k, "manual");
  if (S.pending && !S.pending.saved) S.pending.mistakes.push(m);
  else {
    const r = addManualMistake(m, S.pending?.sid ?? null);
    if (S.pending) { S.pending.mistakes.push(m); S.pending.sid ??= r.sid; S.pending.before = { ...(S.pending.before ?? {}), [k]: r.old }; }
  }
  mushaf.setMark(k, "manual");
  blindDirty();
  if (settings.heat) mushaf.setHeat(state.wscore ?? {});
  undoToast("سُجّل الخطأ", back);
}
async function copyText(txt: string, said: string) {
  try { await navigator.clipboard.writeText(txt); }
  catch { const ta = document.createElement("textarea"); ta.value = txt; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
  toast(said);
}
export function ayahSheet(id: number, word = 0, from: 0 | 1 | -1 = 0) {
  if (live) return;
  const ay = ayahAt(id);
  const wk = word ? wkey(ay.s, ay.a, word) : "";
  const bms = state.bookmarks;
  const isBm = bms.includes(id);
  const body = openSheet(`سورة ${surahName(ay.s)} · آية ${arNum(ay.a)}`, `
    <div class="ay-swipe${from ? ` from-${from > 0 ? "next" : "prev"}` : ""}">
    <div class="ayah-view">${ay.w.map(esc).join(" ")} <span class="am"><span>${arNum(ay.a)}</span></span></div>
    <p class="meta-line">صفحة ${arNum(pageOf(id))} · الجزء ${arNum(juzOf(id))}</p>
    <div class="btns">
      <button class="btn primary" id="a-play">${ICON.play} استمع من هنا</button>
      <button class="btn" id="a-rep">${ICON.repeat} كرّر هذه الآية</button>
      <button class="btn" id="a-bm">${ICON.bm} ${isBm ? "إزالة العلامة" : "علامة مرجعية"}</button>
      <button class="btn" id="a-copy">${ICON.copy} نسخ الآية</button>
      ${wk && !mushaf.marks.has(wk) ? `<button class="btn wide" id="a-err" style="color:var(--carmine)">${ICON.x} سجّل «<span class="qw">${esc(ay.w[word - 1] ?? "")}</span>» خطأ</button>` : ""}
    </div>
    <h3 class="tf-h">التفسير <button class="linkbtn" id="a-copy-tf" hidden>نسخ التفسير</button></h3>
    <div class="tabs" id="tf-tabs">${TAFSIRS.map((t) => `<button data-tf="${t.id}">${t.name}</button>`).join("")}</div>
    <div id="tf-body" class="tf-body"></div>
    <div class="btns"><button class="btn" id="a-dl-tf">${ICON.down} تحميل التفاسير</button><button class="btn" id="a-dl-au">${ICON.headph} تحميل التلاوة</button></div></div>`, { tall: true });
  // a swipe across the sheet: the next ayah (as the mushaf's pages turn: the finger to the right) or the one before
  const sw = body.querySelector<HTMLElement>(".ay-swipe")!;
  let x0 = 0, y0 = 0, on = false;
  sw.addEventListener("touchstart", (e) => { const t = e.touches[0]; if (!t || e.touches.length > 1) return void (on = false); x0 = t.clientX; y0 = t.clientY; on = !(e.target as HTMLElement).closest("#tf-tabs"); }, { passive: true });
  sw.addEventListener("touchend", (e) => {
    const t = e.changedTouches[0]; if (!on || !t) return; on = false;
    if (!(getSelection()?.isCollapsed ?? true)) return; // (choosing words of the tafsir is no swipe)
    const dx = t.clientX - x0, dy = t.clientY - y0;
    if (Math.abs(dx) < 70 || Math.abs(dx) < Math.abs(dy) * 1.6) return;
    const to = id + (dx > 0 ? 1 : -1);
    if (to < 1 || to > 6236) return;
    ayahSheet(to, 0, dx > 0 ? 1 : -1);
    if (pageOf(to) !== mushaf.page) mushaf.go(pageOf(to));
  }, { passive: true });
  const errB = document.getElementById("a-err");
  if (errB) errB.onclick = () => { recordOwnMistake(wk); closeSheet(); };
  $("a-dl-tf").onclick = () => downloadsView(() => ayahSheet(id));
  $("a-dl-au").onclick = () => reciterDownloads(settings.reciter, () => ayahSheet(id));
  const showTafsir = async (tid: string) => {
    settings.tafsir = tid; saveSettings();
    document.querySelectorAll<HTMLElement>("#tf-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tf === tid));
    const box = $("tf-body"), cp = $("a-copy-tf");
    cp.hidden = true;
    box.innerHTML = `<p class="note">جارٍ تحميل التفسير…</p>`;
    try {
      const r = await tafsirOf(tid, id, ay.s, ay.a);
      if (settings.tafsir !== tid || !document.getElementById("tf-body")) return;
      const paras = esc(r.text || "لا يوجد تفسير لهذه الآية في هذا الكتاب.").split(/\n+/).filter((x) => x.trim())
        .map((x) => `<p>${x.replace(/(﴿[^﴾]*﴾|\{[^}]*\})/g, '<span class="q">$1</span>')}</p>`).join("");
      box.innerHTML = (r.from ? `<p class="note">هذا التفسير يشمل الآيات من الآية ${arNum(r.from)}.</p>` : "") + paras;
      if (r.text) {
        cp.hidden = false;
        const at = r.from && r.from !== ay.a ? `${arNum(r.from)}–${arNum(ay.a)}` : arNum(ay.a);
        cp.onclick = () => copyText(`${r.text.trim()}\n\n[${tid === "muyassar" ? "التفسير الميسر" : `تفسير ${TAFSIRS.find((t) => t.id === tid)!.name}`}، سورة ${surahName(ay.s)}: ${at}]`, "نُسخ التفسير");
      }
    } catch {
      if (settings.tafsir === tid && document.getElementById("tf-body"))
        box.innerHTML = `<p class="note">يحتاج إنترنت أول مرة ثم يبقى في جوالك، أو حمّله كاملاً من «تحميل التفاسير».</p>`;
    }
  };
  document.querySelectorAll<HTMLElement>("#tf-tabs button").forEach((b) => (b.onclick = () => showTafsir(b.dataset.tf!)));
  showTafsir(TAFSIRS.some((t) => t.id === settings.tafsir) ? settings.tafsir : "muyassar");
  $("a-play").onclick = () => listenSheet(id);
  // how many times first, on the same count the player's bar then shows (and changes)
  $("a-rep").onclick = () => {
    // (once is no repeating: three is offered then, and kept only if he listens or sets a count himself)
    const was = settings.repeat; let kept = false;
    if (was < 2 && !settings.repInf) settings.repeat = 3;
    openSheet("كرّر هذه الآية", `<p class="meta-line">${surahName(ay.s)} · آية ${arNum(ay.a)}</p>${repHtml("ar", "عدد التكرار")}
      <div class="btns"><button class="btn primary wide" id="ar-go">${ICON.play} استمع</button></div>`, { back: () => ayahSheet(id), onClose: () => { if (!kept) { settings.repeat = was; repLabel(); } } });
    repWire("ar", "repeat", "repInf", () => { kept = true; });
    $("ar-go").onclick = () => { kept = true; saveSettings(); repLabel(); closeSheet(); player.play(id, id); };
  };
  $("a-bm").onclick = () => {
    state.bookmarks = isBm ? bms.filter((b) => b !== id) : [...bms, id];
    closeSheet(); onPage(mushaf.page);
  };
  $("a-copy").onclick = async () => {
    const txt = `${ay.w.join(" ")} ﴿${arNum(ay.a)}﴾ [${surahName(ay.s)}]`;
    await copyText(txt, "نُسخت الآية");
    closeSheet();
  };
}
/** pages as short ranges: «الصفحات ٥٨٢–٦٠٤، ٥٦٢–٥٨١» */
export function memRanges(pgs: number[]): string {
  const a = [...new Set(pgs)].sort((x, y) => x - y), out: string[] = [];
  const runs: [number, number][] = [];
  for (const x of a) { const r = runs[runs.length - 1]; if (r && x === r[1] + 1) r[1] = x; else runs.push([x, x]); }
  for (const [f, t] of runs) out.push(f === t ? arNum(f) : `${arNum(f)}–${arNum(t)}`);
  return `${runs.length === 1 && !out.join("").includes("–") ? "الصفحة" : "الصفحات"} ${out.slice(0, 6).join("، ")}${out.length > 6 ? "، وغيرها" : ""}`;
}
/** a date or time in Arabic. The formatters are kept: making one for every line was what made «السجل» slow to open */
export const whenFmt = new Map<string, Intl.DateTimeFormat>();
export function fmtWhen(t: number, o: Intl.DateTimeFormatOptions): string {
  const k = (usesLatinDigits() ? "l" : "a") + JSON.stringify(o);
  let f = whenFmt.get(k);
  if (!f) whenFmt.set(k, (f = new Intl.DateTimeFormat(usesLatinDigits() ? "ar-AE-u-nu-latn" : "ar-AE-u-nu-arab", o)));
  return f.format(t);
}
/** every word mistaken today (in the takes already saved), once each, in the mushaf's order */
export function todayMistakes(): Mistake[] {
  const key = todayKey(), by = new Map<string, Mistake>();
  for (const se of state.sessions) if (todayKey(se.start) === key) for (const m of se.mistakes) by.set(wkey(m.s, m.a, m.w), m);
  return [...by.values()].sort((x, y) => ayahId(x.s, x.a) - ayahId(y.s, y.a) || x.w - y.w);
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order; this was «السجل»'s, and stays here so that screen can be loaded only when opened) */
export function init() {
  // the first formatter of each kind is the slow one (the Arabic date tables are loaded): made while the app is idle, not when «السجل» opens
  (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 3000)))(() => {
    for (const o of [{ weekday: "long", day: "numeric", month: "long" }, { hour: "numeric", minute: "2-digit" }, { weekday: "short" }] as Intl.DateTimeFormatOptions[]) fmtWhen(0, o);
  });
}
