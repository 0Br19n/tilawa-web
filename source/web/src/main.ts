import type { CheckerEvent, EngineEvent, PositionEvent } from "@tilawa/core";
import {
  TOTAL_PAGES, arNum, ayahAt, ayahId, pageSplit, juzFirstPage, juzOf, loadData, pageOf, pageRange, rubOf, searchAyahs, normalize,
  surahFirstPage, rubFirstPage, rubFirstAyah, surahName, surahOfPage, surahs, skeleton, setPageStarts,
  dg, setLatinDigits, usesLatinDigits,
} from "./data";
import { TAJWEED, MUSHAFS, isBundled, downloadMushaf, downloadedPages, loadLayout, mushafInfo, removeMushaf, type MushafKind } from "./qpc";
import { Mushaf, RUB_AR, wkey } from "./mushaf";
import { daysLeft, khatmGoal, khatmDay, khatmPass, khatmToday, loadKhatm, saveKhatm, startKhatm } from "./khatm";
import { Live, type Passage, activeTier, autoTier, freeModelCache, fullShell, loadEngine, rememberTooSlow } from "./engine";
import { Player, RECITERS, reciterBytes, cancelDownload, download, downloaded, job, onJob, reciterName, removeDownloads } from "./audio";
import { pickQuiz } from "./quiz";
import { type Thabit, ensureThabit, loadThabit, saveThabit, thabitPass, thabitPool, thabitProgress, thabitSync, thabitMax, thabitOwes, thabitTested, thabitQuizMax, thabitQuizN, thabitQuizOwed, thabitQuizPassed } from "./thabit";
import { Recorder, clearRecs, getRec, saveRec } from "./rec";
import { type TakeKind, type SessionRec, deleteSession } from "./store";
import { addManualMistake, addSession, backupJson, clearAll, ensureScores, updateScores, forgetAllMistakes, forgetMistake, forgetTakeMistake, restoreJson, backupInfo, holdVeil, saveSettings, settings, state, stats, type Mistake } from "./store";
import { type TestMode, roundsRead, unbumpReview, bumpReview, readDone, tasmeeOf, testMax, mustRead, setMustRead, quizSize, hasQuiz, quizOk, lateDone, openToday, DEFAULT_PLAN, markTested, needTest, quizPassed, roleOf, dayProgress, ensureDay, firstFree, setMemorized, halfName, loadPlan, releaseHeld, revCount, revTarget, nearPages, nextDaySummary, previewReview, pagesN, recordPass, savePlan, setupPlan, summaryLine, target, todayKey } from "./hifz";
import { TAFSIRS, downloadTafsir, removeTafsir, tafsirDownloaded, tafsirOf } from "./tafsir";

declare const __APP_VERSION__: string; // set when the app is built (vite.config.ts)
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const CLASS_AR: Record<string, string> = {
  wrong_word: "كلمة خاطئة", omitted_word: "كلمة ناقصة", added_word: "كلمة زائدة", skipped_passage: "تخطّي مقطع",
  manual: "خطأ سجّلته", hinted: "فُتح عليك", moved: "انتقال لموضع آخر",
  // (pronunciation, when the engine reports it)
  short_vowel: "خطأ في الحركة", missing_shadda: "ترك الشدّة", madd_natural: "خطأ في المدّ",
  consonant_h_ha: "الهاء والحاء", consonant_ain_hamza: "العين والهمزة", consonant_sad_sin: "الصاد والسين", consonant_dad_dal: "الضاد والدال",
  consonant_ta_ta: "الطاء والتاء", consonant_qaf_kaf: "القاف والكاف", consonant_dhal_zay: "الذال والزاي", consonant_tha_sin: "الثاء والسين",
};
const I = (d: string) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON = {
  play: I("M7.5 4.5l12 7.5-12 7.5z"),
  repeat: I("M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"),
  plus: I("M12 5v14M5 12h14"),
  layers: I("M12 3.5l8.5 4.5-8.5 4.5-8.5-4.5zM3.5 12.5l8.5 4.5 8.5-4.5M3.5 16.5l8.5 4.5 8.5-4.5"),
  bm: I("M6.5 3.5h11v17l-5.5-4-5.5 4z"),
  copy: '<svg viewBox="0 0 24 24"><rect x="8.5" y="8.5" width="11.5" height="11.5" rx="2.5"/><path d="M15.5 8.5V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.5a2 2 0 0 0 2 2h2.5"/></svg>',
  chart: I("M4 20V10M10 20V4M16 20v-7M21 20H3"),
  target: '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/></svg>',
  down: I("M12 4v11M7 10.5l5 5 5-5M5 20h14"),
  check: I("M5 12.5l4.5 4.5L19 7.5"),
  headph: I("M4 15v-3a8 8 0 0 1 16 0v3M4 15h3v5H5a1 1 0 0 1-1-1zM20 15h-3v5h2a1 1 0 0 0 1-1z"),
  moon: I("M20 14.5A8.5 8.5 0 1 1 9.5 4a7 7 0 0 0 10.5 10.5z"),
  x: I("M7 7l10 10M17 7L7 17"),
  eye: I("M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z"),
  bell: I("M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0"),
  mic: I("M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3"),
  grid: '<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>',
  sliders: I("M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4"),
  book: I("M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"),
  up: I("M12 20V9M7 13.5l5-5 5 5M5 4h14"),
};

// ---------- theme ----------
setLatinDigits(settings.digits === "en");
// the last twenty errors of the page, kept on the phone: something to go back to when a reader reports a fault
const errList = (): string[] => { try { const a = JSON.parse(localStorage.getItem("tasmee.errlog") || "[]"); return Array.isArray(a) ? a : []; } catch { return []; } };
const errCount = () => errList().length;
const errLog = (m: string) => { try { localStorage.setItem("tasmee.errlog", JSON.stringify([...errList(), `${new Date().toISOString().slice(0, 16)} ${__APP_VERSION__} ${m}`.slice(0, 300)].slice(-20))); } catch {} };
addEventListener("error", (e) => errLog(`${e.message} @${(e.filename || "").split("/").pop()}:${e.lineno}`));
addEventListener("unhandledrejection", (e) => errLog("promise: " + String((e.reason as { message?: string } | undefined)?.message ?? e.reason)));
let bootMs = 0, engineMs = 0;
const secs = (ms: number) => `${arNum(Math.floor(ms / 1000))}٫${arNum(Math.round((ms % 1000) / 100) % 10)} ث`;
// the phone's storage is full even after the old takes were dropped: said once, plainly
{ let told = false; addEventListener("tasmee-save-failed", () => { if (told) return; told = true; setTimeout(() => ask("تعذّر الحفظ", "تخزين الجوال ممتلئ، فآخر ما فعلته لم يُحفظ. أفرغ مساحة من الجوال، ثم احفظ نسخة احتياطية من الإعدادات.", "فهمت", { no: "إغلاق" }), 300); }); }
/**
 * Number boxes in the numerals the reader chose. With ١٢٣ a box becomes a text box that shows and takes Arabic
 * numerals, while everything that reads its value still gets plain digits.
 */
const INPUT_VALUE = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!;
const toArDigits = (s: string) => s.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
const toLatDigits = (s: string) => s.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
function numFields(root: ParentNode) {
  if (usesLatinDigits()) return;
  root.querySelectorAll<HTMLInputElement>('input[type="number"]').forEach((el) => {
    const v = el.value;
    el.type = "text"; el.inputMode = "numeric";
    const raw = () => toLatDigits(INPUT_VALUE.get!.call(el) as string).replace(/\D/g, "");
    Object.defineProperty(el, "value", { configurable: true, get: raw, set(x) { INPUT_VALUE.set!.call(el, toArDigits(String(x ?? ""))); } });
    el.value = v;
    el.addEventListener("input", () => INPUT_VALUE.set!.call(el, toArDigits(raw())), true);
  });
}
new MutationObserver(() => numFields($("sheet-body"))).observe($("sheet-body"), { childList: true, subtree: true });
/** how many times the app has been opened (the first opening is left to the first-run cards alone) */
const opens = (() => { const n = (Number(localStorage.getItem("tasmee.opens")) || (localStorage.getItem("tasmee.tour") ? 1 : 0)) + 1; try { localStorage.setItem("tasmee.opens", String(n)); } catch {} return n; })();
function applyTheme() {
  const sh = (window as unknown as { Shell?: { night?(): boolean } }).Shell;
  const systemDark = sh?.night ? sh.night() : matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = settings.theme === "dark" || (settings.theme === "auto" && systemDark);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0C1211" : "#F7F5EF");
  (window as unknown as { Shell?: { theme(d: boolean): void } }).Shell?.theme(dark);
  if (booted) syncReminder(); // (the home-screen widget follows the app's look)
}
let booted = false;
applyTheme();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
(window as unknown as { onSystemTheme?: () => void }).onSystemTheme = applyTheme;
document.addEventListener("visibilitychange", () => { if (!document.hidden && settings.theme === "auto") applyTheme(); });

// ---------- toast ----------
function toast(html: string, cls = "", ms = 2600): HTMLElement {
  const t = document.createElement("div");
  t.className = "t " + cls;
  t.innerHTML = dg(html);
  // one message at a time: a new one takes the place of the last (those with a button, «تراجع», stay their time)
  $("toast").querySelectorAll(".t:not(.act)").forEach((x) => x.remove());
  $("toast").append(t);
  while ($("toast").children.length > 2) $("toast").firstElementChild!.remove();
  setTimeout(() => t.remove(), ms);
  return t;
}
/** a message with «تراجع»: a few seconds to take back what was just done */
function undoToast(html: string, undo: () => void, ms = 5000) {
  const t = toast(`<span>${html}</span><button class="undo" type="button">تراجع</button>`, "act undo-t", ms);
  t.querySelector<HTMLElement>(".undo")!.onclick = () => { t.remove(); undo(); };
}
/** What a mistake or a record changes, as it is now: put back by the function returned. */
function snapshot(): () => void {
  const keys = ["sessions", "wscore", "covered"].map((k) => "tasmee." + k);
  const saved = keys.map((k) => localStorage.getItem(k));
  const pend = pending ? JSON.parse(JSON.stringify(pending)) as typeof pending : null;
  const marks = new Map(mushaf.marks), ex = new Map(extra);
  const conf = new Map(confirmed), ign = new Set(ignored);
  return () => {
    keys.forEach((k, i) => { const v = saved[i]; if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); });
    pending = pend;
    for (const k of [...mushaf.marks.keys()]) if (!marks.has(k)) mushaf.setMark(k, null);
    for (const [k, c] of marks) mushaf.setMark(k, c);
    extra.clear(); ex.forEach((v, k) => extra.set(k, v));
    confirmed = conf; ignored.clear(); ign.forEach((x) => ignored.add(x));
    mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
    if (live) liveCount(); blindDirty();
  };
}

// a message sits where the recitation bar is: the bar steps aside while one shows, so the two are never read through each other
new MutationObserver(() => document.body.classList.toggle("toasting", $("toast").childElementCount > 0)).observe($("toast"), { childList: true });

// ---------- sheet ----------
let sheetClose: (() => void) | null = null;
let sheetBack: (() => void) | null = null;
let sheetStep: (() => boolean) | null = null; // a sheet of several steps: back goes one step back (true), else out
function openSheet(title: string, html: string, o: { tall?: boolean; back?: () => void; onClose?: () => void } = {}) {
  $("sheet-title").textContent = title;
  $("sheet-body").innerHTML = dg(html);
  $("sheet").classList.toggle("tall", !!o.tall);
  $("sheet-back").hidden = !o.back;
  sheetBack = o.back ?? null;
  sheetStep = null;
  if (!$("sheet").hidden) sheetClose?.(); // replacing a view
  sheetClose = o.onClose ?? null;
  $("sheet").hidden = false;
  $("scrim").hidden = false;
  $("sheet-body").scrollTop = 0;
  return $("sheet-body");
}
function closeSheet() {
  if ($("sheet").hidden) return false;
  $("sheet").hidden = true;
  $("scrim").hidden = true;
  const f = sheetClose; sheetClose = null; sheetBack = null; sheetStep = null; f?.();
  return true;
}
/** A question that must be answered before something is changed or stopped: resolves true only on the confirm button. */
let askClose: ((v: boolean) => void) | null = null;
/**
 * The app's own list for a <select>: the system's is a white box that belongs to no theme. Selects take no touches
 * themselves (style.css); a tap inside one's box opens its options here, and choosing one fires its "change".
 */
function pickFrom(sel: HTMLSelectElement) {
  askClose?.(false);
  const ov = document.createElement("div");
  ov.id = "ask"; ov.className = "pick";
  const label = sel.getAttribute("aria-label") || sel.closest(".set")?.querySelector("span")?.firstChild?.textContent || "";
  ov.innerHTML = `<div class="ask-card pick-card" role="listbox" aria-label="${label}">${label ? `<b>${label}</b>` : ""}<div class="pick-list">${[...sel.options].map((o, i) =>
    `<button class="pick-o${i === sel.selectedIndex ? " on" : ""}" role="option" aria-selected="${i === sel.selectedIndex}" data-i="${i}"><span>${o.textContent ?? ""}</span>${i === sel.selectedIndex ? ICON.check : ""}</button>`).join("")}</div></div>`;
  const done = () => { if (askClose !== done) return; askClose = null; ov.remove(); };
  askClose = done;
  ov.addEventListener("click", (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-i]");
    if (b) {
      const i = +b.dataset.i!;
      done();
      if (i !== sel.selectedIndex && sel.isConnected) { sel.selectedIndex = i; sel.dispatchEvent(new Event("input", { bubbles: true })); sel.dispatchEvent(new Event("change", { bubbles: true })); }
    } else if (e.target === ov) done();
  });
  document.body.appendChild(ov);
  ov.querySelector<HTMLElement>(".pick-o.on")?.scrollIntoView({ block: "center" });
}
document.addEventListener("click", (e) => {
  if ((e.target as HTMLElement).closest?.("#ask")) return;
  for (const sel of document.querySelectorAll<HTMLSelectElement>("select.sel")) {
    const r = sel.getBoundingClientRect();
    if (r.width && !sel.disabled && sel.parentElement?.contains(e.target as Node) && e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) { e.preventDefault(); e.stopPropagation(); return pickFrom(sel); }
  }
}, true);
/** a time of day as the reader says it: «٥:٣٠ ص» */
const timeName = (h: number, m: number) => `${arNum(h % 12 || 12)}:${arNum(Math.floor(m / 10))}${arNum(m % 10)} ${h >= 12 ? "م" : "ص"}`;
/** the app's own time chooser (the system's clock belongs to no theme): the hour, the minute, morning or evening */
function pickTime(h0: number, m0: number): Promise<{ h: number; m: number } | null> {
  askClose?.(false);
  return new Promise((resolve) => {
    let pm = h0 >= 12, h = h0 % 12 || 12, m = m0;
    const ov = document.createElement("div");
    ov.id = "ask"; ov.className = "pick";
    const done = (ok: boolean) => { if (askClose !== done) return; askClose = null; ov.remove(); resolve(ok ? { h: (h % 12) + (pm ? 12 : 0), m } : null); };
    askClose = done;
    const mins = [0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55];
    const draw = () => {
      ov.innerHTML = `<div class="ask-card time-card" role="dialog" aria-label="وقت التذكير"><b>وقت التذكير</b>
        <div class="tp-now">${timeName((h % 12) + (pm ? 12 : 0), m)}</div>
        <small>الساعة</small><div class="tp-grid">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((x) => `<button data-h="${x}" class="${x === h ? "on" : ""}">${arNum(x)}</button>`).join("")}</div>
        <small>الدقيقة</small><div class="tp-grid">${(mins.includes(m) ? mins : [...mins, m].sort((a, b) => a - b)).map((x) => `<button data-m="${x}" class="${x === m ? "on" : ""}">${arNum(Math.floor(x / 10))}${arNum(x % 10)}</button>`).join("")}</div>
        <div class="seg wide tp-ap"><button data-ap="0" class="${pm ? "" : "on"}">صباحاً</button><button data-ap="1" class="${pm ? "on" : ""}">مساءً</button></div>
        <div class="btns"><button class="btn" data-a="no">إلغاء</button><button class="btn primary" data-a="yes">تم</button></div></div>`;
    };
    ov.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("button");
      if (!b) { if (e.target === ov) done(false); return; }
      if (b.dataset.a) return done(b.dataset.a === "yes");
      if (b.dataset.h) h = +b.dataset.h; else if (b.dataset.m) m = +b.dataset.m; else if (b.dataset.ap) pm = b.dataset.ap === "1";
      draw();
    });
    draw();
    document.body.appendChild(ov);
  });
}
function ask(title: string, text: string, yes: string, o: { danger?: boolean; no?: string } = {}): Promise<boolean> {
  askClose?.(false);
  return new Promise((resolve) => {
    const ov = document.createElement("div");
    ov.id = "ask";
    ov.innerHTML = `<div class="ask-card" role="alertdialog" aria-modal="true" aria-labelledby="ask-t"><b id="ask-t">${dg(title)}</b><p>${dg(text)}</p>
      <div class="btns"><button class="btn" data-a="no">${o.no ?? "إلغاء"}</button><button class="btn ${o.danger ? "danger" : "primary"}" data-a="yes">${yes}</button></div></div>`;
    const done = (v: boolean) => { if (askClose !== done) return; askClose = null; ov.remove(); resolve(v); };
    askClose = done;
    ov.addEventListener("click", (e) => {
      const b = (e.target as HTMLElement).closest<HTMLElement>("[data-a]");
      if (b) done(b.dataset.a === "yes"); else if (e.target === ov) done(false);
    });
    document.body.appendChild(ov);
    ov.querySelector<HTMLElement>('[data-a="no"]')!.focus();
  });
}
$("scrim").onclick = closeSheet;
$("sheet-x").onclick = closeSheet;
$("sheet-back").onclick = () => { if (sheetStep?.()) return; sheetBack?.(); };
{
  let y0 = 0, dy = 0, dragging = false;
  const sh = $("sheet");
  sh.addEventListener("touchstart", (e) => {
    const t = e.target as HTMLElement;
    if (!t.closest(".grab, .sheet-head") && $("sheet-body").scrollTop > 0) return;
    if (t.closest("input, select")) return;
    y0 = e.touches[0].clientY; dragging = true; dy = 0;
  }, { passive: true });
  sh.addEventListener("touchmove", (e) => {
    if (!dragging) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    if (dy > 6) sh.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  sh.addEventListener("touchend", () => {
    if (!dragging) return;
    dragging = false; sh.style.transform = "";
    if (dy > 110) closeSheet();
  });
}

// ---------- app ----------
let mushaf: Mushaf;
const player = new Player();

async function boot() {
  await loadData();
  mushaf = new Mushaf($("pager"));
  mushaf.onPage(onPage);
  mushaf.onMissingFont = () => downloadsView();
  mushaf.onScrub = scrubOpen;
  // every mushaf here is the Madina mushaf's pages: the same page breaks, and its own glyphs for the words
  try { const lay = await loadLayout(); setPageStarts(lay.pageStart); mushaf.setKind(settings.mushaf, lay); }
  catch { if (settings.mushaf !== "app") { settings.mushaf = "app"; saveSettings(); } }
  // a tap on the page (a word or not) only hides or brings back the bars; holding a word opens what is behind it:
  // the ayah (tafsir, listening…) or the mistake marked on it, and while reciting it marks a mistake of one's own.
  // The ayah number opens the ayah with a tap.
  mushaf.onWordTap = (s, a, w) => {
    if (!w) { if (!live) ayahSheet(ayahId(s, a)); return; } // the ayah-number ring
    toggleBars();
    if (live && !longHintShown) { longHintShown = true; toast("لتسجيل خطأ: اضغط مطوّلاً على الكلمة", "", 2200); }
  };
  mushaf.onWordLong = (s, a, w) => {
    const k = wkey(s, a, w);
    const marked = mushaf.marks.has(k) || (settings.heat && (state.wscore ?? {})[k]);
    if (live) { if (mushaf.marks.has(k)) mistakeSheet(k); else markOwnMistake(k); }
    else if (marked) mistakeSheet(k, () => ayahSheet(ayahId(s, a), w));
    else ayahSheet(ayahId(s, a), w);
  };
  mushaf.onBlankTap = toggleBars;
  mushaf.go(state.page, false);
  onPage(mushaf.page);
  syncVeil(); syncPlain();
  ensureScores((id) => { const a = ayahAt(id); return a.w.map((_, i) => wkey(a.s, a.a, i + 1)); });
  syncHeat();
  requestAnimationFrame(() => $("splash").classList.add("gone"));
  setTimeout(() => $("splash").remove(), 600);
  setTimeout(() => { const t0 = performance.now(); loadEngine().then(() => { engineMs = performance.now() - t0; }).catch(() => {}); }, 1200); // warm up so the first tap is instant
  booted = true; bootMs = performance.now();
  syncReminder(); // refresh the notification text with today's ورد
  setTimeout(() => autoBackup(), 6000);
  setTimeout(() => (window as unknown as { onOpenFrom: () => void }).onOpenFrom(), 400);
  // the first time: how the app works
  if (!localStorage.getItem("tasmee.tour")) setTimeout(() => { if ($("sheet").hidden && !live) tourSheet(); }, 900);
  else askMadina();
}
/** The app does not carry the Madina mushaf's pages (it would be ~100 MB bigger): the first time, it offers them. */
async function askMadina() {
  if (!shell() || localStorage.getItem("tasmee.askedMadina") || opens < 2) return;
  if ((await downloadedPages("madina")) >= 604) return;
  localStorage.setItem("tasmee.askedMadina", "1");
  const yes = await ask("خط مصحف المدينة", "صفحات المصحف بخط مجمع الملك فهد، كما في المصحف الورقي، وهو أوضح وأجمل. حمّلها مرة واحدة (<strong>قرابة ٩٨ ميجا</strong>) ليعمل المصحف بلا إنترنت. وإن أجّلت، تُجلب كل صفحة من الإنترنت حين تفتحها.", "حمّله الآن", { no: "لاحقاً" });
  if (!yes) return;
  downloadsView();
  setTimeout(() => document.querySelector<HTMLElement>('#ms-list [data-msg="madina"]')?.click(), 700);
}

// ---------- the strip to move by pages, juz or quarters (opened from the page's corners) ----------
type ScrubBy = "page" | "juz" | "rub";
let scrub: { by: ScrubBy; n: number; idx: number } | null = null;
let scrubbing = false; // the strip is being moved: the page follows it, not the other way
const SCRUB_W = 64;
/** where an item of the strip goes, and what it is called */
const scrubPage = (by: ScrubBy, i: number) => (by === "page" ? i : by === "juz" ? juzFirstPage(i) : rubFirstPage(i));
const scrubIndex = (by: ScrubBy, p: number) => { const [f] = pageRange(p); return by === "page" ? p : by === "juz" ? juzOf(f) : rubOf(f); };
function scrubItem(by: ScrubBy, i: number) {
  if (by !== "rub") return arNum(i);
  const q = (i - 1) % 4;
  return q ? `<small>${RUB_AR[q]}</small>${arNum(Math.ceil(i / 4))}` : arNum(Math.ceil(i / 4));
}
function scrubOpen(by: ScrubBy) {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  if (scrub?.by === by) return scrubClose();
  const n = by === "page" ? TOTAL_PAGES : by === "juz" ? 30 : 240;
  const idx = scrubIndex(by, mushaf.page);
  scrub = { by, n, idx };
  let el = document.getElementById("scrub");
  if (!el) {
    el = document.createElement("div"); el.id = "scrub";
    el.innerHTML = `<div class="sc-back"></div><div class="sc-card" role="dialog" aria-label="التنقل في المصحف"><div class="sc-head"><span id="sc-surah"></span><b id="sc-now"></b><span id="sc-more"></span></div><div class="sc-strip" id="sc-strip"></div><div class="sc-bar"><i id="sc-fill"></i></div></div>`;
    document.body.append(el);
    el.querySelector<HTMLElement>(".sc-back")!.onclick = scrubClose;
  }
  const strip = $("sc-strip");
  strip.innerHTML = Array.from({ length: n }, (_, i) => `<button data-i="${i + 1}">${scrubItem(by, i + 1)}</button>`).join("");
  strip.style.setProperty("--w", SCRUB_W + "px");
  el.hidden = false;
  document.body.classList.add("scrubbing");
  requestAnimationFrame(() => { scrubTo(idx, false); scrubLabel(idx); });
  let settle = 0, raf = 0;
  strip.onscroll = () => {
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(() => {
      const i = Math.max(1, Math.min(n, Math.round(Math.abs(strip.scrollLeft) / SCRUB_W) + 1));
      if (i !== scrub?.idx) { scrub!.idx = i; scrubLabel(i); if (settings.vibrate) navigator.vibrate?.(4); }
    });
    clearTimeout(settle);
    settle = window.setTimeout(() => { if (!scrub) return; scrubbing = true; mushaf.go(scrubPage(by, scrub.idx), false); onPage(mushaf.page); scrubbing = false; }, 140);
  };
  strip.onclick = (e) => { const b = (e.target as HTMLElement).closest<HTMLElement>("[data-i]"); if (b) scrubTo(Number(b.dataset.i), true); };
}
/** the strip at item i (RTL: the first item at the right, scrollLeft from 0 down) */
function scrubTo(i: number, smooth: boolean) {
  const strip = $("sc-strip");
  strip.scrollTo({ left: -(i - 1) * SCRUB_W, behavior: smooth ? "smooth" : "auto" });
}
function scrubLabel(i: number) {
  if (!scrub) return;
  const { by, n } = scrub, p = scrubPage(by, i), [f] = pageRange(p);
  const r = by === "rub" ? i : rubOf(f), q = (r - 1) % 4;
  const hizb = `${q ? `${RUB_AR[q]} ` : ""}الحزب ${arNum(Math.ceil(r / 4))}`;
  const ay = ayahAt(by === "rub" ? rubFirstAyah(i) : f);
  $("sc-surah").textContent = surahName(ay.s);
  $("sc-now").textContent = by === "page" ? `صفحة ${arNum(p)}` : by === "juz" ? `الجزء ${arNum(i)}` : hizb;
  $("sc-more").textContent = by === "page" ? `الجزء ${arNum(juzOf(f))} · ${hizb}` : `صفحة ${arNum(p)}${by === "rub" ? ` · آية ${arNum(ay.a)}` : ""}`;
  $("sc-fill").style.width = `${((i - 1) / Math.max(1, n - 1)) * 100}%`;
  document.querySelectorAll<HTMLElement>("#sc-strip button").forEach((b) => {
    const d = Math.abs(Number(b.dataset.i) - i);
    b.className = d === 0 ? "on" : d <= 3 ? `d${d}` : "";
  });
}
/** the page moved by itself (swiped): the strip follows */
function scrubSync(p: number) {
  if (!scrub) return;
  const i = scrubIndex(scrub.by, p);
  if (i === scrub.idx) return;
  scrub.idx = i; scrubTo(i, true); scrubLabel(i);
}
function scrubClose() {
  scrub = null;
  const el = document.getElementById("scrub");
  if (el) el.hidden = true;
  document.body.classList.remove("scrubbing");
}

function onPage(p: number) {
  state.page = p;
  if (resumeAt && pageOf(resumeAt) !== p) resumeAt = 0; // left the page they were going to continue from
  syncSeg();
  $("w-surah").textContent = `سورة ${surahName(surahOfPage(p))}`;
  if (scrub && !scrubbing) scrubSync(p);
  $("bm").classList.toggle("on", state.bookmarks.some((id) => pageOf(id) === p));
}

$("bm").onclick = () => {
  const p = mushaf.page;
  let b = state.bookmarks;
  const had = b.some((id) => pageOf(id) === p);
  b = had ? b.filter((id) => pageOf(id) !== p) : [...b, pageRange(p)[0]];
  state.bookmarks = b;
  onPage(p);
};

// three steps: shown → hidden (the page stays, words appear as you recite) → بلا مصحف (no page at all) → shown
$("veil").onclick = () => {
  if (exam) return toast("المصحف مخفي حتى ينتهي التسميع غيباً", "", 2600);
  // (hidden for one take only, by اختبرني: what is chosen here is the reciter's own choice from now on)
  if (veilWas) { veilWas = null; holdVeil(null); }
  // the eye hides and shows; how it hides (the ayahs only, or the whole mushaf) is chosen in the top bar while hidden
  settings.veil = !settings.veil; settings.blind = false;
  saveSettings();
  syncVeil();
};
$("veil-seg").onclick = (e) => {
  const b = (e.target as HTMLElement).closest<HTMLElement>("[data-v]");
  if (!b || exam || live || starting) return;
  if (veilWas) { veilWas = null; holdVeil(null); }
  settings.veil = true; settings.blind = b.dataset.v === "blind";
  saveSettings();
  syncVeil();
};
function syncVeil() {
  if (settings.blind) settings.veil = true;
  document.body.classList.toggle("veiled", settings.veil);
  document.body.classList.toggle("blind", settings.blind);
  $("veil-seg").querySelectorAll<HTMLElement>("[data-v]").forEach((b) => b.classList.toggle("on", (b.dataset.v === "blind") === settings.blind));
  $("blind").hidden = !settings.blind;
  $("veil").setAttribute("aria-pressed", String(settings.veil));
  $("veil").setAttribute("aria-label", settings.blind ? "تسميع بلا مصحف (اضغط لإظهار الآيات)" : settings.veil ? "الآيات مخفية (اضغط للتسميع بلا مصحف)" : "إخفاء الآيات");
  syncHint();
  blindDirty();
}

// ---------- تسميع بلا مصحف: only the words recited so far, as plain running text ----------
let blindQueued = false;
function blindDirty() {
  if (!settings.blind || blindQueued) return;
  blindQueued = true;
  requestAnimationFrame(() => { blindQueued = false; blindRender(); });
}
function blindRender() {
  if (!settings.blind || !mushaf) return;
  const order = (k: string) => { const [s, a, w] = k.split(":").map(Number); return ayahId(s, a) * 1000 + w; };
  const keys = [...new Set([...mushaf.said, ...mushaf.hints, ...mushaf.marks.keys()])].sort((x, y) => order(x) - order(y));
  const out: string[] = [];
  let prev = 0;
  for (const k of keys) {
    const [s, a, w] = k.split(":").map(Number);
    const id = ayahId(s, a), ay = ayahAt(id);
    if (!ay || !ay.w[w - 1]) continue;
    const o = order(k);
    if (prev && o !== prev + 1 && !(w === 1 && Math.floor(prev / 1000) === id - 1)) out.push(`<span class="bl-gap">…</span>`);
    if (w === 1 && a === 1) out.push(`<span class="bl-sura">${surahName(s)}</span>`);
    const m = mushaf.marks.get(k);
    const cls = m ? `bw m ${m}` : mushaf.hints.has(k) && !mushaf.said.has(k) ? "bw hint" : "bw";
    out.push(`<span class="${cls}" data-k="${k}">${esc(ay.w[w - 1])}</span>`);
    if (w === ay.w.length) out.push(`<span class="bl-am">${arNum(a)}</span>`);
    prev = o;
  }
  const box = $("bl-text");
  box.innerHTML = out.join(" ");
  $("bl-empty").hidden = keys.length > 0;
  box.scrollTop = box.scrollHeight;
  $("bl-where").textContent = hidePlace() ? (exam?.title ?? "اختبار") : lastPos ? surahName(ayahAt(lastPos.id).s) : live ? "يبحث عن موضعك…" : "تسميع بلا مصحف";
  $("bl-sub").textContent = lastPos ? `الآية ${arNum(ayahAt(lastPos.id).a)}` : "";
}
// (holding a word in the running text: the phone's long-press menu, taken as a long press)
$("bl-text").addEventListener("contextmenu", (e) => {
  const w = (e.target as HTMLElement).closest<HTMLElement>(".bw");
  if (!w) return;
  e.preventDefault();
  const [s, a, n] = w.dataset.k!.split(":").map(Number);
  mushaf.onWordLong(s, a, n);
});
$("bl-text").addEventListener("click", (e) => {
  const w = (e.target as HTMLElement).closest<HTMLElement>(".bw");
  if (!w) return;
  const [s, a, n] = w.dataset.k!.split(":").map(Number);
  mushaf.onWordTap(s, a, n);
});
function syncHeat() {
  document.body.classList.toggle("show-heat", settings.heat);
  $("heat").setAttribute("aria-pressed", String(settings.heat));
  // (the button's label is «الأخطاء السابقة»: «الأخطاء» alone read as counting mistakes, not showing the old ones)
  $("heat").setAttribute("aria-label", settings.heat ? "إخفاء الأخطاء السابقة" : "إظهار الأخطاء السابقة");
  mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
}
$("heat").onclick = () => {
  settings.heat = !settings.heat; saveSettings(); syncHeat();
  const n = Object.keys(state.wscore ?? {}).length;
  if (settings.heat && !n) toast("لا أخطاء سابقة لتظهر بعد", "", 2400); // (otherwise the page itself shows it)
};
function syncHint() {
  const h = document.getElementById("hint");
  if (h) h.hidden = !(settings.veil && document.body.classList.contains("live"));
}

// ---------- الفتح: reveal the next word or ayah while reciting from memory ----------
function nextHidden(): { id: number; w: number } | null {
  let pos = lastPos ? { ...lastPos } : null;
  if (!pos) { const [from] = pageRange(mushaf.page); pos = { id: from, w: 0 }; }
  let { id, w } = pos;
  for (let n = 0; n < 200 && id <= 6236; n++) {
    const ay = ayahAt(id);
    if (w < ay.w.length) w++; else { id++; w = 1; if (id > 6236) break; }
    const k = wkey(ayahAt(id).s, ayahAt(id).a, w);
    if (!mushaf.said.has(k) && !mushaf.hints.has(k)) return { id, w };
  }
  return null;
}
function giveHint() {
  if (!live || !settings.veil) return;
  const nx = nextHidden();
  if (!nx) return;
  const ay = ayahAt(nx.id);
  const keys = settings.hint === "ayah"
    ? ay.w.map((_, i) => wkey(ay.s, ay.a, i + 1)).filter((_, i) => i + 1 >= nx.w)
    : [wkey(ay.s, ay.a, nx.w)];
  if (pageOf(nx.id) !== mushaf.page) mushaf.go(pageOf(nx.id));
  mushaf.markHint(keys);
  blindDirty();
  if (!mushaf.marks.has(keys[0])) { extra.set(keys[0], mistakeOf(keys[0], "hinted")); mushaf.setMark(keys[0], "hinted"); liveCount(); }
  hintsUsed++;
  lastAutoHintAt = Date.now();
}
$("hint").onclick = () => giveHint();
// automatic الفتح after a stretch of silence
setInterval(() => {
  if (!live || exam || !settings.veil || !settings.autoHint || !lastPos) return;
  const quiet = Date.now() - Math.max(lastMoveAt, lastVoiceAt, lastAutoHintAt);
  if (quiet > settings.autoHint * 1000) giveHint();
}, 500);

// ---------- live recitation ----------
let live: Live | null = null;
let starting = false;
let stopping = false;
let cancelStart = false;
let lastPos: { id: number; w: number } | null = null;
let confirmed = new Map<string, CheckerEvent>();
const skipSpans = new Map<string, string[]>();
/** omissions the engine says are still owed (read past, not yet confirmed): mistake id → word */
const owed = new Map<string, string>();
let jumps: { from: { id: number; w: number }; to: { id: number; w: number } }[] = [];
let lagWarned = false;
let advancedFrom = 0; // page we turned away from on our own at its last word
let repeatPage = 0; // page being repeated for ورد الحفظ: going back to its top is not a mistake
let quietUntil = 0; // ignore the engine's reaction to that jump back for a moment
const ignored = new Set<string>();
let hintsUsed = 0;
/** mistakes the engine did not give: words the reciter marked himself, and places الفتح was needed */
const extra = new Map<string, Mistake>();
const mistakeOf = (k: string, cls: string): Mistake => { const [s, a, w] = k.split(":").map(Number); return { cls, s, a, w, text: ayahAt(ayahId(s, a))?.w[w - 1] ?? "" }; };
function liveCount() {
  if (live && (exam || liveKind === "hifz")) setTimeout(syncSeg, 0); // (the cue shows the mistakes so far)
  blindDirty();
  const n = new Set([...[...confirmed.values()].map((e) => wkey(e.location.surah, e.location.ayah, e.location.word)), ...extra.keys()]).size;
  $("live-count").textContent = n ? `${arNum(n)} ${n === 1 ? "خطأ" : n === 2 ? "خطآن" : n <= 10 ? "أخطاء" : "خطأ"}` : "";
}
function markOwnMistake(k: string) {
  if (mushaf.marks.has(k)) return;
  extra.set(k, mistakeOf(k, "manual"));
  mushaf.setMark(k, "manual");
  liveCount();
  if (settings.vibrate) navigator.vibrate?.(25);
  undoToast("سُجّل خطأ", () => dismissMistake(k), 3500);
}
let lastMoveAt = 0, lastVoiceAt = 0, lastAutoHintAt = 0;

const MIC_D = "M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3";
function micUI(mode: "idle" | "loading" | "live") {
  const m = $("mic");
  m.classList.toggle("live", mode === "live");
  m.classList.toggle("loading", mode === "loading");
  m.setAttribute("aria-label", mode === "idle" ? (settings.plain ? "ابدأ القراءة (قراءة فقط)" : "ابدأ التلاوة") : "إيقاف");
  $("mic-glyph").setAttribute("d", mode === "idle" ? MIC_D : "M7.5 7.5h9v9h-9z");
  if (mode !== "loading") $("mic").style.setProperty("--p", "0");
  $("live-chip").hidden = mode === "idle";
  document.body.classList.toggle("live", mode !== "idle");
  syncHint();
}

/**
 * Telling the engine where a recitation starts lets it check from the very first word. It takes one surah only, and
 * for a stretch after the reciter leaves what was declared it cannot be sure of any mistake. So: declare to the end of
 * the surah, and only when what is about to be read stays inside that surah; otherwise let it find the place itself.
 */
function pagePassage(pg: number, half?: number): Passage | null {
  let [from, to] = pageRange(pg);
  const sp = half ? pageSplit(pg) : null;
  if (sp && half === 1) to = sp.id;
  if (sp && half === 2) {
    if (sp.w < ayahAt(sp.id).w.length) return null; // the second half starts inside an ayah: nothing to anchor on
    from = sp.id + 1;
  }
  const a = ayahAt(from), b = ayahAt(to);
  if (!a || !b || a.s !== b.s) return null;
  return { surah: a.s, fromAyah: a.a, toAyah: surahs[a.s - 1].n };
}
/** Continuing from an ayah: declared when enough of its surah is left to be worth the unsure stretch after the surah ends. */
function passageFrom(id: number): Passage | null {
  const a = ayahAt(id);
  if (!a) return null;
  let left = 0;
  for (let i = id; left < 40 && ayahAt(i)?.s === a.s; i++) left += ayahAt(i).w.length;
  return left >= 40 ? { surah: a.s, fromAyah: a.a, toAyah: surahs[a.s - 1].n } : null;
}

/** this take is قراءة فقط: followed, with no mistakes, alerts or stops */
let plainTake = false;
/** what the take is, for its record: set by the one who starts it (the wird, اختبرني), else from the setting */
let liveKind: TakeKind = "tasmee";
let nextKind: TakeKind | null = null;
/** pages of a wird read to their end in this take */
let passes = 0;
/** قراءة فقط in the memorization wird or اختبرني: still no mistakes or stops, but the place is kept: a move far
 *  away is not followed, and words passed over on the way to a near place count as read (the engine can lose fast
 *  reading for a moment). Repetitions of the wird are counted as usual. */
let plainKeep = false;
/** the most words a move within the wird can pass over and still be taken as read */
const PLAIN_NEAR = 80;
/** `check`: a take that is a test by nature (the memorization wird, اختبرني) */
async function startLive(passage: Passage | null = null, check = false, judged = false) {
  if (starting || live) return;
  plainTake = settings.plain && !judged; // (التسميع and the quizzes are judged: «قراءة فقط» does not apply to them)
  liveKind = nextKind ?? (plainTake ? "read" : "tasmee"); nextKind = null; passes = 0;
  plainKeep = plainTake && check;
  document.body.classList.toggle("plain-take", plainTake);
  commitPending();
  pending = null;
  starting = true;
  cancelStart = false;
  player.stop();
  mushaf.clearSession(); blindDirty();
  leaving = 0;
  confirmed = new Map(); skipSpans.clear(); owed.clear(); unsure = []; extra.clear(); segPassed = ""; jumps = []; stops = []; held = null; heldBy = ""; lastOrigin = ""; cand = null; run = 0; $("live-chip").classList.remove("held"); lastPos = null; lagWarned = false; advancedFrom = 0; repeatPage = 0; quietUntil = 0; ignored.clear(); hintsUsed = 0; lastMoveAt = lastVoiceAt = lastAutoHintAt = 0; noiseFloor = NaN;
  $("live-count").textContent = "";
  $("live-txt").textContent = "جارٍ التجهيز…";
  $("live-chip").classList.remove("locked");
  micUI("loading");
  const l = new Live(passage);
  if (settings.recordTakes) l.rec = new Recorder();
  try {
    await l.start(onEvent, onLevel, (f) => $("mic").style.setProperty("--p", String(Math.round(f * 100))), onLag,
      (msg) => { if (live === l) { toast(esc(msg || "توقف محرك الاستماع."), "err", 6000); stopLive(); } });
    if (cancelStart) { starting = false; await l.stop(); micUI("idle"); return; }
    live = l;
    baseMarks = new Set(mushaf.marks.keys());
    syncSeg();
    micUI("live");
    $("live-txt").textContent = plainTake ? "قراءة فقط · ابدأ من أي موضع…" : "ابدأ التلاوة من أي موضع…";
  } catch (e) {
    micUI("idle");
    if (!cancelStart) {
      const reason = (e as { reason?: string }).reason;
      toast(reason === "denied" ? "اسمح للتطبيق باستخدام المايكروفون من إعدادات الجوال ثم حاول مرة أخرى." : `تعذّر بدء الاستماع: ${esc((e as Error).message ?? String(e))}`, "err", 5000);
    }
  } finally {
    starting = false;
  }
}

/** the take is ended only to go on to the next page of a set (ورد التثبيت): saved without a result sheet */
let goingOn = false;
/** the ayahs hidden for a recital from memory, and shown again when the take ends */
let veilWas: { veil: boolean; blind: boolean } | null = null;
/** for a recital from memory the mushaf is hidden altogether (only the words recited show) */
function autoVeil(blind = true) {
  if (settings.veil && (settings.blind || !blind)) return;
  veilWas ??= { veil: settings.veil, blind: settings.blind };
  holdVeil(veilWas); // (whatever saves the settings meanwhile keeps the reciter's own choice)
  settings.veil = true; if (blind) settings.blind = true; syncVeil();
}
function unVeil() { document.body.classList.toggle("quizzing", hidePlace()); if (!veilWas) return; settings.veil = veilWas.veil; settings.blind = veilWas.blind; veilWas = null; holdVeil(null); syncVeil(); }
/** the mistakes marked in this take (the engine's, and the reciter's own by a long press) on a page or among keys */
let baseMarks = new Set<string>();
function takeKeys(on: (k: string) => boolean): string[] {
  const out: string[] = [];
  for (const k of mushaf.marks.keys()) if (!baseMarks.has(k) && on(k)) out.push(k);
  return out;
}
async function stopLive() {
  setBars(true);
  const l = live;
  if (!l) return;
  live = null;
  cueSay = null; syncSeg();
  clearTimeout(examEndT);
  const cut = !goingOn && exam ? exam : null; // a recital from memory stopped before its end
  if (!goingOn) { exam = null; meQuiz = false; meCue = ""; unVeil(); }
  stopping = true;
  micUI("idle"); // the button responds at once; the engine settles in the background
  onLevel(-100);
  mushaf.setCurrent(null);
  let mistakes: CheckerEvent[] = [], ms = Date.now() - l.started;
  try { ({ mistakes, ms } = await l.stop()); } finally { stopping = false; }
  const all = new Map<string, CheckerEvent>();
  confirmed.forEach((e) => all.set(e.id, e));
  mistakes.forEach((e) => { if (!ignored.has(e.id)) all.set(e.id, e); });
  const list = settings.showMistakes && !plainTake ? [...all.values()] : [];
  for (const m of list) mushaf.setMark(wkey(m.location.surah, m.location.ayah, m.location.word), m.errorClass);
  const recited = [...new Set([...mushaf.said].map((k) => { const [s, a] = k.split(":").map(Number); return ayahId(s, a); }))];
  const ms2: Mistake[] = list.map((m) => ({
    cls: m.errorClass, s: m.location.surah, a: m.location.ayah, w: m.location.word,
    text: ayahAt(ayahId(m.location.surah, m.location.ayah))?.w[m.location.word - 1] ?? "",
  }));
  for (const [k, m] of extra) if (!ms2.some((x) => wkey(x.s, x.a, x.w) === k)) ms2.push(m);
  ms2.sort((x, y) => ayahId(x.s, x.a) - ayahId(y.s, y.a) || x.w - y.w);
  pending = { rec: l.rec && l.rec.seconds > 4 ? l.rec.wav() : undefined, started: l.started, ms, recited, mistakes: ms2, said: [...mushaf.said], saved: false, plain: plainTake, kind: liveKind, hints: hintsUsed, passes };
  const quiet = goingOn; goingOn = false;
  if (!settings.showSummary || plainTake || quiet || document.hidden) commitPending();
  // the phone could not keep up with the full model: use the light one next time
  if (l.maxLag > 3000 && settings.tier !== "lite" && activeTier !== "lite") {
    if (settings.tier === "auto") rememberTooSlow(); else { settings.tier = "lite"; saveSettings(); }
    toast("جهازك كان يتأخر في المتابعة بالنموذج الكامل، فسأستعمل الخفيف من المرة القادمة.", "", 4500);
  }
  blindDirty();
  if (quiet) { /* the next page starts by itself */ }
  else if (plainTake) { if (recited.length) toast(`انتهت القراءة · ${pagesN(new Set(recited.map(pageOf)).size)}`, "", 2500); }
  else if (settings.showSummary) summarySheet(recited, ms2, ms);
  else if (recited.length) toast(ms2.length ? `انتهت التلاوة · ${arNum(ms2.length)} ${ms2.length === 1 ? "خطأ" : "أخطاء"}` : "انتهت التلاوة", "", 2500);
  if (cut) toast(cut.quiz && cut.i > 0 ? `أُوقف ${cut.title}. ما أنهيته من الأسئلة محفوظ (${arNum(cut.i)} من ${arNum(cut.parts.length)})، وتكمل من السؤال الذي وقفت عنده` : `أُوقف ${cut.title} قبل نهايته، فلم يُحسب. أعده من ورده متى شئت`, "", 4600);
}

/** The last take, kept until the reciter has looked at its mistakes (and removed false ones). */
let pending: { rec?: Blob; started: number; ms: number; recited: number[]; mistakes: Mistake[]; said: string[]; saved: boolean; plain?: boolean; kind?: TakeKind; hints?: number; passes?: number; sid?: string; before?: Record<string, number> } | null = null;
function commitPending() {
  const p = pending;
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
    if (p.rec) saveRec(p.started, p.rec);
    addSession({ id: p.sid, start: p.started, ms: p.ms, mode: "free", ayahs: p.recited, mistakes: p.mistakes, kind: p.kind, hints: p.hints || undefined, passes: p.passes || undefined });
  }
}
// the phone may close the app while the result is open: keep the take
// the phone cannot hear from the background: a take left running there ends after half a minute
let hiddenTimer = 0;
let syncedDay = todayKey();
document.addEventListener("visibilitychange", () => {
  clearTimeout(hiddenTimer);
  if (!document.hidden) {
    // back on another day (the app was left open overnight): the reminders, the home-screen widget and the weekly
    // backup follow the new day, as when the app is opened
    if (todayKey() !== syncedDay) { syncedDay = todayKey(); syncReminder(); autoBackup(); }
    return;
  }
  appLeft();
  if (!live) commitPending();
  else hiddenTimer = window.setTimeout(() => { if (document.hidden && live) stopLive(); }, 30000);
});
addEventListener("pagehide", () => commitPending());

/**
 * "It wasn't a mistake". scope "take": a word marked in the last recitation — only that recitation's record of it goes.
 * scope "all": the reciter clears the word's whole history (أخطائي, or a past mistake shown on the page).
 */
function dismissMistake(k: string, scope: "take" | "all" = "take") {
  const [s0, a, w] = k.split(":").map(Number);
  const wasSkip = mushaf.marks.get(k) === "skipped_passage";
  mushaf.setMark(k, null);
  for (const [id, e] of confirmed) if (wkey(e.location.surah, e.location.ayah, e.location.word) === k) {
    confirmed.delete(id); ignored.add(id);
    skipSpans.get(id)?.forEach((x) => mushaf.setMark(x, null));
  }
  // a skipped stretch: its following words carry the same mark
  if (wasSkip) {
    let [cs, ca, cw] = [s0, a, w + 1];
    for (let n = 0; n < 80; n++) {
      const ay = ayahAt(ayahId(cs, ca));
      if (!ay) break;
      if (cw > ay.w.length) { const nx = ayahAt(ayahId(cs, ca) + 1); if (!nx) break; cs = nx.s; ca = nx.a; cw = 1; }
      const kk = wkey(cs, ca, cw);
      if (mushaf.marks.get(kk) !== "skipped_passage") break;
      mushaf.setMark(kk, null); cw++;
    }
  }
  const inTake = !!pending?.mistakes.some((m) => wkey(m.s, m.a, m.w) === k);
  if (pending) pending.mistakes = pending.mistakes.filter((m) => wkey(m.s, m.a, m.w) !== k);
  if (scope === "all") forgetMistake(s0, a, w);
  else if (inTake && pending?.saved) {
    if (pending.sid) forgetTakeMistake(pending.sid, s0, a, w, pending.before?.[k] ?? 0);
    else if (pending.before) forgetTakeMistake("", s0, a, w, pending.before[k] ?? 0);
  } else if (!inTake && !live) forgetMistake(s0, a, w); // a word coloured by older recitations
  mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
  extra.delete(k);
  if (live) liveCount(); else $("live-count").textContent = "";
  blindDirty();
}

/** the microphone button shows which kind of take it starts */
function syncPlain() {
  document.body.classList.toggle("plain", settings.plain);
  if (!live && !starting) $("mic").setAttribute("aria-label", settings.plain ? "ابدأ القراءة (قراءة فقط)" : "ابدأ التلاوة");
}
// a long press on the microphone switches between تسميع and قراءة فقط (not during a take)
let micHeld = 0, micLong = false;
$("mic").addEventListener("pointerdown", () => {
  micLong = false;
  clearTimeout(micHeld);
  if (live || starting || stopping) return;
  micHeld = window.setTimeout(() => {
    micLong = true;
    settings.plain = !settings.plain; saveSettings(); syncPlain();
    if (settings.vibrate) navigator.vibrate?.(30);
    toast(settings.plain ? "<b>قراءة فقط</b><br>يتابعك ويقلّب الصفحات، بلا أخطاء ولا تنبيه" : "<b>تسميع</b><br>يصحّح لك وينبّهك", "", 2600);
  }, 550);
});
for (const ev of ["pointerup", "pointerleave", "pointercancel"]) $("mic").addEventListener(ev, () => clearTimeout(micHeld));
$("mic").addEventListener("contextmenu", (e) => e.preventDefault());
$("mic").onclick = () => {
  if (micLong) { micLong = false; return; }
  if (live) return void stopLive();
  if (stopping) return toast("لحظة، أُنهي التلاوة السابقة…", "", 1500);
  if (starting) { cancelStart = true; micUI("idle"); return; }
  // just chose "continue from the last recitation": the engine knows where it picks up (to the end of that surah)
  const r = resumeAt && mushaf.page === pageOf(resumeAt) ? resumeAt : 0;
  resumeAt = 0;
  startLive(r ? passageFrom(r) : null);
};
let resumeAt = 0;

const waveBars = () => [...document.querySelectorAll<HTMLElement>("#wave i")];
const WAVE_SHAPE = [0.55, 0.85, 1, 0.75, 0.5];
let noiseFloor = NaN;
function onLevel(db: number) {
  // speech = clearly above the room's own steady noise (a fan or AC hum must not count as reciting)
  if (db > -100) {
    noiseFloor = Number.isNaN(noiseFloor) || db < noiseFloor ? db : noiseFloor + (db - noiseFloor) * 0.004;
    if (db > noiseFloor + 9 && db > -50) lastVoiceAt = Date.now();
  }
  const v = Math.max(0, Math.min(1, (db + 55) / 45));
  $("lvl").style.transform = `scale(${1 + v * 0.12})`;
  waveBars().forEach((b, i) => (b.style.height = `${4 + v * 10 * WAVE_SHAPE[i] * (0.75 + Math.random() * 0.5)}px`));
}
function onLag(ms: number) {
  if (ms > 6000 && !lagWarned) { lagWarned = true; toast("جهازك يتأخر في المتابعة. سيتحسن مع النموذج الخفيف من الإعدادات.", "", 4000); }
}

function* wordsBetween(a: { id: number; w: number }, b: { id: number; w: number }) {
  let id = a.id, w = a.w, n = 0;
  while ((id < b.id || (id === b.id && w <= b.w)) && n++ < 80) {
    const ay = ayahAt(id);
    yield wkey(ay.s, ay.a, w);
    if (w < ay.w.length) w++; else { id++; w = 1; }
  }
}

function onEvent(e: EngineEvent) {
  if (!live && !starting) return;
  if (e.type === "position") onPosition(e);
  else if (e.type === "checker") onChecker(e);
}

// ---------- التعليمات: shown the first time, and from the settings ----------
function tourSheet(back?: () => void) {
  if (!localStorage.getItem("tasmee.tour")) setTimeout(function wait() { if ($("sheet").hidden && !document.getElementById("tour-ov")) askMadina(); else setTimeout(wait, 1500); }, 3000);
  localStorage.setItem("tasmee.tour", "1");
  if (back) closeSheet();
  const all: [string, string, string][] = [
    [ICON.book, "أهلاً بك في تلاوة", "مصحف يسمعك وأنت تقرأ من حفظك، ويتابعك كلمة كلمة، وينبّهك إذا أخطأت. يعمل بلا إنترنت، وصوتك لا يخرج من جوالك."],
    [ICON.mic, "اضغط المايك واقرأ", "من أي موضع، يعرف مكانك من أول كلمات. والكلمة الخاطئة أو الناقصة تتلوّن مكانها."],
    [ICON.target, "إذا نسيت آية أو انتقلت", "يوقفك حتى ترجع وتكمل، والكلمة والكلمتان والثلاث ينبّهك عليها فقط. وإن قصدت الانتقال فاضغط «تابع من هنا»، أو أوقف المايك وابدأ من جديد."],
    [ICON.mic, "اضغط المايك مطوّلاً: قراءة فقط", "إذا أردت أن تقرأ قراءة عادية بلا تنبيه على خطأ أو انتقال. وفي الحفظ والتسميع يعدّ ما قرأته ولا يقف عند كل كلمة."],
    [ICON.grid, "ضغطة على الصفحة", "تخفي الأشرطة فوق وتحت لتأخذ الصفحة الشاشة كلها. والجزء والربع ورقم الصفحة في زوايا الصفحة تحت: اضغط أحدها يظهر شريط تنتقل به بين الأجزاء أو الأرباع أو الصفحات."],
    [ICON.check, "اضغط مطوّلاً على كلمة", "تفتح آيتها: التفسير والاستماع والنسخ. وأثناء التلاوة يسجّل الضغط المطوّل خطأً بنفسك، وإذا حذفت شيئاً بالخطأ فاضغط «تراجع» في الشريط الذي يظهر."],
    [ICON.eye, "زر العين", "يخفي الآيات فتظهر كلماتها مع قراءتك. وحين تختفي يظهر أعلى الشاشة اختيار «بلا مصحف»: يختفي شكل الصفحة كله للتسميع. وإن توقفت يفتح عليك كلمة أو آية."],
    [ICON.repeat, "أورادك", "من «الأوراد» تضيف ما تريد: ورد الحفظ (جديد وجوار ومراجعة)، وورد التثبيت لتكرار المحفوظ، وورد الختمة تختمها في المدة التي تختارها. ولكل قسم زر يبدأه بالمايك، ويعدّ التطبيق ما قرأته."],
    [ICON.book, "الورد قراءة، والتسميع غيباً", "الورد تقرؤه من المصحف. وإن أردت أشدّ من ذلك ففي «القيود» تسميع الجديد واختبار الجوار والمراجعة: يختفي المصحف كله، وتُعطى أول الآية بلا اسم السورة، وعند نهاية السؤال يقال لك «حسبك». وما أنهيته من الأسئلة محفوظ لو توقفت."],
    [ICON.check, "أتممت بضغطة", "قرأت وردك بلا التطبيق؟ زر «أتممت» يحسب القسم منتهياً بعد تأكيد، ومعه «تراجع». و«+» و«−» لتعديل العدّ بيدك."],
    [ICON.layers, "المحفوظ والسجل والأخطاء", "في «المحفوظ» تضيف سورة أو جزءاً أو صفحات، والجديد لا يأتيك من محفوظك أبداً. وفي «السجل» كل جلسة بمدتها وأخطائها وتقرير أسبوعك، وتشاركها مع شيخك. وفي «أخطائي» ما يتكرر خطؤك فيه والمتشابهات."],
    [ICON.headph, "الاستماع والتحميلات", "اضغط مطوّلاً على كلمة ثم «استمع من هنا»: تختار القارئ والتكرار ثم يبدأ. و«التحميلات» في الإعدادات: التلاوات لتسمع بلا إنترنت، ومصحف المدينة ومصحف التجويد الملوّن ومفتاح ألوانه، والتفاسير. وعلاماتك في الفهرس مع السور والأجزاء، وزر «الأخطاء» في الشريط السفلي يظهر مواضع أخطائك السابقة."],
    [ICON.target, "ودجت الشاشة الرئيسية", "اضغط مطوّلاً على شاشة جوالك ← الودجت ← تلاوة. يعرض أقسام ورد اليوم، وتبدأ أي قسم بضغطة منه، ويتكيّف مع أي حجم تختاره."],
    [ICON.sliders, "الإعدادات", "المصحف وحجم خطه، والتلاوة، والفتح عليك، والقارئ، وبياناتك ونسختها الاحتياطية، وشكل ودجت الشاشة الرئيسية. وهذه التعليمات متى أردتها."],
  ];
  // the first opening shows the five that matter; the rest waits in the settings («التعليمات الكاملة»)
  const cards = back ? all : [...[0, 1, 2, 6, 7].map((i) => all[i]), [ICON.sliders, "والباقي في الإعدادات", "كل ما في التطبيق مشروح في «التعليمات الكاملة» آخر الإعدادات، متى أردته."] as [string, string, string]];
  document.getElementById("tour-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "tour-ov";
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  let i = 0;
  const done = () => { ov.remove(); back?.(); };
  const draw = (dir = 0) => {
    const [icon, t0, d0] = cards[i], t = dg(t0), d = dg(d0), last = i === cards.length - 1;
    ov.innerHTML = `<div class="tour-card${dir ? (dir > 0 ? " in-next" : " in-prev") : ""}">
      <button class="tour-skip" id="tour-skip">${last ? "" : "تخطَّ"}</button>
      <div class="ti">${icon}</div><h2>${t}</h2><p>${d}</p>
      <div class="tour-dots">${cards.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
      <div class="tour-nav"><button class="btn" id="tour-prev" ${i ? "" : "disabled"}>السابق</button><button class="btn primary" id="tour-next">${last ? "ابدأ" : "التالي"}</button></div></div>`;
    $("tour-skip").onclick = done;
    $("tour-prev").onclick = () => { if (i) { i--; draw(-1); } };
    $("tour-next").onclick = () => { if (last) done(); else { i++; draw(1); } };
    $("tour-next").focus();
  };
  // a swipe moves between the cards too (right to left script: swiping right goes on)
  let sx = 0;
  ov.addEventListener("pointerdown", (e) => (sx = e.clientX));
  ov.addEventListener("pointerup", (e) => { const dx = e.clientX - sx; if (Math.abs(dx) < 50) return; if (dx > 0 && i < cards.length - 1) { i++; draw(1); } else if (dx < 0 && i) { i--; draw(-1); } });
  document.body.appendChild(ov);
  draw();
}

// (while a long press is still held: no selection menu of the phone's either)
document.addEventListener("contextmenu", (e) => { if (document.body.classList.contains("nosel")) e.preventDefault(); }, true);
document.addEventListener("selectstart", (e) => { if (document.body.classList.contains("nosel")) e.preventDefault(); }, true);

// ---------- the bars above and below: a tap on the page hides them (the page takes the whole screen), another brings them back ----------
let longHintShown = false;
function setBars(shown: boolean) {
  if (document.body.classList.contains("bare") === !shown) return;
  // The page gets more (or less) room. It is laid out for it at once, then eased from where it was to where it is
  // now, in one movement with the bars: no jump, and no second change after the bars have gone.
  const box = () => document.querySelector<HTMLElement>(`#pager .slide[data-p="${mushaf.page}"] .qlines, #pager .slide[data-p="${mushaf.page}"] .txt`);
  const el0 = box(), a = el0?.getBoundingClientRect();
  document.body.classList.toggle("bare", !shown);
  mushaf.refit();
  const el = box(), b = el?.getBoundingClientRect();
  if (!el || !a || !b || !a.width || !b.width || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const printed = el.classList.contains("qlines");
  // (the app's own font reflows its lines: it is only moved and faded)
  const sc = printed ? `${a.width / b.width}, ${a.height / b.height}` : "1";
  el.style.transition = "none";
  el.style.transformOrigin = "0 0";
  el.style.transform = `translate(${a.left - b.left}px, ${a.top - b.top}px) scale(${sc})`;
  if (!printed) el.style.opacity = "0.35";
  void el.offsetWidth;
  el.style.transition = "transform .28s cubic-bezier(.2,.7,.2,1), opacity .28s ease";
  el.style.transform = ""; el.style.opacity = "";
  setTimeout(() => { el.style.transition = ""; el.style.transformOrigin = ""; }, 320);
}
function toggleBars() { setBars(document.body.classList.contains("bare")); }

// ---------- jumps: forgetting an ayah, or moving to another place ----------
type Pos = { id: number; w: number };
/** `origin`: where the engine's evidence began when the stop was made (still the same there = the reciter never went back) */
let held: { at: Pos; msg: string; origin: string; kind: "forgot" | "moved"; key: string } | null = null;
let heldBy = "";
/** the words (counted from the start of the mushaf) the reciter was stopped at in this take */
let stops: number[] = [];
let run = 0;
/** words shown from a place the engine had not yet locked on (its guess on the open page), until its first lock; null after it */
let unsure: string[] | null = [];
/** where the engine's evidence for the last followed word began */
let lastOrigin = "";
// a word, two or three left out are only pointed out (the engine marks them); more than that stops the follow
// until the reciter goes back for them
const SKIP_OK = 3;
// the first words of a take only settle where the reciter is (the engine's first guess can be wrong);
// after them the place is fixed until the microphone is stopped
const SETTLED = 6;
let cand: { id: number; w: number } | null = null; // a far place heard once: a second word there confirms the move
let ordCum: number[] | null = null;
/** position of a word counted from the start of the Quran */
function ord(p: { id: number; w: number }) {
  if (!ordCum) { ordCum = [0]; for (let i = 1; ayahAt(i); i++) ordCum[i] = ordCum[i - 1] + ayahAt(i).w.length; }
  return (ordCum[p.id - 1] ?? 0) + p.w;
}
// the engine can report the first word or two of the next ayah before they are read
const EARLY = 2;
const earlyOnly = (a: { id: number; w: number }) => a.w <= EARLY && ayahAt(a.id).w.length > a.w;
/** how many words are left unread going forward from a to c. `fresh`: the engine has just found this place anew;
 *  then, when c is past a's ayah and only that ayah's first word or two were heard, those count as unread too
 *  (they were the engine's guess before it found where the reciter really went) */
function unread(a: { id: number; w: number }, c: { id: number; w: number }, fresh = false) {
  const n = ord(c) - ord(a) - 1;
  return fresh && c.id > a.id && earlyOnly(a) ? n + a.w : n;
}
function back(p: { id: number; w: number }, n: number) {
  let { id, w } = p;
  for (; n > 0; n--) { if (w > 1) w--; else if (ayahAt(id - 1)) { id--; w = ayahAt(id).w.length; } }
  return { id, w };
}
/** the half page a word is in, numbered through the mushaf (the same halves the hifz plan uses) */
function halfOf(p: { id: number; w: number }) {
  const pg = pageOf(p.id), sp = pageSplit(pg);
  return pg * 2 + (sp && ord(p) > ord(sp) ? 1 : 0);
}
const isAyahEnd = (p: { id: number; w: number }) => p.w >= ayahAt(p.id).w.length;
/** continuing from the anchor: on from it leaving at most a few words out, or going back to repeat (the half page they are in, or the one before it) */
function nearAnchor(a: { id: number; w: number }, c: { id: number; w: number }, fresh = false) {
  // after the last word of the mushaf nothing can be skipped: a khatm goes on to al-Fatiha
  if (isAyahEnd(a) && !ayahAt(a.id + 1)) return true;
  if (ord(c) >= ord(a)) return unread(a, c, fresh) <= SKIP_OK;
  // the engine can report the first word of the next ayah a little early: judge the half from two words back
  return halfOf(c) >= halfOf(back(a, 2)) - 1;
}
function jumpKind(last: { id: number; w: number }, cur: { id: number; w: number }, fresh = false): "forgot" | "moved" | null {
  if (nearAnchor(last, cur, fresh)) return null;
  const d = ord(cur) - ord(last);
  const sameSurah = ayahAt(cur.id).s === ayahAt(last.id).s;
  return d > 0 && sameSurah && cur.id - last.id <= 12 ? "forgot" : "moved";
}
/** المتشابهات: the ayah the reciter should have gone on with, and the one they slipped into instead */
type Similar = { a: number; b: number; n: number; t: number };
const SIM_KEY = "tasmee.similar";
function loadSimilar(): Record<string, Similar> {
  try { const v = JSON.parse(localStorage.getItem(SIM_KEY) ?? "{}"); return v && typeof v === "object" ? v : {}; } catch { return {}; }
}
function noteSimilar(at: { id: number; w: number }, went: { id: number; w: number }) {
  const a = isAyahEnd(at) ? at.id + 1 : at.id, b = went.id;
  if (!ayahAt(a) || !ayahAt(b) || Math.abs(a - b) <= 1) return;
  const all = loadSimilar(), k = `${a}-${b}`;
  all[k] = { a, b, n: (all[k]?.n ?? 0) + 1, t: Date.now() };
  try { localStorage.setItem(SIM_KEY, JSON.stringify(all)); } catch {}
}
function hold(kind: "forgot" | "moved", cur: { id: number; w: number }, at = lastPos!, origin = lastOrigin) {
  const next = isAyahEnd(at) ? { id: at.id + 1, w: 1 } : { id: at.id, w: at.w + 1 };
  const na = ayahAt(next.id), ca = ayahAt(cur.id);
  if (!na || !ca) return; // nothing left to go back to
  lastPos = at;
  const ap = pageOf(isAyahEnd(at) ? next.id : at.id);
  if (settings.follow && mushaf.page !== ap) mushaf.go(ap);
  mushaf.setCurrent(wkey(ayahAt(at.id).s, ayahAt(at.id).a, at.w));
  const k = wkey(na.s, na.a, next.w);
  stops.push(ord(next));
  const marked = !mushaf.marks.has(k);
  if (marked) { extra.set(k, mistakeOf(k, kind === "forgot" ? "skipped_passage" : "moved")); mushaf.setMark(k, kind === "forgot" ? "skipped_passage" : "moved"); }
  liveCount();
  // (a quiz does not name the place)
  const where = hidePlace() ? "حيث وقفت" : `${surahName(na.s)} آية ${arNum(na.a)}`;
  held = { at, msg: `توقّف · أكمل من ${where}`, origin, kind, key: marked ? k : "" };
  $("live-chip").classList.add("held");
  $("live-txt").textContent = hidePlace() ? "توقّف · ارجع إلى حيث وقفت وأكمل" : held.msg;
  if (settings.vibrate) navigator.vibrate?.([90, 60, 90]);
  toast(kind === "forgot"
    ? `<b>نسيت</b> · أكمل من ${where}<br><small>أو تابع من حيث أنت:</small> <button class="linkbtn" data-gohere>تابع من هنا</button>`
    : `<b>${hidePlace() ? "انتقلت إلى موضع آخر" : `انتقلت إلى ${surahName(ca.s)} آية ${arNum(ca.a)}`}</b><br>أكمل من ${where}<br><small>أو تابع من حيث أنت:</small> <button class="linkbtn" data-gohere>تابع من هنا</button>`, "act", 5000);
  // (the message covers the bar's own button while it shows: it carries one too)
  document.querySelectorAll<HTMLElement>("#toast [data-gohere]").forEach((b) => (b.onclick = () => { b.closest(".t")?.remove(); goHere(); }));
}
/** «تابع من هنا»: the reciter meant to be where they are. The follow starts afresh from the next place heard,
 *  without stopping the microphone. A forgotten passage stays a mistake; a move made on purpose is not one. */
function goHere() {
  if (!held || !live) return;
  if (held.kind === "moved" && held.key) { extra.delete(held.key); mushaf.setMark(held.key, null); liveCount(); }
  held = null; heldBy = ""; $("live-chip").classList.remove("held");
  lastPos = null; lastOrigin = ""; cand = null; run = 0; jumps = [];
  $("live-txt").textContent = "يبحث عن موضعك…";
  toast("تابِع من حيث أنت", "", 1600);
}
$("go-here").onclick = goHere;

const ST: Record<string, string> = { acquiring: "يبحث عن موضعك…", ambiguous: "يتحقق من الموضع…", lost: "فقد موضعك، تابع التلاوة…" };
function onPosition(e: PositionEvent) {
  $("live-chip").classList.toggle("locked", e.state === "locked");
  // the engine took back words it had shown (the reciter started at another ayah than the declared one)
  if (e.withdrawn?.length) {
    const gone = e.withdrawn.map((x) => wkey(x.surah, x.ayah, x.word));
    mushaf.unsay(gone); blindDirty();
    // the take's start moved, by the engine's own judgement and not by the reciter jumping: the place starts afresh
    // from where the engine now says the reciter is
    if (!held) { lastPos = null; lastOrigin = ""; cand = null; run = 0; }
  }
  const w = e.observed[0]?.word;
  if (!w || e.state === "lost" || e.state === "acquiring") { $("live-txt").textContent = ST[e.state] ?? ""; return; }
  const id = ayahId(w.surah, w.ayah);
  if (e.state !== "locked") {
    const near = lastPos ? Math.abs(id - lastPos.id) <= 1 : pageOf(id) === mushaf.page;
    if (!near) { $("live-txt").textContent = ST[e.state] ?? ""; return; }
  }
  // the engine's first lock is somewhere else altogether than the guess shown before it: the guess was wrong, and
  // its words were not read
  if (e.state === "locked") {
    if (unsure?.length && lastPos && pageOf(id) !== pageOf(lastPos.id) && Math.abs(ord({ id, w: w.word }) - ord(lastPos)) > 30) {
      mushaf.unsay(unsure); blindDirty();
      lastPos = null; lastOrigin = ""; cand = null; run = 0;
    }
    unsure = null;
  }
  // ---- stay where the reciter should be: a forgotten ayah or a move elsewhere stops the follow ----
  const here = { id, w: w.word };
  // the engine tells where its evidence for this place begins. When it has begun anew (`since`: where it began
  // before) at the anchor, or a few words after it, the reciter read on from there and the engine only caught up
  // late: the words from there on were read, not skipped. (Evidence that has not begun anew proves nothing: the
  // engine keeps following through a few skipped words.)
  const sp = e.state === "locked" ? e.observed[0]?.span?.start : undefined;
  const origin = sp ? { id: ayahId(sp.surah, sp.ayah), w: sp.word } : null;
  const okey = origin ? `${origin.id}:${origin.w}` : "";
  const readOn = (a: Pos, limit: number, since: string) => !!origin && okey !== since && ord(here) > ord(a) && ord(here) - ord(a) <= limit
    && (ord(origin) <= ord(a) + 1 || unread(a, origin, true) <= SKIP_OK);
  const fresh = !!okey && okey !== (held ? held.origin : lastOrigin);
  let caughtUp = false, released = false;
  let arrived: Pos | null = null; // followed to another place: the word that first showed it
  const follow = !plainKeep && (plainTake || settings.jump === "follow");
  if (held && follow) { held = null; heldBy = ""; $("live-chip").classList.remove("held"); } // the setting was changed mid-take
  if (held) {
    // back at the stop: a word near it, or evidence that began there after the stop (not the far place they were stopped in)
    const near = nearAnchor(held.at, here, fresh);
    caughtUp = !near && readOn(held.at, 40, held.origin);
    if (!caughtUp && !near) { $("live-txt").textContent = hidePlace() ? "توقّف · ارجع إلى حيث وقفت وأكمل" : held.msg; return; }
    held = null; heldBy = ""; released = true;
    $("live-chip").classList.remove("held");
    document.querySelectorAll("#toast .t.act").forEach((t) => t.remove()); // the stop's message has had its answer
    toast("أحسنت، أكمل", "", 1400);
  } else if (lastPos && run >= SETTLED && e.state === "locked" && !(repeatPage && Date.now() < quietUntil)) {
    // once settled, the reciter stays in this place until the microphone is stopped: never follow a move
    const kind = jumpKind(lastPos, here, fresh);
    if (kind && readOn(lastPos, 12, lastOrigin)) caughtUp = true;
    else if (kind) {
      // a far place heard once can be the engine's own mistake: a second word there confirms the move
      if (!(cand && ord(here) !== ord(cand) && nearAnchor(cand, here))) { cand = here; return; }
      const first = cand;
      cand = null;
      // only the first word or two of an ayah were "heard" and then another place: they were the engine's early guess, not read
      const early = !plainKeep && earlyOnly(lastPos) && here.id !== lastPos.id && ayahAt(lastPos.id - 1);
      if (early) mushaf.unsay([...wordsBetween({ id: lastPos.id, w: 1 }, lastPos)]);
      if (plainKeep) {
        // forward a little: what lies between was read, faster than the engine heard it; back a little: read again
        const d = ord(here) - ord(lastPos);
        if (d > 0 && d <= PLAIN_NEAR) caughtUp = true;
        else if (d < 0 && -d <= PLAIN_NEAR) arrived = first;
        else return; // far away: not followed, quietly
      } else if (!follow) { if (kind === "moved" && !plainTake) noteSimilar(lastPos, here); hold(kind, here, early ? back(lastPos, lastPos.w) : lastPos, okey); return; }
      else {
      if (kind === "moved" && !plainTake) noteSimilar(lastPos, here);
      // the reciter chose to be followed wherever they read: say where it went, and carry on from there
      if (kind === "moved" && !plainTake) toast(`انتقلت إلى ${surahName(w.surah)} · آية ${arNum(w.ayah)}`, "", 1800);
      arrived = first;
      }
    }
    cand = null;
  }
  $("live-txt").textContent = hidePlace() ? "يتابع تلاوتك…" : `${surahName(w.surah)} · آية ${arNum(w.ayah)}`;
  const p = pageOf(id);
  if (repeatPage && p !== repeatPage && Date.now() < quietUntil) return;
  // after we turn the page at its last word, the engine may still report that word: don't flip back for it
  const justLeft = p === advancedFrom && mushaf.page === advancedFrom + 1;
  if (settings.follow && p !== mushaf.page && !justLeft) mushaf.go(p);
  const cur = { id, w: w.word };
  let fill: string[] = [wkey(w.surah, w.ayah, w.word)];
  if (!lastPos) {
    // the first place heard: what the engine's evidence covers, or at least this ayah up to here
    const from = origin && ord(origin) <= ord(cur) && ord(cur) - ord(origin) <= 60 && ord(origin) < ord({ id, w: 1 }) ? origin : { id, w: 1 };
    fill = [...wordsBetween(from, cur)];
  } else if (arrived) {
    // the word that first showed the new place was read too; what lies between the old place and it was not
    if (ord(arrived) > ord(lastPos)) jumps.push({ from: lastPos, to: arrived });
    if (ord(arrived) <= ord(cur)) fill = [...wordsBetween(arrived, cur)];
  } else if (id > lastPos.id || (id === lastPos.id && w.word >= lastPos.w)) {
    // a place the engine has just found anew: its evidence begins at `origin`, and the words from there were read
    const anew = fresh && origin && ord(origin) > ord(lastPos) && ord(origin) <= ord(cur) ? origin : null;
    // (in the wird under قراءة فقط, from the old place: the engine lost fast reading, it was not skipped)
    const gap = [...wordsBetween(plainKeep && ord(cur) - ord(lastPos) <= PLAIN_NEAR ? lastPos : anew ?? lastPos, cur)];
    // (one word the engine did not report on the way is taken as read; more than that is not)
    if (anew || caughtUp || gap.length <= 3 || (plainKeep && gap.length <= PLAIN_NEAR)) fill = gap;
    // words left out between the old place and where the reading goes on: remembered, to show them if the engine says they were skipped
    const to = anew ?? cur;
    if (ord(to) - ord(lastPos) > (anew ? 1 : caughtUp ? 99 : 2)) jumps.push({ from: lastPos, to });
  }
  mushaf.markSaid(fill);
  if (unsure) unsure.push(...fill);
  // words of a skipped stretch that are read after all (the reciter went back for them) are no longer skipped
  for (const ks of skipSpans.values()) for (const k of fill) if (k !== ks[0] && mushaf.marks.get(k) === "skipped_passage" && ks.includes(k)) mushaf.setMark(k, null);
  blindDirty();
  mushaf.setCurrent(wkey(w.surah, w.ayah, w.word));
  if (!lastPos || lastPos.id !== cur.id || lastPos.w !== cur.w) lastMoveAt = Date.now();
  // words read in a row from where the reciter started; a wrong first lock is not the place to hold them to
  run = lastPos && (caughtUp || released || nearAnchor(lastPos, cur)) ? run + Math.max(0, ord(cur) - ord(lastPos)) : 0;
  lastPos = cur;
  if (okey) lastOrigin = okey;
  // reached the last word of the page
  // (just after a repetition restarts, the engine can still echo the old last word: that is not a new pass)
  const echo = repeatPage === p && Date.now() < quietUntil;
  // The memorization wird runs only in a take started from it («ابدأ» in ورد الحفظ): ordinary reciting on the same
  // page is not turned into its halves, parts or repetitions.
  const seg = liveKind === "hifz" ? wirdSegment(p) : null;
  const covered = (keys: string[]) => keys.filter((k) => mushaf.said.has(k)).length / Math.max(1, keys.length);
  const restartWith = (keys: string[]) => setTimeout(() => { if (!live) return; mushaf.unsay(keys); keys.forEach((k) => { mushaf.setMark(k, null); baseMarks.delete(k); }); lastPos = null; lastOrigin = ""; unsure = []; held = null; heldBy = ""; stops = []; cand = null; run = 0; advancedFrom = 0; segPassed = ""; $("live-chip").classList.remove("held"); mushaf.setCurrent(null); quietUntil = Date.now() + 6000; blindDirty(); }, 900);
  // the review quiz: the question's last word reached
  if (exam && !goingOn) {
    const pt = exam.parts[exam.i], e0 = exam, i0 = exam.i;
    clearTimeout(examEndT);
    if (pt && covered(pt.keys) >= 0.6) {
      if (ord(cur) >= ord(pt.end)) examStep();
      // (the engine can be waiting for a word after the last one to confirm it: at the word before the end, a few
      // seconds with nothing more heard end the part)
      else if (ord(pt.end) - ord(cur) <= 1) examEndT = window.setTimeout(() => { if (live && exam === e0 && e0.i === i0 && !goingOn) examStep(); }, 3500);
    }
    return;
  }
  // a new page learnt part by part (ربط / تلقين): only the parts count until they are all done
  const dr = liveKind === "hifz" ? drillOf(p) : null;
  if (dr) {
    const step = dr.steps[dr.at.s];
    const endK = step.keys[step.keys.length - 1].split(":").map(Number);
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
      const next = dr.steps[nx];
      // the next part goes straight on from here, or goes back to join the parts read so far
      const keyOrd = (k: string) => { const [a, b, c] = k.split(":").map(Number); return ord({ id: ayahId(a, b), w: c }); };
      const goesOn = keyOrd(next.keys[0]) > keyOrd(step.keys[step.keys.length - 1]);
      if (!goesOn) restartWith(next.keys);
      else quietUntil = Date.now() + 1500;
      syncSeg();
      drillCue(dr.steps, nx, !goesOn);
    }
    return;
  }
  // today's first half ends mid-page: count it there
  if (seg && !seg.pageEnd && !echo && id === seg.end.id && w.word === seg.end.w && segPassed !== `${p}`) {
    segPassed = `${p}`;
    const pass = covered(seg.keys) >= 0.6 ? onPagePass(p, seg.half) : null;
    if (pass?.again) { repeatPage = p; restartWith(seg.keys); }
    else if (!pass && repeatPage === p) { toast("لم أسمع النصف كاملاً، أعده ليُحسب", "", 2600); restartWith(seg.keys); }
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
    if (pass?.again) {
      // more repetitions to go: stay on this page and hide it again for the next pass
      repeatPage = p;
      restart();
    } else if (!pass && counts && repeatPage === p) {
      // in the middle of repeating this page but most of it was not heard: don't count it, don't leave it
      toast("لم أسمع الصفحة كاملة، أعدها لتُحسب", "", 2600);
      restart();
    } else if (pass) {
      repeatPage = 0;
      // (a take of the wird that is leaving this page for another, or ending here, does not turn to the next one)
      if (leaving !== p && settings.follow && p < TOTAL_PAGES) setTimeout(() => { if (live && mushaf.page === p) mushaf.go(p + 1); }, 900);
    } else if (settings.follow && p < TOTAL_PAGES) {
      // turn to the next page so its first ayah is in front of you before you need it
      setTimeout(() => { if (live && mushaf.page === p) mushaf.go(p + 1); }, 900);
    }
  }
}

/** Today's half page of الجديد on page p, if any: its words and where it ends. */
type Seg = { keys: string[]; end: { id: number; w: number }; pageEnd: boolean; half: 1 | 2 };
function wirdSegment(p: number): Seg | null {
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
let cueSay: string | null = null; // (تلقين: «استمع» while the reciter's voice plays)
function syncSeg() {
  if (!mushaf) return;
  mushaf.setSegEnd(null);
  const cue = $("cue");
  const on = !!live && !plainTake && liveKind === "hifz";
  const dr = on ? drillOf(mushaf.page) : null;
  const s = on && !dr ? wirdSegment(mushaf.page) : null;
  cue.classList.toggle("big", (!!exam || meQuiz) && !!live);
  if (meQuiz && live && meCue) { mushaf.setPart(null); cue.innerHTML = meCue; cue.hidden = false; return; }
  if (exam && live) {
    const pt = exam.parts[exam.i];
    mushaf.setPart(null);
    const n = new Set([...exam.errs, ...takeKeys((k) => pt.keys.includes(k))]).size;
    cue.innerHTML = `<b>${exam.parts.length > 1 ? `${exam.title} · السؤال ${arNum(exam.i + 1)} من ${arNum(exam.parts.length)}` : exam.title}</b><span>${exam.quiz && pt.ctx ? `بعد قوله: «<span class="qtxt">${esc(pt.ctx)}</span>»<br>` : ""}ابدأ من «<span class="qtxt">${esc(pt.say)}</span>» ${pt.to}</span><small>غيباً · الأخطاء ${arNum(n)} · الحد ${arNum(exam.max)}</small>`;
    cue.hidden = false; return;
  }
  if (on && cueSay && !dr && !wirdSegment(mushaf.page)) {
    mushaf.setPart(null);
    cue.innerHTML = `<b>${cueSay.replace("الجزء الملوّن", "الصفحة")}</b>`;
    cue.hidden = false; return;
  }
  if (dr) {
    const st = dr.steps[dr.at.s];
    mushaf.setPart(st.keys);
    cue.innerHTML = `<b>${cueSay ?? "اقرأ الجزء الملوّن"}</b><small>${st.label}${st.times > 1 ? ` · ${arNum(Math.min(dr.at.n + 1, st.times))} من ${arNum(st.times)}` : ""}</small>`;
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
function readCue(p: number): string | null {
  const from = mushaf.pageWordKeys(p).slice(0, 2).map((k) => { const [s2, a2, w2] = k.split(":").map(Number); return ayahAt(ayahId(s2, a2)).w[w2 - 1]; }).join(" ")
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, "").replace(/\u0671/g, "ا"); // (plain letters: the small line's font has no Quranic marks)
  const line = (name: string, n: number, t: number) => `<b>${name} · صفحة ${arNum(p)}</b><small>من «${esc(from)}» · ${arNum(Math.min(n, t))} من ${arNum(t)}</small>`;
  if (liveKind === "hifz") {
    const pl = loadPlan(), role = pl.enabled && pl.day ? roleOf(pl, p) : null;
    if (role === "new") return line("الجديد", pl.day!.reps[p] ?? 0, target(pl));
    if (role) return line(role === "near" ? "الجوار" : "المراجعة", revCount(pl, p), revTarget(pl, role));
  } else if (liveKind === "thabit") {
    const t = loadThabit();
    if (t.enabled && t.day?.pages.includes(p)) return line("التثبيت", t.day.reps[p] ?? 0, t.reps);
  }
  return null;
}
let segPassed = ""; // the half-page end already counted (until the next repetition starts)

// ---------- learning a new page by its parts (ربط) or by listening first (تلقين) ----------
type DrillStep = { keys: string[]; times: number; listen: boolean; label: string };
let drillPassed = "";
/** the parts of today's new page p (or of its half), when the plan learns it part by part and it is not done */
function drillOf(p: number): { steps: DrillStep[]; at: { s: number; n: number } } | null {
  const plan = ensureDay(loadPlan());
  const d = plan.day, how = plan.method ?? "page";
  if (how !== "link" || !plan.enabled || !d || !d.newPages.includes(p) || (d.reps[p] ?? 0) > 0) return null;
  const steps = drillSteps(p, plan);
  const at = d.drill?.[p] ?? { s: 0, n: 0 };
  return steps.length && at.s < steps.length ? { steps, at } : null;
}
function drillSteps(p: number, plan: { talqin?: boolean; partReps?: number; joinReps?: number }): DrillStep[] {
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
  if (cur.length) { if (cur.length < 8 && parts.length) parts[parts.length - 1].push(...cur); else parts.push(cur); }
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
function drillSave(p: number, s: number, n: number) {
  const pl = ensureDay(loadPlan());
  if (!pl.day) return;
  pl.day.drill = { ...(pl.day.drill ?? {}), [p]: { s, n } };
  savePlan(pl);
  syncSeg();
}
/** what to read now: where the part starts and ends; and for تلقين, the part read aloud first */
async function drillCue(steps: DrillStep[], i: number, back: boolean, heard = false) {
  const st = heard ? { ...steps[i], listen: false } : steps[i];
  const [fs, fa, fw] = st.keys[0].split(":").map(Number);
  const first = ayahAt(ayahId(fs, fa)).w.slice(fw - 1, fw + 2).join(" ");
  if (!st.listen) { if (back) toast(`ابدأ من «${esc(first)}»`, "", 2400); return; }
  // تلقين: the engine hears nothing while the reciter's voice plays, then the reciter repeats it
  const [ls, la] = st.keys[st.keys.length - 1].split(":").map(Number);
  const l = live;
  if (!l) return;
  cueSay = "استمع للجزء الملوّن"; syncSeg();
  l.muted = true;
  await new Promise<void>((res) => setTimeout(res, back ? 1100 : 300));
  await listenOnce(ayahId(fs, fa), ayahId(ls, la));
  cueSay = null;
  if (live !== l) { syncSeg(); return; }
  l.muted = false;
  quietUntil = Date.now() + 1200;
  cueSay = "كرّر الجزء الملوّن"; syncSeg(); cueSay = null;
}
/** the reciter reads ayahs from..to once; resolves when it ends (or is stopped) */
function listenOnce(from: number, to: number): Promise<void> {
  return new Promise((resolve) => {
    let res = resolve;
    const prev = player.onState;
    let begun = false;
    player.onState = (playing, err) => {
      prev(playing, err);
      if (playing) begun = true;
      else if (begun || err) { player.onState = prev; res(); }
    };
    document.body.classList.add("talqin");
    const done = res; res = (() => { document.body.classList.remove("talqin"); done(); }) as typeof res;
    player.play(from, to, 1);
    setTimeout(() => { if (!begun) { player.onState = prev; res(); } }, 15000); // (no audio: no internet and not downloaded)
  });
}

/** the page a take of the wird is leaving (its end reached, and the next one is not the page after it) */
let leaving = 0;
/** A page of the memorization wird read for its last time: the next page of the same part of the wird comes by itself
 *  (the page after it simply follows; another one is opened), and at the part's end the take ends, with what is left. */
function wirdNext(p: number, role: "new" | "near" | "far") {
  if (liveKind !== "hifz" || !live) return;
  const plan = ensureDay(loadPlan()), d = plan.day;
  if (!d) return;
  const t = target(plan), asc = (a: number[]) => [...a].sort((x, y) => x - y);
  const left = role === "new" ? d.newPages.filter((x) => (d.reps[x] ?? 0) < t) : role === "near" ? asc(nearPages(plan).filter((x) => !d.nearDone.includes(x))) : asc(d.farPages.filter((x) => !d.farDone.includes(x)));
  const next = left.find((x) => x > p) ?? left[0];
  if (next === p + 1) return; // it follows by itself: the page turns and the reading goes on
  leaving = p;
  const l = live;
  setTimeout(() => {
    if (live !== l) return;
    if (next !== undefined) {
      goingOn = true; stopLive();
      const go = () => (stopping ? setTimeout(go, 300) : readWird(ensureDay(loadPlan()), next));
      setTimeout(go, 800);
      return;
    }
    const pl = ensureDay(loadPlan()), name = role === "new" ? "الجديد" : role === "near" ? "الجوار" : "المراجعة";
    const owes = !pl.day ? "" : role === "new" ? (pl.day.newPages.some((x) => needTest(pl, x)) ? "تسميعه" : "")
      : tasmeeOf(pl, role).left.length ? "تسميعه" : hasQuiz(pl, role) && !quizOk(pl, role) ? "اختباره" : "";
    stopLive().then(() => {
      toast(owes ? `أتممت قراءة ${name} ✓<br>بقي <b>${owes} غيباً</b>، من ورد الحفظ` : `أتممت ${name} اليوم ✓`, "", 4200);
      if ($("sheet").hidden) hifzSheet();
    });
  }, 1600);
}
/** A full pass over a page of today's ورد: count it and tell the reciter. */
function onPagePass(p: number, half?: 1 | 2): { again: boolean } | null {
  if (exam) return null; // a recital from memory is judged by itself, and is not a reading of the wird
  if (plainTake && !plainKeep) return null; // free reading is not a repetition of what is being memorized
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
  if (r.role || th) passes++;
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
  if (!r.done) { toast(`${name}: صفحة ${arNum(p)} · القراءة ${arNum(r.reps!)} من ${arNum(rt)}`, "", 2200); return { again: true }; }
  if (r.released) toast(`أتممت المراجعة ✓<br>الجديد اليوم: صفحة ${plan.day!.newPages.map(arNum).join(" و")}`, "", 4000);
  else toast(`${name}: صفحة ${arNum(p)} ✓${rt > 1 ? ` (${timesN(rt)})` : ""}`, "", 2200);
  wirdNext(p, r.role);
  return { again: false };
}

function onChecker(e: CheckerEvent) {
  if (!settings.showMistakes || plainTake) return;
  const l = e.location;
  // starting a page over (repetitions) looks to the engine like a jump: its reaction there is not the reciter's mistake
  if (e.state === "suspected" || e.state === "confirmed") {
    if (ignored.has(e.id) || Date.now() < quietUntil || (repeatPage && pageOf(ayahId(l.surah, l.ayah)) !== repeatPage)) { ignored.add(e.id); return; }
    // a word the reciter has not reached, or a place the follow refused to move to: what the engine thinks of it is not their mistake
    const at = { id: ayahId(l.surah, l.ayah), w: l.word };
    if (lastPos && (held || run >= SETTLED) && (ord(at) > ord(lastPos) + 6 || halfOf(at) < halfOf(back(lastPos, 2)) - 1)) { ignored.add(e.id); return; }
  }
  const k = wkey(l.surah, l.ayah, l.word);
  // an omission the reciter has read past: shown quietly as a word still owed, until it is confirmed or taken back
  if (e.state === "suspected") {
    if (e.due && !mushaf.marks.has(k)) { owed.set(e.id, k); mushaf.setOwed(k, true); }
    return;
  }
  const ow = owed.get(e.id);
  if (ow) { owed.delete(e.id); mushaf.setOwed(ow, false); }
  if (e.state === "confirmed") {
    confirmed.set(e.id, e);
    mushaf.setMark(k, e.errorClass);
    const word = ayahAt(ayahId(l.surah, l.ayah))?.w[l.word - 1] ?? "";
    const from0 = { id: ayahId(l.surah, l.ayah), w: l.word };
    const skip = e.errorClass === "skipped_passage";
    // the engine can take a while to be sure of a skip. If the reciter was already stopped for it (and may have gone
    // back for it since), it has been announced and dealt with
    const known = skip && stops.some((o) => Math.abs(o - ord(from0)) <= 3);
    // the stretch that was left out, where the follow saw the reading go over it
    let ks: string[] = [];
    if (skip && !known) {
      const j = jumps.find((j) => ord(j.from) <= ord(from0) + 3 && ord(j.to) > ord(from0));
      if (j) ks = [...wordsBetween(from0, back(j.to, 1))];
    }
    const at = back(from0, 1);
    if (skip && !known && ks.length > SKIP_OK && settings.jump !== "follow" && !plainTake && live && !held && lastPos && run >= SETTLED && ord(lastPos) > ord(from0) && ord(at) < ord(from0)) {
      // more than a few words were left out and the follow had gone along: stop until the reciter goes back for them
      heldBy = e.id; hold("forgot", lastPos, at);
    } else if (!known) {
      toast(`${CLASS_AR[e.errorClass] ?? "خطأ"}: <b>${esc(word)}</b>`, "", 2400);
      if (settings.vibrate) navigator.vibrate?.(70);
    }
    if (ks.length) {
      // (a word or two at its start may show as read: the engine's guess before it found where the reciter went)
      mushaf.unsay(ks);
      ks.slice(1).forEach((x) => mushaf.setMark(x, "skipped_passage"));
      skipSpans.set(e.id, ks);
    }
  } else if (e.state === "resolved" || e.state === "uncertain") {
    if (heldBy === e.id && held) { held = null; heldBy = ""; $("live-chip").classList.remove("held"); }
    if (confirmed.delete(e.id)) {
      mushaf.setMark(k, extra.get(k)?.cls ?? null);
      skipSpans.get(e.id)?.forEach((x) => mushaf.setMark(x, null));
    }
  }
  liveCount();
}

// ---------- shared bits ----------
function rangeText(ids: number[]) {
  if (!ids.length) return "";
  const sorted = [...new Set(ids)].sort((a, b) => a - b);
  const runs: string[] = [];
  let i = 0;
  while (i < sorted.length) {
    let j = i;
    while (j + 1 < sorted.length && sorted[j + 1] === sorted[j] + 1 && ayahAt(sorted[j + 1]).s === ayahAt(sorted[i]).s) j++;
    const a = ayahAt(sorted[i]), b = ayahAt(sorted[j]);
    runs.push(a.a === b.a ? `${surahName(a.s)} ${arNum(a.a)}` : `${surahName(a.s)} ${arNum(a.a)}–${arNum(b.a)}`);
    i = j + 1;
  }
  return runs.slice(0, 4).join("، ") + (runs.length > 4 ? "…" : "");
}
const fmtDur = (ms: number) => {
  const t = Math.round(ms / 1000), m = Math.floor(t / 60), s = t % 60;
  return m ? `${arNum(m)} د${s ? " " + arNum(s) + " ث" : ""}` : `${arNum(s)} ث`;
};
const fmtMB = (b: number) => b > 1e9 ? `${arNum(Math.round(b / 1e8) / 10)} جيجا` : `${arNum(Math.max(1, Math.round(b / 1e6)))} ميجا`;
const plural = (n: number, one: string, two: string, few: string, many: string) => n === 1 ? one : n === 2 ? two : n <= 10 ? `${arNum(n)} ${few}` : `${arNum(n)} ${many}`;
const timesN = (n: number) => plural(n, "مرة", "مرتين", "مرات", "مرة");

function wireGo(root: HTMLElement) {
  root.querySelectorAll<HTMLElement>("[data-go]").forEach((b) => (b.onclick = () => {
    const id = Number(b.dataset.go);
    closeSheet();
    mushaf.go(pageOf(id));
    setTimeout(() => mushaf.flash(id), 350);
  }));
  root.querySelectorAll<HTMLElement>("[data-page]").forEach((b) => (b.onclick = () => { closeSheet(); mushaf.go(Number(b.dataset.page)); }));
}

function summarySheet(recited: number[], ms: Mistake[], dur: number) {
  if (!recited.length) {
    openSheet("لم أتعرّف على التلاوة", `<p class="note">اقرأ بصوت أوضح وقرّب الجوال قليلاً، ثم اضغط زر المايكروفون مرة أخرى. يتعرّف التطبيق على رواية حفص.</p><div class="btns"><button class="btn primary wide" id="again">حاول مرة أخرى</button></div>`);
    $("again").onclick = () => { closeSheet(); startLive(); };
    return;
  }
  const plan = loadPlan();
  const prog = plan.enabled ? dayProgress(ensureDay(plan)) : null;
  const draw = () => {
    const list = pending?.mistakes ?? ms;
    // the words mistaken today, this take's with them (it is saved when this sheet closes)
    const todayN = new Set([...todayMistakes().map((m) => wkey(m.s, m.a, m.w)), ...(pending && !pending.saved ? list.map((m) => wkey(m.s, m.a, m.w)) : [])]).size;
    const head = !settings.showMistakes
      ? `<div class="result-head"><div class="big">${arNum(recited.length)}</div><div>آية تلوتها</div></div>`
      : `<div class="result-head ${list.length ? "bad" : ""}"><div class="big">${list.length ? arNum(list.length) : "✓"}</div>
        <div>${list.length ? (list.length === 1 ? "خطأ واحد" : list.length === 2 ? "خطآن" : list.length <= 10 ? "أخطاء" : "خطأً") : "تلاوة بلا أخطاء، بارك الله فيك"}</div></div>`;
    const body = openSheet("نتيجة التلاوة", `
      ${head}${prog && prog.total ? `<p class="meta-line" style="margin-bottom:6px">ورد اليوم: ${arNum(Math.round((prog.done / prog.total) * 100))}٪</p>` : ""}
      ${hintsUsed ? `<p class="meta-line" style="color:var(--gilt)">فُتح عليك ${hintsUsed === 1 ? "مرة واحدة" : hintsUsed === 2 ? "مرتين" : hintsUsed <= 10 ? `${arNum(hintsUsed)} مرات` : `${arNum(hintsUsed)} مرة`}</p>` : ""}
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
    body.querySelectorAll<HTMLElement>("[data-dismiss]").forEach((b) => (b.onclick = () => { const back = snapshot(); dismissMistake(b.dataset.dismiss!); sheetClose = null; draw(); undoToast("حُذف الخطأ", () => { back(); if (!$("sheet").hidden) draw(); }); }));
    $("again").onclick = () => { closeSheet(); startLive(); };
    $("keep").onclick = () => { closeSheet(); };
  };
  draw();
}

/** Tapping a word the reciter was marked wrong on. */
function mistakeSheet(k: string, then?: () => void) {
  const [s0, a, w] = k.split(":").map(Number);
  const word = ayahAt(ayahId(s0, a))?.w[w - 1] ?? "";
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
function recordOwnMistake(k: string) {
  const back = snapshot();
  const m = mistakeOf(k, "manual");
  if (pending && !pending.saved) pending.mistakes.push(m);
  else {
    const r = addManualMistake(m, pending?.sid ?? null);
    if (pending) { pending.mistakes.push(m); pending.sid ??= r.sid; pending.before = { ...(pending.before ?? {}), [k]: r.old }; }
  }
  mushaf.setMark(k, "manual");
  blindDirty();
  if (settings.heat) mushaf.setHeat(state.wscore ?? {});
  undoToast("سُجّل الخطأ", back);
}

function ayahSheet(id: number, word = 0) {
  if (live) return;
  const ay = ayahAt(id);
  const wk = word ? wkey(ay.s, ay.a, word) : "";
  const bms = state.bookmarks;
  const isBm = bms.includes(id);
  openSheet(`سورة ${surahName(ay.s)} · آية ${arNum(ay.a)}`, `
    <div class="ayah-view">${ay.w.map(esc).join(" ")} <span class="am"><span>${arNum(ay.a)}</span></span></div>
    <p class="meta-line">صفحة ${arNum(pageOf(id))} · الجزء ${arNum(juzOf(id))}</p>
    <div class="btns">
      <button class="btn primary" id="a-play">${ICON.play} استمع من هنا</button>
      <button class="btn" id="a-rep">${ICON.repeat} كرّر هذه الآية</button>
      <button class="btn" id="a-bm">${ICON.bm} ${isBm ? "إزالة العلامة" : "علامة مرجعية"}</button>
      <button class="btn" id="a-copy">${ICON.copy} نسخ الآية</button>
      ${wk && !mushaf.marks.has(wk) ? `<button class="btn wide" id="a-err" style="color:var(--carmine)">${ICON.x} سجّل «${esc(ay.w[word - 1] ?? "")}» خطأ</button>` : ""}
    </div>
    <h3>التفسير</h3>
    <div class="tabs" id="tf-tabs">${TAFSIRS.map((t) => `<button data-tf="${t.id}">${t.name}</button>`).join("")}</div>
    <div id="tf-body" class="tf-body"></div>
    <div class="btns"><button class="btn" id="a-dl-tf">${ICON.down} تحميل التفاسير</button><button class="btn" id="a-dl-au">${ICON.headph} تحميل التلاوة</button></div>`, { tall: true });
  const errB = document.getElementById("a-err");
  if (errB) errB.onclick = () => { recordOwnMistake(wk); closeSheet(); };
  $("a-dl-tf").onclick = () => downloadsView(() => ayahSheet(id));
  $("a-dl-au").onclick = () => reciterDownloads(settings.reciter, () => ayahSheet(id));
  const showTafsir = async (tid: string) => {
    settings.tafsir = tid; saveSettings();
    document.querySelectorAll<HTMLElement>("#tf-tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tf === tid));
    const box = $("tf-body");
    box.innerHTML = `<p class="note">جارٍ تحميل التفسير…</p>`;
    try {
      const r = await tafsirOf(tid, id, ay.s, ay.a);
      if (settings.tafsir !== tid || !document.getElementById("tf-body")) return;
      const paras = esc(r.text || "لا يوجد تفسير لهذه الآية في هذا الكتاب.").split(/\n+/).filter((x) => x.trim())
        .map((x) => `<p>${x.replace(/(﴿[^﴾]*﴾|\{[^}]*\})/g, '<span class="q">$1</span>')}</p>`).join("");
      box.innerHTML = (r.from ? `<p class="note">هذا التفسير يشمل الآيات من الآية ${arNum(r.from)}.</p>` : "") + paras;
    } catch {
      if (settings.tafsir === tid && document.getElementById("tf-body"))
        box.innerHTML = `<p class="note">يحتاج هذا التفسير إنترنت أول مرة، ثم يبقى في جوالك. أو حمّله كاملاً من «تحميل التفاسير» تحت.</p>`;
    }
  };
  document.querySelectorAll<HTMLElement>("#tf-tabs button").forEach((b) => (b.onclick = () => showTafsir(b.dataset.tf!)));
  showTafsir(TAFSIRS.some((t) => t.id === settings.tafsir) ? settings.tafsir : "muyassar");
  $("a-play").onclick = () => listenSheet(id);
  $("a-rep").onclick = () => {
    closeSheet();
    const n = Math.max(5, settings.repeat);
    player.play(id, id, n);
  };
  $("a-bm").onclick = () => {
    state.bookmarks = isBm ? bms.filter((b) => b !== id) : [...bms, id];
    closeSheet(); onPage(mushaf.page);
  };
  $("a-copy").onclick = async () => {
    const txt = `${ay.w.join(" ")} ﴿${arNum(ay.a)}﴾ [${surahName(ay.s)}]`;
    try { await navigator.clipboard.writeText(txt); }
    catch { const ta = document.createElement("textarea"); ta.value = txt; document.body.append(ta); ta.select(); document.execCommand("copy"); ta.remove(); }
    toast("نُسخت الآية");
    closeSheet();
  };
}

// ---------- ورد الحفظ ----------
const pageLabel = (p: number) => { const a = ayahAt(pageRange(p)[0]); return `${surahName(a.s)} ${arNum(a.a)}`; };
const pageFirstWords = (p: number) => esc(ayahAt(pageRange(p)[0]).w.slice(0, 4).join(" "));
/** first words after a half-page split */
const wordsAfter = (sp: { id: number; w: number }) => {
  const ay = ayahAt(sp.id);
  const rest = sp.w < ay.w.length ? ay.w.slice(sp.w) : ayahAt(sp.id + 1).w;
  return esc(rest.slice(0, 4).join(" "));
};
type Shell = { setReminders?(json: string, ask: boolean): void; takeOpen?(): string; takeDone?(): string; saveBackup?(name: string, json: string): void; openBackup?(): void; autoBackup?(json: string): string; fileBegin?(name: string): void; fileChunk?(b64: string): void; shareFile?(text: string, mime: string): void; share?(text: string): void };
const shell = () => (window as unknown as { Shell?: Shell }).Shell;

// ---------- التذكيرات: as many as wanted, each with its time, days and kind ----------
type RemKind = "all" | "hifz" | "khatm" | "thabit" | "quiz";
type Rem = { on: boolean; h: number; m: number; days: number[]; kind: RemKind };
const REM_KINDS: [RemKind, string][] = [["all", "كل الأوراد"], ["hifz", "ورد الحفظ"], ["khatm", "ورد الختمة"], ["thabit", "ورد التثبيت"], ["quiz", "اختبرني"]];
// the week as it is read here: from Saturday (getDay(): Sunday = 0)
const WEEK: [number, string][] = [[6, "سبت"], [0, "أحد"], [1, "اثنين"], [2, "ثلاثاء"], [3, "أربعاء"], [4, "خميس"], [5, "جمعة"]];
const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
function loadRems(): Rem[] {
  let v: unknown = null;
  try { v = JSON.parse(localStorage.getItem("tasmee.reminders") ?? "null"); } catch {}
  if (!Array.isArray(v)) {
    // the single daily reminder of earlier versions
    const r = loadPlan().reminder;
    return r.on ? [{ on: true, h: r.h, m: r.m, days: [...ALL_DAYS], kind: "all" }] : [];
  }
  return v.filter((x) => x && typeof x === "object").slice(0, 20).map((x: Partial<Rem>) => ({
    on: !!x.on, h: Math.min(23, Math.max(0, Math.round(Number(x.h)) || 0)), m: Math.min(59, Math.max(0, Math.round(Number(x.m)) || 0)),
    days: Array.isArray(x.days) ? [...new Set(x.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))] : [...ALL_DAYS],
    kind: REM_KINDS.some(([k]) => k === x.kind) ? x.kind! : "all",
  }));
}
const saveRems = (r: Rem[]) => localStorage.setItem("tasmee.reminders", JSON.stringify(r));

/**
 * The reminders fire while the app is closed, so the phone is told, each time something changes, what is left of
 * each wird today, what it will be on the days after (if the app is not opened before then), and whether today's
 * is already finished (then the reminders for it stay silent).
 */
function syncReminder(ask = false) {
  const sh = shell();
  if (!sh?.setReminders) return;
  if (drainWidgetDone()) syncSeg();
  const plan = ensureDay(loadPlan()), k = khatmToday(loadKhatm());
  // (d, t: how far today's wird is, for the home-screen widget's bar)
  const info: Record<string, { today: string; next: string; done: boolean; d?: number; t?: number }> = {};
  if (plan.enabled && plan.day) {
    const pr = dayProgress(plan);
    info.hifz = { today: summaryLine(plan), next: nextDaySummary(plan), done: pr.total > 0 && pr.done >= pr.total, d: pr.done, t: pr.total };
  }
  if (k.enabled) {
    const d = khatmDay(k);
    info.khatm = { today: `الختمة: ${pagesN(Math.max(0, d.goal - d.read))} من صفحة ${arNum(k.pos)}`, next: `الختمة: ${pagesN(Math.min(khatmGoal(k, k.pos), TOTAL_PAGES - k.pos + 1))} من صفحة ${arNum(k.pos)}`, done: d.met, d: Math.min(d.read, d.goal), t: d.goal };
  }
  const th = ensureThabit(loadThabit(), plan.memorized);
  if (th.enabled && th.day) {
    const pr = thabitProgress(th);
    const left = th.day.pages.filter((x) => (th.day!.reps[x] ?? 0) < th.reps);
    info.thabit = { today: `التثبيت: ${left.length ? `صفحة ${left.map(arNum).join(" و")}` : thabitOwes(th).length ? "بقي التسميع غيباً" : thabitQuizOwed(th) ? "بقي الاختبار" : "تمّ"}`, next: `التثبيت: ${pagesN(th.perDay)} ${timesN(th.reps)}`, done: pr.total > 0 && pr.done >= pr.total, d: pr.done, t: pr.total };
  }
  // the home-screen widget: each part of each wird as a row to start it from, today's and (for a new day before the
  // app is opened) tomorrow's
  const tomorrow = todayKey(Date.now() + 86400000);
  let rows: WRow[] = [], next: WRow[] = [];
  try { rows = widgetRows(plan, th, k); } catch {}
  if (sh.takeDone && appLeaving) widgetAfter(rows);
  try {
    const p2 = plan.enabled ? ensureDay(JSON.parse(JSON.stringify(plan)), tomorrow, false) : plan;
    const t2 = th.enabled ? ensureThabit(JSON.parse(JSON.stringify(th)), p2.memorized, tomorrow, false) : th;
    const k2 = JSON.parse(JSON.stringify(k)); if (k2.enabled) { k2.dayKey = tomorrow; k2.dayStart = k2.pos; }
    next = widgetRows(p2, t2, k2);
  } catch {}
  try { const wl = settings.widget, style = { dark: wl.theme === "app" ? document.documentElement.dataset.theme !== "light" : wl.theme === "dark", accent: wl.accent, alpha: wl.alpha, round: wl.round, btn: wl.btn, done: wl.done };
    sh.setReminders(JSON.stringify({ items: loadRems(), day: todayKey(), info, rows, next, style }), ask); } catch {}
}
/** «أتممت»: asked first, since one tap finishes the whole part */
/** is the reading of this part still owed today (apart from its تسميع and its quiz)? */
function readOwed(g: string): boolean {
  if (g === "khatm") { const k = khatmToday(loadKhatm()); return k.enabled && !khatmDay(k).met; }
  if (g === "thabit") { const t = ensureThabit(loadThabit(), loadPlan().memorized); return !!t.enabled && !!t.day && t.day.pages.some((p) => (t.day!.reps[p] ?? 0) < t.reps); }
  const pl = ensureDay(loadPlan()), d = pl.enabled ? pl.day : null;
  if (!d) return false;
  if (g === "new") { const t = target(pl); return d.newPages.some((p) => (d.reps[p] ?? 0) < t); }
  return (g === "near" ? nearPages(pl) : d.farPages).length > 0 && !readDone(pl, g as "near" | "far");
}
/** `readOnly` (the widget's «أتممت»): the reading alone, what is recited from memory and the quiz stay owed */
async function confirmDone(g: string, name: string, back?: () => void, readOnly = false) {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  if (readOnly && g !== "khatm") {
    if (!readOwed(g)) return toast(`قراءة ${name} منتهية، وبقي تسميعه أو اختباره`, "", 4000);
    if (!(await ask(`أتممت قراءة ${name}؟`, `تُحسب قراءة <strong>${name}</strong> منتهية اليوم بضغطة واحدة، بلا مايك. وإن كان له تسميع أو اختبار فيبقى عليك.`, "نعم، قرأته", { no: "لا" }))) return;
    return partDone(g, back, true);
  }
  if (!(await ask(`أتممت ${name}؟`, `يُحسب <strong>${name}</strong> منتهياً اليوم كله بضغطة واحدة، بلا قراءة بالمايك${g === "khatm" ? "، وتنتقل الختمة إلى ما بعد ورد اليوم" : " ولا تسميع ولا اختبار"}.`, "نعم، أتممته", { no: "لا" }))) return;
  partDone(g, back);
}
/** a part of today's wird counted as done in the records: its readings, and unless `readOnly` its تسميع and its quiz.
 *  The part's name, or null when there is no such part today. */
function countPart(g: string, readOnly: boolean): string | null {
  let name = "";
  if (g === "new" || g === "near" || g === "far") {
    const pl = ensureDay(loadPlan());
    if (!pl.enabled || !pl.day) return null;
    const d = pl.day;
    if (g === "new") {
      if (!d.newPages.length) return null;
      const t = target(pl);
      for (const p of d.newPages) d.reps[p] = Math.max(d.reps[p] ?? 0, t);
      savePlan(pl);
      if (!readOnly) for (const p of d.newPages) if (needTest(pl, p)) markTested(pl, p);
      setMustRead(pl, mustRead(pl).filter((x) => d.newPages.includes(x)), false);
      name = "الجديد";
    } else {
      for (let i = 0; i < 25 && !readDone(pl, g); i++) bumpReview(pl, g);
      savePlan(pl);
      if (!readOnly) { for (const p of tasmeeOf(pl, g).left) markTested(pl, p); if (hasQuiz(pl, g) && !quizOk(pl, g)) quizPassed(pl, g); }
      setMustRead(pl, mustRead(pl).filter((x) => (g === "near" ? nearPages(pl) : d.farPages).includes(x)), false);
      releaseHeld(pl); savePlan(pl);
      name = g === "near" ? "الجوار" : "المراجعة";
    }
  } else if (g === "thabit") {
    const t = ensureThabit(loadThabit(), loadPlan().memorized);
    if (!t.enabled || !t.day) return null;
    for (const p of t.day.pages) t.day.reps[p] = Math.max(t.day.reps[p] ?? 0, t.reps);
    saveThabit(t);
    if (!readOnly) { if (t.test) for (const p of t.day.pages) thabitTested(t, p); if (t.quiz) thabitQuizPassed(t); }
    name = "التثبيت";
  } else if (g === "khatm") {
    const k = khatmToday(loadKhatm());
    if (!k.enabled) return null;
    for (let i = 0; i < 700 && !khatmDay(k).met; i++) if (khatmPass(k, k.pos) === "khatm") break;
    name = "ورد الختمة";
  } else return null;
  return name;
}
/** «أتممت» by hand, with «تراجع» */
function partDone(g: string, back: () => void = hifzHub, readOnly = false) {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  const keys = ["tasmee.hifz", "tasmee.thabit", "tasmee.khatm"], before = keys.map((k) => localStorage.getItem(k));
  const name = countPart(g, readOnly);
  if (name == null) return g === "thabit" ? thabitSheet() : g === "khatm" ? khatmSheet() : g === "new" || g === "near" || g === "far" ? hifzSheet() : hifzHub();
  syncSeg(); syncReminder();
  back();
  undoToast(readOnly ? `حُسبت قراءة ${name} ✓` : `حُسب ${name} منتهياً اليوم ✓`, () => { keys.forEach((k, i) => (before[i] == null ? localStorage.removeItem(k) : localStorage.setItem(k, before[i]!))); syncSeg(); syncReminder(); if (!$("sheet").hidden) back(); }, 8000);
}
/** a row of the widget: what it is, where it stands, what a tap starts ("go:new"…) */
type WRow = { t: string; s: string; n: string; a: string; done: boolean; go: string; x: boolean; k: string; r?: Partial<WRow>; dd?: number };
function widgetRows(plan: ReturnType<typeof loadPlan>, th: Thabit, k: ReturnType<typeof loadKhatm>): WRow[] {
  const rows: WRow[] = [];
  const d = plan.enabled ? plan.day : null;
  if (d) {
    const t = target(plan);
    if (d.newPages.length) {
      const reps = d.newPages.reduce((n, p) => n + Math.min(t, d.reps[p] ?? 0), 0), all = d.newPages.length * t;
      const owes = d.newPages.some((p) => needTest(plan, p)), read = reps >= all;
      rows.push({ t: "الجديد", s: `${d.newPages.length > 1 ? "الصفحات" : "صفحة"} ${d.newPages.map(arNum).join(" و")}${d.half ? ` · ${halfName(d.half)}` : ""}`,
        n: read ? "" : `${arNum(reps)}/${arNum(all)}`, a: !read ? (reps ? "أكمل" : "اقرأ") : owes ? "سمّع" : "", done: read && !owes, go: "go:new", x: !read, k: "hifz" });
    } else if (d.heldPages?.length) rows.push({ t: "الجديد", s: "بعد إتمام المراجعة", n: "", a: "", done: false, go: "go:hifz", x: false, k: "hifz" });
    for (const r of ["near", "far"] as const) {
      const pgs = r === "near" ? nearPages(plan) : d.farPages;
      if (!pgs.length) continue;
      const read = readDone(plan, r), left = tasmeeOf(plan, r).left.length, quiz = hasQuiz(plan, r) && !quizOk(plan, r);
      const doneP = pgs.filter((x) => (r === "near" ? d.nearDone : d.farDone).includes(x)).length;
      rows.push({ t: r === "near" ? "الجوار" : "المراجعة", s: memRanges(pgs).replace(/^الصفحات? /, "ص "),
        n: read ? "" : `${arNum(doneP)}/${arNum(pgs.length)}`, a: !read ? (doneP ? "أكمل" : "اقرأ") : left ? "سمّع" : quiz ? "اختبار" : "", done: read && !left && !quiz, go: `go:${r}`, x: !read, k: "hifz" });
    }
  }
  if (th.enabled && th.day?.pages.length) {
    const pr = thabitProgress(th), owes = thabitOwes(th).length > 0, quiz = thabitQuizOwed(th);
    const read = th.day.pages.every((p) => (th.day!.reps[p] ?? 0) >= th.reps);
    rows.push({ t: "التثبيت", s: `${th.day.pages.length > 1 ? "الصفحات" : "صفحة"} ${th.day.pages.map(arNum).join(" و")}`, n: read ? "" : `${arNum(pr.pagesDone)}/${arNum(th.day.pages.length)}`,
      a: !read ? (pr.done ? "أكمل" : "اقرأ") : owes ? "سمّع" : quiz ? "اختبار" : "", done: read && !owes && !quiz, go: "go:thabit", x: !read, k: "thabit" });
  }
  if (k.enabled) {
    const kd = khatmDay(k);
    rows.push({ t: "الختمة", s: `من صفحة ${arNum(k.pos)} · ${surahName(surahOfPage(k.pos))}`, n: kd.met ? "" : `${arNum(Math.min(kd.read, kd.goal))}/${arNum(kd.goal)}`, a: kd.met ? "" : kd.read ? "أكمل" : "اقرأ", done: kd.met, go: "go:khatm", x: !kd.met, k: "khatm" });
  }
  return rows;
}
/** how far a wird is today, in the units of the widget's bar */
function kindDone(k: string): number {
  if (k === "khatm") { const kh = khatmToday(loadKhatm()), d = khatmDay(kh); return Math.min(d.read, d.goal); }
  if (k === "thabit") return thabitProgress(ensureThabit(loadThabit(), loadPlan().memorized)).done;
  return dayProgress(ensureDay(loadPlan())).done;
}
/**
 * What each row becomes once its reading is counted from the widget, worked out by counting it for real and putting
 * the records back: the widget shows it at once, on the home screen, and the app counts it when it next runs.
 */
function widgetAfter(rows: WRow[]) {
  const keys = ["tasmee.hifz", "tasmee.thabit", "tasmee.khatm"];
  for (const row of rows) {
    if (!row.x) continue;
    const before = keys.map((k) => localStorage.getItem(k)), d0 = kindDone(row.k);
    try {
      if (countPart(row.go.slice(3), true) == null) continue;
      const plan = ensureDay(loadPlan());
      const r2 = widgetRows(plan, ensureThabit(loadThabit(), plan.memorized), khatmToday(loadKhatm())).find((x) => x.go === row.go);
      if (r2) { row.r = { s: r2.s, n: r2.n, a: r2.a, done: r2.done }; row.dd = kindDone(row.k) - d0; }
    } catch {} finally { keys.forEach((k, i) => (before[i] == null ? localStorage.removeItem(k) : localStorage.setItem(k, before[i]!))); }
  }
}
/** the parts counted as read from the widget while the app was away: counted in the records now */
/** true while the app is being left: only then is the widget told what each row becomes after «أتممت» (costly to work out) */
let appLeaving = false;
function appLeft() { if (!booted || live || starting) return; appLeaving = true; try { syncReminder(); } finally { appLeaving = false; } }
(window as unknown as { onAppHide: () => void }).onAppHide = appLeft;
let draining = false;
function drainWidgetDone(): boolean {
  const sh = shell();
  if (draining || !sh?.takeDone || live || starting) return false;
  draining = true;
  let any = false;
  try {
    for (const it of (sh.takeDone() || "").split(",")) {
      const [g, day] = it.split("@");
      if (g && day === todayKey() && countPart(g, true) != null) any = true;
    }
  } catch {} finally { draining = false; }
  return any;
}
(window as unknown as { onWidgetDone: () => void }).onWidgetDone = () => {
  if (!booted || !drainWidgetDone()) return;
  syncSeg(); syncReminder();
  const t = $("sheet").hidden ? "" : $("sheet-title").textContent ?? "";
  if (t === "الأوراد") hifzHub(); else if (t === "ورد الحفظ") hifzSheet(); else if (t === "ورد التثبيت") thabitSheet(); else if (t === "ورد الختمة") khatmSheet();
};
const remSummary = () => {
  const on = loadRems().filter((r) => r.on);
  return on.length ? on.map((r) => `${String(r.h).padStart(2, "0").replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d])}:${String(r.m).padStart(2, "0").replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d])}`).join(" · ") : "لا تذكيرات";
};
function remindersSheet() {
  const rems = loadRems();
  openSheet("التذكيرات", `<div id="rem-list"></div>
    <div class="btns"><button class="btn" id="rem-add">+ أضف تذكيراً</button></div>
    <p class="note">تذكير الورد يخبرك بما بقي منه، ولا يصلك إن أتممته في يومه.</p>
    ${(shell() as { battery?(): void } | undefined)?.battery ? `<p class="note">إذا تأخر التذكير فاستثنِ «تلاوة» من توفير البطارية. <button class="linkbtn" id="rem-bat">افتح إعداد البطارية</button></p>` : ""}`, { back: hifzHub });
  document.getElementById("rem-bat")?.addEventListener("click", () => (shell() as { battery?(): void }).battery?.());
  const save = (ask = false) => { saveRems(rems); syncReminder(ask); };
  const draw = () => {
    $("rem-list").innerHTML = rems.length ? rems.map((r, i) => `<div class="rem-card${r.on ? "" : " off"}" data-i="${i}">
      <div class="rem-top"><button class="time" data-f="t" aria-label="وقت التذكير">${timeName(r.h, r.m)}</button>
        <select class="sel" data-f="kind" aria-label="نوع التذكير">${REM_KINDS.map(([k, n]) => `<option value="${k}" ${k === r.kind ? "selected" : ""}>${n}</option>`).join("")}</select>
        <button class="sw ${r.on ? "on" : ""}" data-f="on" role="switch" aria-checked="${r.on}" aria-label="تشغيل التذكير"></button></div>
      <div class="rem-days">${WEEK.map(([d, n]) => `<button data-d="${d}" class="${r.days.includes(d) ? "on" : ""}" aria-pressed="${r.days.includes(d)}">${n}</button>`).join("")}</div>
      <button class="linkbtn danger" data-f="del">حذف</button></div>`).join("") : `<p class="empty">لا تذكيرات بعد</p>`;
    $("rem-list").querySelectorAll<HTMLElement>(".rem-card").forEach((card) => {
      const r = rems[Number(card.dataset.i)];
      card.querySelector<HTMLElement>('[data-f="t"]')!.onclick = async () => { const t = await pickTime(r.h, r.m); if (t) { r.h = t.h; r.m = t.m; save(); draw(); } };
      card.querySelector<HTMLSelectElement>('[data-f="kind"]')!.onchange = (e) => { r.kind = (e.target as HTMLSelectElement).value as RemKind; save(); };
      card.querySelector<HTMLElement>('[data-f="on"]')!.onclick = () => { r.on = !r.on; save(r.on); draw(); };
      card.querySelector<HTMLElement>('[data-f="del"]')!.onclick = () => { rems.splice(Number(card.dataset.i), 1); save(); draw(); };
      card.querySelectorAll<HTMLElement>("[data-d]").forEach((b) => (b.onclick = () => {
        const d = Number(b.dataset.d);
        if (r.days.includes(d)) { if (r.days.length === 1) return toast("اختر يوماً واحداً على الأقل"); r.days = r.days.filter((x) => x !== d); } else r.days.push(d);
        save(); draw();
      }));
    });
  };
  $("rem-add").onclick = () => {
    if (rems.length >= 20) return toast("يكفي عشرون تذكيراً");
    rems.push({ on: true, h: 20, m: 0, days: [...ALL_DAYS], kind: "all" });
    save(true); draw();
  };
  draw();
}
/** where today's ورد التثبيت stands, in words: pages read, and what is still owed from memory */
function thabitLine(t: Thabit): string {
  const d = t.day; if (!d) return "";
  const read = d.pages.filter((p) => (d.reps[p] ?? 0) >= t.reps).length, n = d.pages.length;
  const owes = t.test ? d.pages.filter((p) => (d.reps[p] ?? 0) >= t.reps && !d.tested?.includes(p)).length : 0;
  return `قرأت ${arNum(read)} من ${arNum(n)}${owes ? ` · بقي تسميع ${owes === n ? "الورد" : pagesN(owes)}` : read >= n && thabitQuizOwed(t) ? " · بقي الاختبار" : ""}`;
}
/** a page read to its end, for ورد التثبيت. `say`: the toast is this one's (the memorization wird said nothing) */
function thabitCount(p: number, say: boolean): { again: boolean } | null {
  const t = ensureThabit(loadThabit(), loadPlan().memorized);
  const r = thabitPass(t, p);
  if (!r) return null;
  syncReminder();
  if (r.done) {
    const next = t.day!.pages.find((x) => (t.day!.reps[x] ?? 0) < t.reps);
    if (say) toast(`التثبيت: أتممت صفحة ${arNum(p)} ✓${next ? `<br><small>التالية: صفحة ${arNum(next)}</small>` : thabitOwes(t).length || thabitQuizOwed(t) ? `<br><small>بقي ${thabitQuizOwed(t) ? "الاختبار" : "التسميع"} غيباً، من ورد التثبيت</small>` : "<br><small>أتممت ورد التثبيت اليوم</small>"}`, "", 3200);
    if (settings.vibrate) navigator.vibrate?.([40, 60, 40]);
    // the next page of today's set, when it is not the one after this (that one comes by itself)
    // (only a take started from ورد التثبيت is moved: ordinary reciting is left where it is)
    const l = live;
    if (l && liveKind === "thabit" && next && next !== p + 1) { leaving = p; setTimeout(() => { if (live === l) { goingOn = true; stopLive(); const go = () => (stopping ? setTimeout(go, 300) : startThabit()); setTimeout(go, 800); } }, 1600); }
    else if (l && liveKind === "thabit" && !next) { leaving = p; setTimeout(() => { if (live === l) stopLive().then(() => { if ($("sheet").hidden) thabitSheet(); }); }, 1600); }
    return { again: false };
  }
  if (say) toast(`التثبيت: التكرار ${arNum(r.reps)} من ${arNum(t.reps)}`, "", 2200);
  return { again: true };
}
function startThabit() {
  const t = ensureThabit(loadThabit(), loadPlan().memorized);
  if (!t.enabled || !t.day) return thabitSheet();
  const next = t.day.pages.find((p) => (t.day!.reps[p] ?? 0) < t.reps);
  if (!next && thabitOwes(t).length) return thabitTasmee(thabitOwes(t)[0]);
  if (!next && thabitQuizOwed(t)) return thabitQuiz();
  if (!next) return toast("أتممت ورد التثبيت اليوم، بارك الله فيك ✓");
  closeSheet();
  mushaf.go(next, false);
  nextKind = "thabit";
  setTimeout(() => { nextKind = "thabit"; startLive(pagePassage(next), true); }, 300);
}
/** التسميع of a page of ورد التثبيت, after its readings */
function thabitTasmee(p: number) {
  const t = ensureThabit(loadThabit(), loadPlan().memorized);
  if (!thabitOwes(t).includes(p)) return thabitSheet();
  examRun({ title: `تسميع صفحة ${arNum(p)}`, kind: "thabit", max: thabitMax(t), i: 0, errs: [], parts: [partOf(mushaf.pageWordKeys(p), p, "إلى آخر الصفحة")],
    done: (pass) => {
      if (pass) { thabitTested(ensureThabit(loadThabit(), loadPlan().memorized), p); toast(`اجتزت تسميع صفحة ${arNum(p)} ✓`, "", 3200); }
      else toast(`لم تجتز تسميع صفحة ${arNum(p)}. راجعها من المصحف ثم أعد التسميع`, "", 4800);
      syncReminder(); thabitSheet();
      const nx = pass ? thabitOwes(ensureThabit(loadThabit(), loadPlan().memorized)).find((x) => x !== p) : undefined;
      if (nx !== undefined) ask(`اجتزت تسميع صفحة ${arNum(p)} ✓`, `التالية: تسميع صفحة <strong>${arNum(nx)}</strong> (${pageLabel(nx)}). تبدأ الآن؟`, "ابدأ", { no: "لاحقاً" }).then((yes) => { if (yes) thabitTasmee(nx); });
    } });
}
/** the quiz of ورد التثبيت: from the day's pages, after their readings */
function thabitQuiz() {
  const t = ensureThabit(loadThabit(), loadPlan().memorized);
  if (!thabitQuizOwed(t)) return thabitSheet();
  examRun({ title: "اختبار التثبيت", quiz: true, id: `thabit:${t.day!.key}`, kind: "thabit", max: thabitQuizMax(t), i: 0, errs: [], parts: quizParts(t.day!.pages, thabitQuizN(t), 2),
    done: (pass, bad) => {
      if (pass) { thabitQuizPassed(ensureThabit(loadThabit(), loadPlan().memorized)); toast("<b>اجتزت اختبار التثبيت ✓</b>", "", 3600); }
      else toast(`لم تجتز اختبار التثبيت. راجع من المصحف: ${bad.length > 1 ? "الصفحات" : "صفحة"} ${bad.map(arNum).join("، ")}، ثم أعد الاختبار`, "", 5600);
      syncReminder(); thabitSheet();
    } });
}
/** ورد التثبيت: today's pages, each with its count */
function thabitSheet() {
  const t = ensureThabit(loadThabit(), loadPlan().memorized);
  if (!t.enabled || !t.day) return thabitSetup();
  const d = t.day, pr = thabitProgress(t);
  const pct = pr.total ? Math.round((pr.done / pr.total) * 100) : 0;
  const pool = thabitPool(t, loadPlan().memorized);
  const at = sheetAt("ورد التثبيت");
  const body = openSheet("ورد التثبيت", `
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
    ${t.quiz && d.pages.length ? `<div class="set exrow"><span>اختبار التثبيت<small>${d.quizOk ? "اجتزته ✓" : `${plural(thabitQuizN(t), "سؤال واحد", "سؤالان", "أسئلة", "سؤالاً")}، كل سؤال نصف صفحة · أقصى الأخطاء ${arNum(thabitQuizMax(t))}${thabitQuizOwed(t) ? "" : " · بعد إتمام القراءة"}`}</small></span>${thabitQuizOwed(t) ? `<button class="btn" id="th-quiz">${ICON.target} ابدأ</button>` : ""}</div>` : ""}
    <p class="note" style="margin-top:12px">يُعدّ التكرار حين تتلو الصفحة كاملة بالمايك. وما لم تكمله اليوم يبقى لك غداً.</p>
    ${t.rounds ? `<p class="note">دورات التثبيت التي أتممتها: ${arNum(t.rounds)}</p>` : ""}`
    : `<p class="note held">${t.src === "mem" ? "لا محفوظ معلَّماً بعد. علّم ما تحفظه في «المحفوظ»، أو اختر صفحات من الإعدادات." : "لا صفحات في هذا المدى."}</p>`}
    <div class="btns">
      <button class="btn" id="th-map">${ICON.grid} المحفوظ</button>
      <button class="btn" id="th-edit">${ICON.sliders} إعدادات التثبيت</button>
    </div>`, { tall: true, back: hifzHub });
  body.scrollTop = at;
  wireGo(body);
  document.getElementById("th-go")?.addEventListener("click", startThabit);
  document.getElementById("th-alldone")?.addEventListener("click", () => confirmDone("thabit", "ورد التثبيت", thabitSheet));
  document.getElementById("th-quiz")?.addEventListener("click", thabitQuiz);
  document.getElementById("th-tasmee")?.addEventListener("click", () => thabitTasmee(thabitOwes(t)[0]));
  $("th-map").onclick = () => mapView(thabitSheet);
  $("th-edit").onclick = () => thabitSetup(true);
  body.querySelectorAll<HTMLElement>("[data-rep]").forEach((b) => (b.onclick = () => {
    const [dv, pg] = b.dataset.rep!.split(":").map(Number);
    const tt = ensureThabit(loadThabit(), loadPlan().memorized);
    tt.day!.reps[pg] = Math.max(0, Math.min(tt.reps, (tt.day!.reps[pg] ?? 0) + dv));
    saveThabit(tt); syncReminder(); thabitSheet();
  }));
}
function thabitSetup(edit = false) {
  const cur = loadThabit();
  const mem = loadPlan().memorized;
  const o: Pick<Thabit, "perDay" | "reps" | "src" | "from" | "to" | "test" | "quiz" | "max"> = edit ? { perDay: cur.perDay, reps: cur.reps, src: cur.src, from: cur.from, to: cur.to, test: cur.test, quiz: cur.quiz, max: cur.max } : { perDay: 3, reps: 3, test: false, quiz: false, max: -1, src: mem.length ? "mem" : "range", from: 582, to: 604 };
  const body = openSheet(edit ? "إعدادات التثبيت" : "ورد التثبيت", `
    ${edit ? "" : `<p class="note">تقرأ كل يوم صفحات من محفوظك وتكررها، ويدور الورد على محفوظك كله ثم يبدأ من جديد.</p>`}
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
    const [k, dv] = b.dataset.st!.split(":"); const [lo, hi] = LIMT[k];
    (o as unknown as Record<string, number>)[k] = Math.max(lo, Math.min(hi, (o as unknown as Record<string, number>)[k] + Number(dv))); draw();
  }));
  $("th-a").oninput = $("th-b").oninput = draw;
  $("th-save").onclick = () => {
    if (o.src === "range" && !(o.from >= 1 && o.to <= TOTAL_PAGES && o.from <= o.to)) return toast("اكتب أرقام صفحات من ١ إلى ٦٠٤");
    if (o.src === "mem" && !mem.length) return toast("علّم محفوظك في «المحفوظ» أولاً، أو اختر «من صفحة إلى صفحة»");
    const t = loadThabit();
    const changed = !t.enabled || t.src !== o.src || t.from !== o.from || t.to !== o.to || t.perDay !== o.perDay;
    Object.assign(t, o, { enabled: true });
    if (!edit) { t.at = o.src === "range" ? o.from - 1 : 0; t.rounds = 0; }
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
    saveThabit({ ...loadThabit(), enabled: false }); syncReminder(); hifzHub();
  };
  draw();
}
/** a tapped reminder opens what it reminded of */
(window as unknown as { onOpenFrom: () => void }).onOpenFrom = () => {
  const o = shell()?.takeOpen?.() ?? "";
  // «أتممت» on a row of the widget: that part counted as done today (its reading and what it recites), with «تراجع»
  if (o.startsWith("done:")) {
    askClose?.(false);
    const [g, day] = o.slice(5).split("@");
    // (pressed on a widget still showing another day: nothing is counted, the wirds are shown instead)
    if (day && day !== todayKey()) { hifzHub(); return toast("بدأ يوم جديد: هذا ورد اليوم، لم يُحسب شيء", "", 4000); }
    const nm: Record<string, string> = { new: "الجديد", near: "الجوار", far: "المراجعة", thabit: "ورد التثبيت", khatm: "ورد الختمة" };
    hifzHub();
    return void confirmDone(g, nm[g] ?? "الورد", undefined, true);
  }
  // a row of the home-screen widget: that part of the wird starts at once (its reading, or what is recited from memory)
  if (o.startsWith("go:")) {
    if (live || starting) return toast("أوقف التلاوة أولاً");
    askClose?.(false); closeSheet();
    const g = o.slice(3);
    if (g === "new" || g === "near" || g === "far") { const pl = ensureDay(loadPlan()); return pl.enabled && pl.day ? startWird(g) : hifzSheet(); }
    if (g === "thabit") return startThabit();
    if (g === "khatm") { const kk = khatmToday(loadKhatm()); return kk.enabled ? khatmGo(kk) : khatmSheet(); }
    return hifzSheet();
  }
  if (o === "quiz") quizMe(); else if (o === "hifz") hifzSheet(); else if (o === "khatm") khatmSheet(); else if (o === "thabit") thabitSheet(); else if (o === "all") hifzHub();
};

function startWird(only?: "new" | "near" | "far") {
  const plan = ensureDay(loadPlan());
  if (!plan.day) return;
  const t = target(plan);
  if (only) {
    // one part of the wird: its reading, then what it recites from memory
    const d = plan.day;
    const asc = (a: number[]) => [...a].sort((x, y) => x - y); // (in the mushaf's order: the pages follow one another)
    const pg = only === "new" ? d.newPages.find((p) => (d.reps[p] ?? 0) < t) : only === "near" ? asc(nearPages(plan)).find((p) => !d.nearDone.includes(p)) : asc(d.farPages).find((p) => !d.farDone.includes(p));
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
    ?? nearPages(plan).find((p) => !plan.day!.nearDone.includes(p))
    ?? plan.day.farPages.find((p) => !plan.day!.farDone.includes(p));
  if (!next) { const ex = nextExam(plan); if (ex) return ex(); }
  if (!next) return toast("أتممت ورد اليوم، بارك الله فيك ✓");
  readWird(plan, next);
}
/** a take of the wird's reading, from this page */
function readWird(plan: ReturnType<typeof loadPlan>, next: number) {
  if (!plan.day) return;
  closeSheet();
  nextKind = "hifz";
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
const sheetAt = (title: string) => ($("sheet-title").textContent === title && !$("sheet").hidden ? $("sheet-body").scrollTop : 0);
const pbpOpen = new Set<string>(); // which of الجوار / المراجعة is opened page by page
/** the plan put back as it was before a tap made by mistake */
function undoPlan(before: string) {
  localStorage.setItem("tasmee.hifz", before);
  syncSeg(); syncReminder();
  if ($("sheet-title").textContent === "ورد الحفظ" && !$("sheet").hidden) hifzSheet();
}
/** (the automated tests work the sheets with every fold open) */
const foldsOpen = !!navigator.webdriver;
function hifzSheet() {
  const plan = ensureDay(loadPlan());
  if (!plan.enabled || !plan.day) return hifzSetup();
  const d = plan.day;
  const t = target(plan);
  const prog = dayProgress(plan);
  const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
  const near = nearPages(plan);
  const chip = (p: number, done: boolean, kind: "near" | "far", rt = revTarget(plan, kind)) =>
    `<div class="pchip ${done ? "done" : ""}"><button class="pc-go" data-page="${p}"><b>${arNum(p)}</b><small>${pageLabel(p)}</small><small class="pc-n">${arNum(revCount(plan, p))} من ${arNum(rt)}</small></button><button class="pc-tick" data-tick="${kind}:${p}" aria-label="${done ? "إلغاء الإنجاز" : "قرأتها مرة"}">${ICON.check}</button></div>`;
  // الجوار and المراجعة: each one card, read whole and counted by rounds like the new page; page by page only on request
  const revCard = (role: "near" | "far", pgs: number[]) => {
    const rt = revTarget(plan, role), n = roundsRead(plan, role), done = readDone(plan, role);
    const asc = [...pgs].sort((x, y) => x - y);
    const nx = asc.find((x) => !(role === "near" ? d.nearDone : d.farDone).includes(x)) ?? asc[0];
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
        if (hasQuiz(plan, r)) row(r, `اختبار ${nm}`, quizOk(plan, r) ? "اجتزته ✓" : `${plural(quizSize(plan, r).n, "سؤال واحد", "سؤالان", "أسئلة", "سؤالاً")}، كل سؤال ${qlenName(quizSize(plan, r).len)} · أقصى الأخطاء ${arNum(testMax(plan, r, true))}${ready ? again(r === "near" ? near : d.farPages) : ` · بعد إتمام قراءة ${nm}`}`, !quizOk(plan, r) && ready ? `<button class="btn" data-quiz="${r}">${ICON.target} ابدأ</button>` : "");
      }
      const wr = widgetRows(plan, ensureThabit(loadThabit(), plan.memorized), khatmToday(loadKhatm()));
      const newCards = d.newPages.length ? d.newPages.map((p) => {
      const n = d.reps[p] ?? 0;
      const sp = d.half ? pageSplit(p) : null;
      const seg = sp ? (d.half === 1 ? `من أول الصفحة إلى آية ${arNum(ayahAt(sp.id).a)}` : `من بعد آية ${arNum(ayahAt(sp.id).a)} إلى آخر الصفحة`) : "";
      return `<div class="newcard ${n >= t ? "done" : ""}"><button class="nc-main" data-page="${p}"><span class="nc-pg">صفحة ${arNum(p)}${d.half ? ` · ${halfName(d.half)}` : ""}</span><span class="qtxt">${d.half === 2 && sp ? wordsAfter(sp) : pageFirstWords(p)}…</span><small>${seg || pageLabel(p)}</small>${(() => { const dr = drillOf(p); return dr ? `<small class="nc-drill">بالربط: ${dr.steps[dr.at.s].label} · ${arNum(dr.at.s + 1)} من ${arNum(dr.steps.length)} خطوات</small>` : ""; })()}${n >= t ? `<small class="nc-drill">تمّت القراءة ✓</small>` : ""}</button>
        <div class="nc-count"><button data-rep="-1:${p}" aria-label="أنقص">−</button><output>${arNum(Math.min(n, t))}<small>/${arNum(t)}</small></output><button data-rep="1:${p}" aria-label="زد">+</button></div></div>`;
    }).join("") : d.heldPages?.length ? `<p class="note held">بقي من مراجعة يومٍ سابق شيء، فالجديد (${d.half ? `${halfName(d.half)} من ` : ""}صفحة ${d.heldPages.map(arNum).join(" و")}) ينتظر حتى تتمّ الجوار والمراجعة، كما اخترت في إعدادات الخطة.</p>` : `<p class="note">${plan.memorized.length >= TOTAL_PAGES ? "أتممت حفظ القرآن كله، بارك الله لك. بقي لك الجوار والمراجعة." : "لا جديد اليوم."}</p>`;
      const part = (k: "new" | "near" | "far", icon: string, name: string, manual: string) => {
        const r = wr.find((x) => x.go === `go:${k}`);
        if (!r) return "";
        const owes = rows[k].length > 0 && !r.done && !r.x;
        const state = r.done ? "تمّ ✓" : r.x ? `${r.n && !/^[٠0]\//.test(r.n) ? `قرأت ${r.n.replace("/", " من ")}` : "لم يُقرأ بعد"}${rows[k].length ? ` · ثم ${k === "new" || tasmeeOf(plan, k as "near" | "far").all.length ? "تسميعه" : "اختباره"} غيباً` : ""}` : `قُرئ ✓${owes ? ` · بقي ${r.a === "اختبار" ? "الاختبار" : "التسميع"}` : ""}`;
        return `<div class="wpart${r.done ? " done" : ""}">
          <div class="wp-top"><span class="wp-ic">${icon}</span><span class="wp-t"><b>${name}</b><small>${r.s}</small></span>
            ${r.done ? `<span class="wp-ok">${ICON.check}</span>` : `${r.x ? `<button class="wp-b" data-done3="${k}">أتممت</button>` : ""}<button class="wp-b go" data-go3="${k}" ${k === "new" ? 'id="hz-go"' : ""}>${r.a || "ابدأ"}</button>`}</div>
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
  body.querySelectorAll<HTMLElement>("[data-quiz]").forEach((b) => (b.onclick = () => revQuiz(b.dataset.quiz as "near" | "far")));
  body.querySelectorAll<HTMLElement>("[data-tasmee]").forEach((b) => (b.onclick = () => tasmeePage(Number(b.dataset.tasmee))));
  body.querySelectorAll<HTMLDetailsElement>("[data-pbp]").forEach((el) => (el.ontoggle = () => { if (el.open) pbpOpen.add(el.dataset.pbp!); else pbpOpen.delete(el.dataset.pbp!); }));
  body.querySelectorAll<HTMLElement>("[data-round]").forEach((b) => (b.onclick = () => {
    const [dv, role] = b.dataset.round!.split(":") as [string, "near" | "far"];
    const pl = ensureDay(loadPlan());
    const before = JSON.stringify(pl);
    if (dv === "1") {
      if (readDone(pl, role)) return;
      if (bumpReview(pl, role)) toast(`أتممت المراجعة ✓ ظهر جديد اليوم`, "", 3000);
      undoToast(`حُسبت قراءة ${role === "near" ? "للجوار كله" : "للمراجعة كلها"}`, () => undoPlan(before), 6000);
    } else unbumpReview(pl, role);
    syncSeg(); syncReminder(); hifzSheet();
  }));
  $("hz-map").onclick = () => mapView(hifzSheet);
  $("hz-edit").onclick = () => hifzSetup(true);
  body.querySelectorAll<HTMLElement>("[data-rep]").forEach((b) => (b.onclick = () => {
    const [dv, pg] = b.dataset.rep!.split(":").map(Number);
    const pl = ensureDay(loadPlan());
    if (!pl.day!.newPages.includes(pg)) return hifzSheet(); // (the day turned while the sheet was open)
    pl.day!.reps[pg] = Math.max(0, Math.min(t, (pl.day!.reps[pg] ?? 0) + dv));
    savePlan(pl); syncSeg(); syncReminder(); hifzSheet();
  }));
  body.querySelectorAll<HTMLElement>("[data-tick]").forEach((b) => (b.onclick = () => {
    const [kind, pgs] = b.dataset.tick!.split(":");
    const pg = Number(pgs);
    const pl = ensureDay(loadPlan());
    const before = JSON.stringify(pl);
    const list = kind === "near" ? pl.day!.nearDone : pl.day!.farDone;
    const i = list.indexOf(pg);
    if (!(kind === "near" ? nearPages(pl) : pl.day!.farPages).includes(pg)) return hifzSheet(); // (the day turned while the sheet was open)
    // (un-ticked: it was not reviewed after all, so it does not wait a whole round for its next turn)
    // a tap counts one reading of the page (until its times are done); a tap on a finished page takes it back
    let rel = false;
    if (i >= 0) { list.splice(i, 1); if (pl.day!.rrep) delete pl.day!.rrep[pg]; if (kind === "far") delete pl.lastRev[pg]; if (pl.day!.tested) pl.day!.tested = pl.day!.tested.filter((x) => x !== pg); savePlan(pl); }
    else rel = !!recordPass(pl, pg).released;
    if (rel || releaseHeld(pl)) toast(`أتممت المراجعة ✓ ظهر جديد اليوم`, "", 3000);
    // (a tap by mistake is taken back)
    undoToast(i >= 0 ? `أُلغي إنجاز صفحة ${arNum(pg)}` : `حُسبت قراءة لصفحة ${arNum(pg)}`, () => undoPlan(before), 5000);
    syncSeg(); syncReminder(); hifzSheet();
  }));
}

/** memorized pages chosen by surah, juz or a stretch of pages: tap the kind, tick what you want, then «أضف».
 *  `has` marks what is already memorized; `apply` gets the pages (and whether to add or remove them). */
function memPicker(host: HTMLElement, has: (pg: number) => boolean, apply: (pgs: number[], on: boolean) => void | boolean | Promise<void | boolean>, opts: { remove?: boolean; map?: () => void } = {}) {
  const span = (a: number, b: number) => { const r: number[] = []; for (let x = a; x <= b; x++) r.push(x); return r; };
  const suPages = (su: number) => span(surahFirstPage(su), pageOf(surahs[su - 1].first + surahs[su - 1].n - 1));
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
    const parts = [pickS.size ? plural(pickS.size, "سورة واحدة", "سورتان", "سور", "سورة") : "", pickJ.size ? plural(pickJ.size, "جزء واحد", "جزءان", "أجزاء", "جزءاً") : "", rg.length ? (rg.length === 1 ? `الصفحة ${arNum(rg[0])}` : `الصفحات ${arNum(rg[0])}–${arNum(rg[rg.length - 1])}`) : ""].filter(Boolean);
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
    if (!pg.length) return toast(by === "p" ? "اكتب أرقام صفحات من ١ إلى ٦٠٤" : "اختر شيئاً أولاً");
    // (the pages are cleared only once they were taken: a question answered «لا» leaves what was ticked)
    if ((await apply(pg, on)) !== false) clear();
  };
  q("#mpk-add").onclick = () => go(true);
  if (opts.remove) q("#mpk-rm").onclick = () => go(false);
  draw();
  return { redraw: draw, pending: pagesNow, clear };
}
/** pages as short ranges: «الصفحات ٥٨٢–٦٠٤، ٥٦٢–٥٨١» */
function memRanges(pgs: number[]): string {
  const a = [...new Set(pgs)].sort((x, y) => x - y), out: string[] = [];
  for (let i = 0; i < a.length; ) { let j = i; while (j + 1 < a.length && a[j + 1] === a[j] + 1) j++; out.push(i === j ? arNum(a[i]) : `${arNum(a[i])}–${arNum(a[j])}`); i = j + 1; }
  return `${out.length === 1 && !out[0].includes("–") ? "الصفحة" : "الصفحات"} ${out.slice(0, 6).join("، ")}${out.length > 6 ? "، وغيرها" : ""}`;
}
function hifzSetup(edit = false) {
  const cur = loadPlan();
  const base = edit && cur.enabled ? cur : { ...DEFAULT_PLAN, start: 1, dir: 1 as const };
  let o: { start: number; startBy: "surah" | "page"; dir: 1 | -1; perDay: number; reps: number; near: number; far: number; farBy: "pages" | "days"; farDays: number; before: number; gate: boolean; strict: boolean; revReps: number; nearReps: number; method: "page" | "link"; talqin: boolean; partReps: number; joinReps: number; tnew: boolean; tnear: TestMode; tfar: TestMode; tmaxNew: number; tmaxNear: number; tmaxFar: number; qnNear: number; qnFar: number; qlenNear: number; qlenFar: number } = { talqin: !!base.talqin, partReps: base.method === "link" ? base.partReps ?? 5 : 5, joinReps: base.joinReps ?? 2, tnew: !!base.test?.new, tnear: base.test?.near ?? "off", tfar: base.test?.far ?? "off", tmaxNew: base.test?.maxNew ?? -1, tmaxNear: base.test?.maxNear ?? -1, tmaxFar: base.test?.maxFar ?? -1, qnNear: base.test?.qnNear ?? 0, qnFar: base.test?.qnFar ?? 0, qlenNear: base.test?.qlenNear ?? 2, qlenFar: base.test?.qlenFar ?? 2, method: base.method ?? "page", gate: !!base.gate, strict: !!base.strict, revReps: base.revReps ?? 1, nearReps: base.nearReps ?? 1, start: base.start, startBy: base.startBy ?? "surah", dir: base.dir, perDay: base.perDay, reps: base.reps, near: base.near, far: base.far, farBy: base.farBy ?? "pages", farDays: base.farDays ?? 7, before: 0 };
  // the surah the plan was started from: a page can hold the end of one surah and the start of the next,
  // so look for the surah that begins (or, backwards, ends) on the start page — saving unchanged must not move the plan
  const lastPage = (i: number) => pageOf(ayahId(i + 1, surahs[i].n));
  // backwards: each surah is memorized from its first page, so look for the last surah beginning on the start page
  // (older plans kept the surah's last page as the start)
  const startSurah = (() => {
    // the surah that was picked, when several begin on the start page (the short surahs at the end)
    if (base.startSurah && surahFirstPage(base.startSurah) === o.start) return base.startSurah;
    const begins = surahs.map((_, i) => i + 1).filter((su) => surahFirstPage(su) === o.start);
    if (begins.length) return o.dir === 1 ? begins[0] : begins[begins.length - 1];
    const ends = surahs.findIndex((_, i) => lastPage(i) === o.start) + 1;
    return (o.dir === -1 && ends) || surahOfPage(o.start);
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
      <div class="set"><span>صفحات الجديد كل يوم<small>من نصف صفحة فأكثر</small></span><div class="stepper"><button data-st="perDay:-1" aria-label="أنقص صفحات الجديد">−</button><output id="o-per"></output><button data-st="perDay:1" aria-label="زد صفحات الجديد">+</button></div></div>
      <div class="set"><span>تكرار الجديد<small>كم مرة تتلوه غيباً ليُحسب محفوظاً</small></span><div class="stepper"><button data-st="reps:-1" aria-label="أنقص التكرار">−</button><output id="o-reps"></output><button data-st="reps:1" aria-label="زد التكرار">+</button></div></div>
      <div class="set col"><span>طريقة حفظ الجديد<small id="o-how-note"></small></span><div class="seg wide" id="o-how"><button data-v="page">تكرار الصفحة</button><button data-v="link">بالربط</button></div></div>
      <details class="more" id="o-fine"><summary>تعديل دقيق للربط</summary>
        <div class="set"><span>تكرار كل مقطع</span><div class="stepper"><button data-st="partReps:-1" aria-label="أنقص تكرار المقطع">−</button><output id="o-preps"></output><button data-st="partReps:1" aria-label="زد تكرار المقطع">+</button></div></div>
        <div class="set"><span>تكرار الربط<small>المقاطع السابقة مع الجديد معاً</small></span><div class="stepper"><button data-st="joinReps:-1" aria-label="أنقص تكرار الربط">−</button><output id="o-jreps"></output><button data-st="joinReps:1" aria-label="زد تكرار الربط">+</button></div></div>
      </details>
      <div class="set"><span>التلقين قبل القراءة<small>تسمع الجديد من القارئ قبل أن تقرأه. يحتاج إنترنت أو سورة محمّلة</small></span><button class="sw" id="o-talqin" role="switch"></button></div>`)}
    ${grp(3, "كيف تراجع؟", "الجوار: آخر ما حفظته، كل يوم. والمراجعة: محفوظك الأقدم بالتناوب.", `
      <div class="set"><span>الجوار<small>آخر كم صفحة حفظتها · الصفر يوقفه</small></span><div class="stepper"><button data-st="near:-1" aria-label="أنقص الجوار">−</button><output id="o-near"></output><button data-st="near:1" aria-label="زد الجوار">+</button></div></div>
      <div class="set"><span>تكرار الجوار<small>كم مرة تقرأ كل صفحة منه</small></span><div class="stepper"><button data-st="nearReps:-1" aria-label="أنقص تكرار الجوار">−</button><output id="o-nrev"></output><button data-st="nearReps:1" aria-label="زد تكرار الجوار">+</button></div></div>
      <div class="set"><span>المراجعة</span><div class="seg" id="farby"><button data-v="pages">بالصفحات</button><button data-v="days">بالأيام</button></div></div>
      <div class="set"><span id="far-lbl">صفحات كل يوم</span><div class="stepper"><button data-st="far:-1" aria-label="أنقص">−</button><output id="o-far"></output><button data-st="far:1" aria-label="زد">+</button></div></div>
      <p class="note calc" id="far-note"></p>
      <div class="set"><span>تكرار المراجعة<small>كم مرة تقرأ كل صفحة منها</small></span><div class="stepper"><button data-st="revReps:-1" aria-label="أنقص تكرار المراجعة">−</button><output id="o-rrev"></output><button data-st="revReps:1" aria-label="زد تكرار المراجعة">+</button></div></div>`)}
    ${grp(5, "القيود", "القيود تجعل الالتزام أصعب، لكنها تضمن أن ما تحفظه متقن. كلها اختيارية: شغّل ما تريد، وغيّرها متى شئت.", `
      <div class="set col"><span>إذا بقي من ورد أمس شيء<small id="o-hold-note"></small></span><div class="seg wide" id="o-hold"><button data-v="none">أكمل عادي</button><button data-v="new">أوقف الجديد</button><button data-v="all">أوقف الكل</button></div></div>
      <div class="set"><span>تسميع الجديد<small>تسمّعه غيباً بعد التكرار، ولا يُحسب محفوظاً حتى تجتاز</small></span><button class="sw" id="o-tnew" role="switch"></button></div>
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
      <p class="note" id="o-tnote">الأصل خطأ واحد لكل نصف صفحة، وإن زادت أخطاؤك أعدت الموضع. وما فات التطبيق سجّله بضغطة مطوّلة على الكلمة.</p>`)}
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
  const LIM: Record<string, [number, number]> = { partReps: [1, 10], joinReps: [0, 10], tmaxNew: [-1, 20], tmaxNear: [-1, 20], tmaxFar: [-1, 20], qnNear: [0, 40], qnFar: [0, 40], qlenNear: [1, 12], qlenFar: [1, 12], revReps: [1, 20], nearReps: [1, 20], reps: [0, 40], near: [0, 40], far: [0, 60], farDays: [1, 120], before: [0, 603] };
  // ---- scattered memorized pages: whole surahs, or page ranges ----
  const picked = new Set<number>();
  const scPages = () => [...picked].sort((a, b) => a - b);
  // what the plan will count as memorized: the recorded pages (unless chosen afresh) and those picked here
  const memNow = () => new Set<number>([...(edit ? cur.memorized : msrc === "app" ? recorded : []), ...picked]);
  const lastPg = (su: number) => pageOf(ayahId(su, surahs[su - 1].n));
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
    $("o-per").textContent = o.perDay === 0.5 ? "نصف" : arNum(o.perDay);
    $("o-near").textContent = o.near ? arNum(o.near) : "موقوف";
    // المراجعة: pages a day, or a full pass over the older memorized pages every so many days
    const byDays = o.farBy === "days";

    body.querySelectorAll<HTMLElement>("#farby button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.farBy));
    body.querySelectorAll<HTMLElement>('[data-st^="far"]').forEach((b) => (b.dataset.st = `${byDays ? "farDays" : "far"}:${b.dataset.st!.split(":")[1]}`));
    $("far-lbl").textContent = byDays ? "تختم محفوظك كل" : "صفحات كل يوم";
    $("o-far").textContent = byDays ? plural(o.farDays, "يوم", "يومين", "أيام", "يوماً") : o.far ? arNum(o.far) : "موقوفة";
    // what the choice comes to: by days → the pages a day it works out to; by pages → the days a full pass takes
    const st0 = startNow();
    const pv = previewReview({ start: st0 || o.start, dir: o.dir, near: o.near, before: 0, extra: scPages(), fresh: msrc === "new" }, edit && cur.enabled ? cur : undefined);
    const split = pv.mem ? `محفوظك ${pagesN(pv.mem)}${pv.near ? `، منها ${arNum(pv.near)} في الجوار` : ""}` : "لا محفوظ قديم بعد";
    const daysN = (n: number) => plural(n, "يوم واحد", "يومين", "أيام", "يوماً");
    $("far-note").textContent = byDays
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
        : first !== st0 ? `${o.startBy === "page" ? `صفحة ${arNum(st0)}` : "أول هذه السورة"} في محفوظك، فيبدأ الجديد من صفحة ${arNum(first)} (${surahName(surahOfPage(first))}). لا يأتيك من محفوظك جديد أبداً.`
        : m.size ? `يبدأ الجديد من صفحة ${arNum(first)}، ويتجاوز محفوظك (${pagesN(m.size)}) أينما كان.` : "";
    }
    const sc = scPages();
    $("m-chosen").innerHTML = sc.length ? `<span>${msrc === "app" && recorded.length ? "تضيف عليه" : "اخترت"} ${pagesN(sc.length)}: ${memRanges(sc)}</span><button class="linkbtn" id="m-clear">امسح</button>` : "";
    document.getElementById("m-clear")?.addEventListener("click", () => { picked.clear(); draw(); });
    body.querySelectorAll<HTMLElement>("#sby button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.startBy));
    $("row-su").hidden = o.startBy !== "surah";
    $("row-pg").hidden = o.startBy !== "page";
    const pg = Number($<HTMLInputElement>("pg").value);
    $("pg-su").textContent = pg >= 1 && pg <= TOTAL_PAGES ? surahName(surahOfPage(pg)) : "من ١ إلى ٦٠٤";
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
      const rev = byDays ? `تختمها كل ${daysN(o.farDays)}` : o.far ? `${pagesN(o.far)} يومياً` : "موقوفة";
      $("wz-sum").innerHTML = `<b>خطتك</b><ul>
        <li><span>البداية</span><span>${from} · ${o.dir === 1 ? "نحو الناس" : "نحو الفاتحة"}</span></li>
        <li><span>الجديد</span><span>${o.perDay === 0.5 ? "نصف صفحة" : pagesN(o.perDay)} يومياً${o.method === "link" ? " · بالربط" : ""}${o.talqin ? " · مع التلقين" : ""}${o.reps ? ` · تكرار ${arNum(o.reps)}` : ""}</span></li>
        <li><span>الجوار</span><span>${o.near ? `آخر ${pagesN(o.near)}${o.nearReps > 1 ? ` · ${timesN(o.nearReps)} لكل صفحة` : ""}` : "موقوف"}</span></li>
        <li><span>المراجعة</span><span>${rev}${o.revReps > 1 ? ` · ${timesN(o.revReps)} لكل صفحة` : ""}</span></li>
        <li><span>القيود</span><span>${[o.strict ? "لا ورد قبل إتمام السابق" : o.gate ? "لا جديد قبل المراجعة" : "", o.tnew ? "تسميع الجديد" : "", o.tnear !== "off" ? `${o.tnear === "quiz" ? "اختبار" : "تسميع"} الجوار` : "", o.tfar !== "off" ? `${o.tfar === "quiz" ? "اختبار" : "تسميع"} المراجعة` : ""].filter(Boolean).join(" · ") || "بلا قيود"}</span></li>
        <li><span>محفوظك السابق</span><span>${pv.mem ? pagesN(pv.mem) : "لا شيء"}</span></li></ul>`;
    }
  };
  if (!edit) {
    $("wz-next").onclick = () => {
      if (step === 2 && !startNow()) return toast("اكتب رقم صفحة من ١ إلى ٦٠٤");
      if (step === 1) { takePending(); fitStart(); }
      step = Math.min(STEPS, step + 1); draw(); body.scrollTop = 0;
    };
    $("wz-prev").onclick = () => { step = Math.max(1, step - 1); draw(); body.scrollTop = 0; };
    // the phone's back button, and the sheet's own: one step back, and out only from the first
    sheetStep = () => { if (step <= 1) return false; step--; draw(); body.scrollTop = 0; return true; };
  }
  body.querySelectorAll<HTMLElement>("#sby button").forEach((b) => (b.onclick = () => { o.startBy = b.dataset.v as "surah" | "page"; draw(); }));
  body.querySelectorAll<HTMLElement>("#msrc button").forEach((b) => (b.onclick = () => { msrc = b.dataset.v as "app" | "new"; if (more) more.hidden = msrc !== "app"; pickShown(); draw(); pick.redraw(); }));
  body.querySelectorAll<HTMLElement>("#o-hold button").forEach((b) => (b.onclick = () => { o.strict = b.dataset.v === "all"; o.gate = b.dataset.v === "new"; draw(); }));
  body.querySelectorAll<HTMLElement>("#o-tnear button").forEach((b) => (b.onclick = () => { o.tnear = b.dataset.v as TestMode; draw(); }));
  body.querySelectorAll<HTMLElement>("#o-tfar button").forEach((b) => (b.onclick = () => { o.tfar = b.dataset.v as TestMode; draw(); }));
  $("o-talqin").onclick = () => { o.talqin = !o.talqin; draw(); };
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
    sel.innerHTML = list.map((su) => { const n = left(su), all = lastPg(su) - surahFirstPage(su) + 1; return `<option value="${su}">${arNum(su)}. ${surahs[su - 1].name}${!n ? " · بداية خطتك" : n < all ? ` · بقي منها ${pagesN(n)}` : ""}</option>`; }).join("");
    const keep = !choose && list.includes(was);
    sel.value = String(keep ? was : free[0] ?? list[0]);
    if (!keep && free.length) $<HTMLInputElement>("pg").value = String(firstFree(o.dir, surahFirstPage(free[0]), m) || surahFirstPage(free[0]));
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
    const step = () => { const [k, dv] = b.dataset.st!.split(":");
      // pages a day: half a page, then whole pages
      if (k === "perDay") { const v = o.perDay; o.perDay = Number(dv) > 0 ? (v < 1 ? 1 : Math.min(20, v + 1)) : v <= 1 ? 0.5 : v - 1; draw(); return; }
      const [lo, hi] = LIM[k]; (o as unknown as Record<string, number>)[k] = Math.max(lo, Math.min(hi, (o as unknown as Record<string, number>)[k] + Number(dv))); draw(); };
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
    // what is memorized is about to change: asked first
    if (!edit && msrc === "new" && recorded.length
      && !(await ask("استبدال المحفوظ المسجّل", `اخترت أن تحدد محفوظك من جديد: المسجّل في التطبيق (<strong>${pagesN(recorded.length)}</strong>) يُستبدل ${sc.length ? `بما اخترته هنا (<strong>${pagesN(sc.length)}</strong>)` : "<strong>بلا شيء</strong>، فتبدأ الخطة بلا محفوظ"}.`, "استبدل وابدأ", { danger: true }))) return;
    if (edit && sc.length
      && !(await ask("إضافة إلى المحفوظ", `تضيف <strong>${pagesN(sc.length)}</strong> إلى محفوظك (${memRanges(sc).replace(/^الصفحات? /, "")}). تدخل في المراجعة ولا تأتيك جديداً.`, "أضف واحفظ"))) return;
    setupPlan({ ...o, test: { new: o.tnew, near: o.tnear, far: o.tfar, maxNew: o.tmaxNew, maxNear: o.tmaxNear, maxFar: o.tmaxFar, qnNear: o.qnNear, qnFar: o.qnFar, qlenNear: o.qlenNear, qlenFar: o.qlenFar }, startSurah: o.startBy === "surah" ? Number($<HTMLSelectElement>("su").value) : undefined, extra: sc, fresh: msrc === "new" }, edit && cur.enabled ? cur : undefined);
    thabitSync(loadThabit(), loadPlan().memorized);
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

/** المحفوظ: every page of the mushaf, coloured by how well it is held. */
function mapView(back: () => void = hifzHub) {
  const plan = ensureDay(loadPlan());
  const mem = new Set(plan.memorized);
  const today = new Set(plan.day?.newPages ?? []);
  const info = new Map<number, { t: number; err: number }>();
  for (const s of state.sessions) {
    // (a mistake marked by hand counts on its page even when that page was not recited to the microphone)
    const pages = new Set([...s.ayahs.map(pageOf), ...s.mistakes.map((m) => pageOf(ayahId(m.s, m.a)))]);
    for (const pg of pages) {
      const errs = s.mistakes.filter((m) => pageOf(ayahId(m.s, m.a)) === pg).length;
      const prev = info.get(pg);
      if (!prev || prev.t < s.start) info.set(pg, { t: s.start, err: errs });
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
      const today = add.filter((pg) => pl.day?.newPages.includes(pg) || pl.day?.heldPages?.includes(pg));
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
    thabitSync(loadThabit(), pl.memorized);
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
    if (!change.length) { toast(on ? "كلها في محفوظك من قبل" : "ليست في محفوظك", "", 2400); return; }
    if (!(await ask(on ? "إضافة إلى المحفوظ" : "إزالة من المحفوظ", effect(on ? change : [], on ? [] : change), on ? "أضف" : "أزل", { danger: !on }))) return false;
    const n = commit(on ? change : [], on ? [] : change);
    toast(`${on ? "أُضيفت إلى محفوظك" : "أُزيلت من محفوظك"} ${pagesN(n)}`, "", 2400);
  }, { remove: true, map: () => { editing = true; showEdit(); $("mp-bar").scrollIntoView({ block: "start", behavior: "smooth" }); } });
  $("mp-open").onclick = () => { const pn = $("mp-panel"); pn.hidden = !pn.hidden; $("mp-open").classList.toggle("on", !pn.hidden); };
}

// ---------- index ----------
function indexSheet(tab: "surah" | "juz" | "bm" = "surah") {
  const here = surahOfPage(mushaf.page);
  const body = openSheet("الفهرس", `
    <div class="tabs" id="tabs"><button data-t="surah" class="on">السور</button><button data-t="juz">الأجزاء</button><button data-t="bm">العلامات</button></div>
    <div id="ix"></div>`, { tall: true });
  const ix = $("ix");
  const draw = (t: string) => {
    body.querySelectorAll<HTMLElement>("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    ix.innerHTML = t === "bm" ? bookmarksHtml() : t === "surah"
      ? `<ul class="list">${surahs.map((s, i) => `<li><button class="row${i + 1 === here ? " here" : ""}" data-page="${surahFirstPage(i + 1)}"><span class="num"><span>${arNum(i + 1)}</span></span><span class="main"><b>${s.name}</b><small>${s.mk ? "مكية" : "مدنية"} · ${arNum(s.n)} آية</small></span><span class="aside">ص ${arNum(surahFirstPage(i + 1))}</span></button></li>`).join("")}</ul>`
      : `<ul class="list">${Array.from({ length: 30 }, (_, j) => {
        const p = juzFirstPage(j + 1); const a = ayahAt(pageRange(p)[0]);
        return `<li><button class="row" data-page="${p}"><span class="num"><span>${arNum(j + 1)}</span></span><span class="main"><b>الجزء ${arNum(j + 1)}</b><small>يبدأ من ${surahName(a.s)} ${arNum(a.a)}</small></span><span class="aside">ص ${arNum(p)}</span></button></li>`;
      }).join("")}</ul>`;
    wireGo(ix);
    if (t === "surah") ix.querySelector(".row.here")?.scrollIntoView({ block: "center" });
  };
  body.querySelectorAll<HTMLElement>("#tabs button").forEach((b) => (b.onclick = () => draw(b.dataset.t!)));
  draw(tab);
}

// ---------- search ----------
function getRecent(): string[] { try { return JSON.parse(localStorage.getItem("tasmee.recent") ?? "[]"); } catch { return []; } }
function addRecent(q: string) {
  const r = [q, ...getRecent().filter((x) => x !== q)].slice(0, 8);
  try { localStorage.setItem("tasmee.recent", JSON.stringify(r)); } catch {}
}
function searchSheet(initial = "") {
  openSheet("البحث في القرآن", `
    <input class="search" id="q" type="search" placeholder="آية، سورة، صفحة، أو جزء" autocomplete="off" enterkeyhint="search" />
    <div id="sr"></div>`, { tall: true });
  const q = $<HTMLInputElement>("q");
  const sr = $("sr");
  // a word of the ayah is highlighted when it holds a searched word, or is that word without a prefix (الصراط ← صراط);
  // never because it is a short word that happens to sit inside a searched one (من inside المؤمنون)
  const hl = (t: string, n: string) => {
    const sk = skeleton(n).split(" ").filter(Boolean);
    return t.split(" ").map((w) => { const nw = skeleton(w); return nw && sk.some((x) => nw.includes(x) || (nw.length >= 3 && nw.length >= x.length - 2 && x.includes(nw))) ? `<mark>${esc(w)}</mark>` : esc(w); }).join(" ");
  };
  const draw = () => {
    const term = q.value.trim();
    if (!term) {
      const rec = getRecent();
      sr.innerHTML = rec.length
        ? `<h3>عمليات بحث سابقة</h3><div class="s-hint">${rec.map((r) => `<button data-q="${esc(r)}">${esc(r)}</button>`).join("")}</div>`
        : `<p class="empty">ابحث عن أي شيء من مكان واحد:<br>كلمات من آية: «الصراط المستقيم»<br>سورة: «الكهف» أو «١٨»<br>صفحة: «صفحة ٢٩٣» · جزء: «جزء ٣٠»</p>`;
      sr.querySelectorAll<HTMLElement>("[data-q]").forEach((b) => (b.onclick = () => { q.value = b.dataset.q!; draw(); }));
      return;
    }
    const latin = term.replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)));
    const num = Number((latin.match(/\d+/) ?? [""])[0]) || 0;
    const words = normalize(latin.replace(/\d+/g, "")).trim();
    const n = normalize(term);
    // the surah's name without «سورة» and «ال»: part of it when two letters or more were typed, the whole of it for
    // the one-letter names (ص، ق). «ال» alone names nothing
    const core = words.replace(/^(سوره )?(ال)?/, "");
    const sm = surahs.map((s, i) => ({ s, i })).filter(({ s, i }) => {
      const name = normalize(s.name).replace(/^ال/, "");
      return (core.length >= 2 && name.includes(core)) || (core.length === 1 && name === core && words.startsWith("سوره"))
        || (num && !words && i + 1 === num) || (num && words === "سوره" && i + 1 === num);
    });
    const wantsJuz = /^(جز|جزء|الجزء)/.test(words);
    const nav: string[] = [];
    if (num && sm.length === 1 && words && words !== "سوره" && !wantsJuz && num <= sm[0].s.n) {
      const id = ayahId(sm[0].i + 1, num);
      nav.push(`<li><button class="row" data-go="${id}"><span class="num"><span>${arNum(num)}</span></span><span class="main"><b>سورة ${sm[0].s.name} · آية ${arNum(num)}</b><small>صفحة ${arNum(pageOf(id))}</small></span></button></li>`);
    }
    if (num && !wantsJuz && (!words || /^(صفح|ص$|الصفح)/.test(words)) && num <= TOTAL_PAGES)
      nav.push(`<li><button class="row" data-page="${num}"><span class="num"><span>${arNum(num)}</span></span><span class="main"><b>صفحة ${arNum(num)}</b><small>${surahName(surahOfPage(num))}</small></span></button></li>`);
    if (num && num <= 30 && (wantsJuz || !words))
      nav.push(`<li><button class="row" data-page="${juzFirstPage(num)}"><span class="num"><span>${arNum(num)}</span></span><span class="main"><b>الجزء ${arNum(num)}</b><small>يبدأ من صفحة ${arNum(juzFirstPage(num))}</small></span></button></li>`);
    const ay = n.length >= 2 && !num ? searchAyahs(term, 200) : [];
    sr.innerHTML = `
      ${nav.length ? `<ul class="list">${nav.join("")}</ul>` : ""}
      ${sm.length ? `<h3>السور</h3><ul class="list">${sm.map(({ s, i }) => `<li><button class="row" data-page="${surahFirstPage(i + 1)}"><span class="num"><span>${arNum(i + 1)}</span></span><span class="main"><b>سورة ${s.name}</b><small>${arNum(s.n)} آية</small></span></button></li>`).join("")}</ul>` : ""}
      ${ay.length ? `<p class="s-count">${ay.length >= 200 ? "أكثر من ٢٠٠" : arNum(ay.length)} ${ay.length === 1 ? "آية" : "نتيجة"}</p><ul class="list">${ay.map((id) => { const a = ayahAt(id); return `<li><button class="row" data-go="${id}"><span class="main"><span class="qtxt">${hl(a.w.join(" "), n)}</span><small>${surahName(a.s)} · آية ${arNum(a.a)} · صفحة ${arNum(pageOf(id))}</small></span></button></li>`; }).join("")}</ul>` : ""}
      ${!sm.length && !ay.length && !nav.length ? `<p class="empty">لا توجد آية فيها «${esc(term)}». جرّب كلمات أقل أو كلمة أخرى.</p>` : ""}`;
    wireGo(sr);
    sr.querySelectorAll<HTMLElement>("[data-go],[data-page]").forEach((b) => b.addEventListener("click", () => addRecent(term), { capture: true }));
  };
  let t = 0;
  q.oninput = () => { clearTimeout(t); t = window.setTimeout(draw, 180); };
  q.value = initial;
  draw();
  setTimeout(() => q.focus(), 250);
}

// ---------- ورد الختمة، قائمة الأوراد، قائمة المزايا ----------
/** a page of the khatma was recited to its end (most of it heard) */
function khatmReached(p: number) {
  const k = loadKhatm();
  const keys = mushaf.pageWordKeys(p);
  if (!k.enabled || p !== k.pos || keys.filter((x) => mushaf.said.has(x)).length < 0.6 * keys.length) return;
  const before = khatmDay(khatmToday(k)).met;
  const r = khatmPass(k, p);
  if (r) syncReminder();
  if (r === "khatm") toast(`<b>ختمت القرآن</b><br><small>هذه ختمتك رقم ${arNum(k.done)}، وتبدأ الختمة التالية من الفاتحة</small>`, "", 6000);
  else if (r && !before && khatmDay(k).met) toast("أتممت ورد الختمة لليوم، بارك الله فيك ✓", "", 3000);
}
function khatmGo(k = khatmToday(loadKhatm())) {
  closeSheet();
  mushaf.go(k.pos, false);
  // the engine knows where the reading picks up: from this page to the end of its surah
  setTimeout(() => startLive(passageFrom(pageRange(k.pos)[0])), 300);
}
function khatmSheet() {
  const k = khatmToday(loadKhatm());
  if (!k.enabled) return khatmSetup();
  const d = khatmDay(k);
  const pct = Math.round((d.read / d.goal) * 100);
  const all = Math.round(((k.pos - 1) / TOTAL_PAGES) * 100);
  openSheet("ورد الختمة", `
    <div class="ring-row"><svg viewBox="0 0 54 54"><circle class="rb" cx="27" cy="27" r="22"/><circle class="rf" cx="27" cy="27" r="22" pathLength="100" stroke-dasharray="${pct} 100"/></svg>
      <span><b>${d.met ? "أتممت ورد اليوم ✓" : `ورد اليوم: ${arNum(d.read)} من ${arNum(d.goal)} صفحة`}</b><small>من صفحة ${arNum(d.from)} إلى ${arNum(d.to)} · ${pageLabel(d.from)}</small></span></div>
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
  document.getElementById("kh-all")?.addEventListener("click", () => confirmDone("khatm", "ورد الختمة", khatmSheet));
  $("kh-mark").onclick = () => {
    const kk = loadKhatm(), before = localStorage.getItem("tasmee.khatm"), pg = kk.pos;
    const r = khatmPass(kk, kk.pos);
    syncReminder();
    khatmSheet();
    if (r === "khatm") toast(`<b>ختمت القرآن</b>`, "", 5000);
    else if (before) undoToast(`حُسبت صفحة ${arNum(pg)}`, () => { localStorage.setItem("tasmee.khatm", before); syncReminder(); if ($("sheet-title").textContent === "ورد الختمة" && !$("sheet").hidden) khatmSheet(); });
  };
  // a page counted by mistake (by hand or by the mic) is taken back, down to where today's reading started
  document.getElementById("kh-back")?.addEventListener("click", () => { const kk = khatmToday(loadKhatm()); if (kk.pos > kk.dayStart) { kk.pos--; saveKhatm(kk); syncReminder(); } khatmSheet(); });
  $("kh-edit").onclick = () => khatmSetup(true);
}
function khatmSetup(edit = false) {
  const cur = loadKhatm();
  let per = edit ? cur.perDay : 20;
  // «أختم خلال»: the pages shared out over that many days (20 a day for thirty days, 21 on the last four)
  let days = edit ? cur.days ?? 0 : 30;
  let from = edit ? cur.pos : 1;
  const DAYS = [7, 10, 15, 20, 30, 60];
  const body = openSheet(edit ? "إعدادات الختمة" : "ورد الختمة", `
    ${edit ? "" : `<p class="note">حدّد كم تقرأ كل يوم، ويتابع التطبيق تلاوتك صفحة صفحة حتى تختم، ثم يبدأ ختمة جديدة.</p>`}
    <div class="set"><span>أختم خلال<small>يحسب عدد الصفحات اليومية</small></span><div class="seg" id="kh-days">${DAYS.map((n) => `<button data-v="${n}">${arNum(n)}</button>`).join("")}</div></div>
    <div class="set"><span>صفحات يومياً</span><div class="stepper"><button data-st="-1" aria-label="أنقص الصفحات">−</button><output id="kh-per"></output><button data-st="1" aria-label="زد الصفحات">+</button></div></div>
    <div class="set"><span>${edit ? "الصفحة التالية" : "تبدأ من صفحة"}<small id="kh-from-su"></small></span><input class="sel pg-in" id="kh-from" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" value="${from}" aria-label="صفحة البداية"></div>
    <p class="note" id="kh-sum"></p>
    <div class="btns"><button class="btn primary wide" id="kh-save">${edit ? "حفظ التعديل" : "ابدأ الختمة"}</button>
    ${edit ? `<button class="btn wide" id="kh-del" style="color:var(--carmine)">إيقاف الورد</button>` : ""}</div>`, { tall: true, back: edit ? khatmSheet : hifzHub });
  const draw = () => {
    from = Math.round(Number($<HTMLInputElement>("kh-from").value));
    const ok = from >= 1 && from <= TOTAL_PAGES;
    $("kh-per").textContent = arNum(per);
    $("kh-from-su").textContent = ok ? surahName(surahOfPage(from)) : "من ١ إلى ٦٠٤";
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
    if (!(from >= 1 && from <= TOTAL_PAGES)) return toast("اكتب رقم صفحة من ١ إلى ٦٠٤");
    if (edit) { const k = loadKhatm(); const moved = k.pos !== from; k.perDay = per; k.days = days || undefined; k.pos = from; if (moved) k.dayStart = from; saveKhatm(k); }
    else { startKhatm(per, from, days); toast("بدأت الختمة"); }
    syncReminder();
    khatmSheet();
  };
  const del = document.getElementById("kh-del");
  if (del) del.onclick = async () => {
    if (!(await ask("إيقاف ورد الختمة", "يتوقف ورد الختمة وتُحذف إعداداته وموضعك فيها.", "أوقف الورد", { danger: true }))) return;
    saveKhatm({ ...loadKhatm(), enabled: false }); syncReminder(); hifzHub();
  };
  draw();
}

/** الأوراد: today's two wirds as cards (what is left, and one button to start), then the tools as small tiles */
function hifzHub() {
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
function addWird() {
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
function lastRecited() {
  for (let i = state.sessions.length - 1; i >= 0; i--) if (state.sessions[i].ayahs.length) return Math.max(...state.sessions[i].ayahs);
  return 0;
}
function wireFeatureRows(body: HTMLElement) {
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
    else if (f === "resume" && last) { closeSheet(); const nx = Math.min(6236, last + 1); resumeAt = nx; mushaf.go(pageOf(nx)); setTimeout(() => mushaf.flash(nx), 350); }
  }));
}

/**
 * اختبرني: a random ayah from what is memorized (or, with no plan, from what was recited before). The page is hidden,
 * its first words are shown, and the microphone starts: the reciter carries on from there.
 */
const quizAsked: number[] = [];
/** what اختبرني asks now, and a word on why (see quiz.ts) */
function quizPick(pages: number[]): { id: number; why: string } {
  const weak = new Map<number, number[]>(); // page → the ayahs with a weak word
  for (const k of Object.keys(state.wscore ?? {})) {
    const [su, a] = k.split(":").map(Number), id = ayahId(su, a);
    if (!ayahAt(id)) continue;
    const pg = pageOf(id);
    if (!weak.has(pg)) weak.set(pg, []);
    if (!weak.get(pg)!.includes(id)) weak.get(pg)!.push(id);
  }
  // when each page was last recited to the microphone, or ticked as reviewed in the wird
  const last = new Map<number, number>();
  const seen = (pg: number, t: number) => { if ((last.get(pg) ?? 0) < t) last.set(pg, t); };
  for (const se of state.sessions) for (const a of se.ayahs) seen(pageOf(a), se.start);
  for (const [pg, t] of Object.entries(loadPlan().lastRev)) seen(Number(pg), Number(t) || 0);
  const q = pickQuiz({ pages, weak, last, range: pageRange, asked: quizAsked, now: Date.now() });
  quizAsked.push(q.id); if (quizAsked.length > 12) quizAsked.shift();
  const why = q.why === "ayah" ? "آية أخطأت فيها من قبل" : q.why === "page" ? "صفحة فيها خطأ سابق" : q.why === "old" ? `لم تتلُ هذه الصفحة منذ ${plural(q.days, "يوم", "يومين", "أيام", "يوماً")}` : "";
  return { id: q.id, why };
}
/** القيود: the quiz that follows الجوار and المراجعة. Questions from today's review pages; each is recited from
 * memory for about `qlen` lines; passed when the mistakes in all of them are within the limit. */
type ExamPart = { from: number; keys: string[]; end: { id: number; w: number }; page: number; say: string; to: string; ctx?: string };
/** A recital from memory, judged: one part (a page's تسميع) or several (a quiz's questions). The mushaf is hidden; the
 * line at the top says where to begin; each part ends at its last word; and a window at the end shows the mistakes,
 * lets them be corrected, and gives the verdict. */
type Exam = { title: string; kind: TakeKind; max: number; parts: ExamPart[]; i: number; errs: string[]; done: (pass: boolean, pages: number[]) => void;
  /** a quiz: the reciter is not told the surah nor where the question ends, and what he finished of it is kept (under `id`) */
  quiz?: boolean; id?: string;
  /** each part's take: its mistakes, and where they were recorded (to take a false one back out) */
  takes?: { keys: Set<string>; rec: Set<string>; sid?: string; before?: Record<string, number> }[] };
let exam: Exam | null = null;
/** «اختبرني» is on: like a quiz, the place is not named */
let meQuiz = false;
let meCue = "";
const hidePlace = () => !!exam?.quiz || meQuiz;
let examEndT = 0;
/** what the engine is told a part is: as the wird's reading does, only when the part is inside one surah and starts
 *  at an ayah's first word (else it finds the place by itself) */
function examPassage(pt: ExamPart): Passage | null {
  const [fs, , fw] = pt.keys[0].split(":").map(Number), [ls] = pt.keys[pt.keys.length - 1].split(":").map(Number);
  return fs === ls && fw === 1 ? passageFrom(pt.from) : null;
}
/** a question's length, in quarters of a page */
function qlenName(q: number): string {
  const whole = Math.floor(q / 4), part = ["", "ربع", "نصف", "ثلاثة أرباع"][q % 4];
  if (!whole) return `${part} صفحة`;
  const w = whole === 1 ? "صفحة" : whole === 2 ? "صفحتان" : `${arNum(whole)} صفحات`;
  return part ? `${w} و${part}` : whole === 1 ? "صفحة كاملة" : w;
}
/** A quiz question is asked as an examiner asks it: the ayah's opening words, enough of them to be found nowhere else
 *  in the Quran, and no surah named. An ayah that is repeated (or opens another one) is given with what comes before
 *  it (`ctx`), or, at the head of a surah, with the opening of what follows it. */
let ayNorm: string[] = [];
function quizPrompt(id: number): { say: string; ctx?: string } {
  if (!ayNorm.length) for (let i = 1; i <= 6236; i++) ayNorm.push(ayahAt(i).w.map((w) => normalize(w)).join(" ") + " ");
  const ay = ayahAt(id), nw = ay.w.map((w) => normalize(w));
  const others = (pre: string) => { const out: number[] = []; for (let j = 1; j <= 6236; j++) if (j !== id && ayNorm[j - 1].startsWith(pre)) out.push(j); return out; };
  for (let k = Math.min(3, nw.length); k <= nw.length; k++) if (!others(nw.slice(0, k).join(" ") + " ").length) return { say: ay.w.slice(0, k).join(" ") + (k < nw.length ? "…" : "") };
  let same = others(ayNorm[id - 1]);
  const tail = (x: number) => { const w = ayahAt(x).w; return (w.length > 8 ? "… " : "") + w.slice(-8).join(" "); };
  if (ay.a > 1) {
    // what comes before it tells it apart
    const ctx: string[] = [];
    for (let c = 1; c <= 3 && same.length && ayahAt(id - c)?.s === ay.s; c++) {
      ctx.unshift(tail(id - c));
      same = same.filter((j) => j - c >= 1 && ayNorm[j - c - 1] === ayNorm[id - c - 1]);
    }
    return { say: ay.w.join(" "), ctx: ctx.join(" ۝ ") };
  }
  // the first ayah of its surah (الٓمٓ، حمٓ): told apart by how what follows it opens, an ayah after an ayah
  const out = [ay.w.join(" ")];
  for (let m = 1; m <= 4 && same.length; m++) {
    const nx = ayahAt(id + m);
    if (!nx || nx.s !== ay.s) break;
    const nn = nx.w.map((w) => normalize(w));
    let k = Math.min(3, nn.length);
    const left = (kk: number) => same.filter((j) => j + m <= 6236 && ayNorm[j + m - 1].startsWith(nn.slice(0, kk).join(" ") + " "));
    while (k < nn.length && left(k).length) k++;
    same = left(k);
    out.push(nx.w.slice(0, k).join(" ") + (k < nn.length ? "…" : ""));
  }
  return { say: out.join(" ۝ ") };
}
function quizPart(keys: string[], page: number): ExamPart {
  const pt = partOf(keys, page, "");
  return { ...pt, ...quizPrompt(pt.from) };
}
/** quizzes left in their middle today, each under its own name (الجوار، المراجعة، التثبيت) */
const RUN_KEY = "tasmee.quizrun";
type Run = { i: number; errs: string[]; parts: { keys: string[]; page: number }[] };
function runs(): Record<string, Run> {
  try { const v = JSON.parse(localStorage.getItem(RUN_KEY) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? v : {}; } catch { return {}; }
}
function runSave(id: string, r: Run | null) {
  const all = runs(), day = `:${todayKey()}`;
  for (const k of Object.keys(all)) if (!k.endsWith(day) || !Array.isArray(all[k]?.parts)) delete all[k]; // (other days' are over)
  if (r) all[id] = r; else delete all[id];
  try { if (Object.keys(all).length) localStorage.setItem(RUN_KEY, JSON.stringify(all)); else localStorage.removeItem(RUN_KEY); } catch {}
}
function partOf(keys: string[], page: number, to: string): ExamPart {
  const [fs, fa] = keys[0].split(":").map(Number), [ls, la, lw] = keys[keys.length - 1].split(":").map(Number);
  return { from: ayahId(fs, fa), keys, end: { id: ayahId(ls, la), w: lw }, page, say: keys.slice(0, 3).map((k) => { const [s2, a2, w2] = k.split(":").map(Number); return ayahAt(ayahId(s2, a2)).w[w2 - 1]; }).join(" "), to };
}
/** a page sent back by a failed recital is read with the mushaf first; the reader may say it was */
async function reviewedFirst(pages: number[], clear: () => void): Promise<boolean> {
  if (!pages.length) return true;
  const yes = await ask("راجعت الموضع؟", `أخطاؤك في المرة السابقة تجاوزت الحد. راجع ${pages.length > 1 ? "الصفحات" : "صفحة"} <strong>${pages.map(arNum).join("، ")}</strong> من المصحف قبل أن تعيد.`, "راجعتها، ابدأ", { no: "سأراجعها أولاً" });
  if (yes) clear();
  return yes;
}
async function examRun(e: Exam) {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  // a quiz left in its middle: go on with it, or drop it (a question gone badly) and start a new one
  try {
    const sv = e.quiz && e.id ? runs()[e.id] : null;
    if (sv && sv.i > 0 && sv.i < sv.parts.length) {
      const n = Array.isArray(sv.errs) ? sv.errs.length : 0;
      if (await ask("اختبار لم يكتمل", `وصلت في ${e.title} إلى السؤال ${arNum(sv.i + 1)} من ${arNum(sv.parts.length)}${n ? `، وعليك ${plural(n, "خطأ واحد", "خطآن", "أخطاء", "خطأً")}` : ""}. تكمله، أم تمسحه وتبدأ اختباراً جديداً؟`, "اختبار جديد", { no: "أكمله", danger: true })) runSave(e.id!, null);
      if (live || starting) return;
    }
  } catch {}
  if (e.quiz && e.id) {
    // a quiz left in its middle goes on from the question after the last one finished, with its mistakes so far
    try {
      const sv = runs()[e.id];
      if (sv && sv.i > 0 && sv.i < sv.parts.length && sv.parts.every((x) => Array.isArray(x.keys) && x.keys.length)) {
        e.parts = sv.parts.map((x) => quizPart(x.keys, x.page)); e.i = sv.i; e.errs = Array.isArray(sv.errs) ? sv.errs : [];
        toast(`تكمل ${e.title} من السؤال ${arNum(e.i + 1)} من ${arNum(e.parts.length)}`, "", 3600);
      }
    } catch {}
  }
  exam = e;
  document.body.classList.toggle("quizzing", !!e.quiz);
  closeSheet();
  examAsk();
}
function examAsk() {
  const e = exam; if (!e) return;
  const pt = e.parts[e.i];
  autoVeil();
  pt.keys.forEach((k) => { mushaf.setMark(k, null); baseMarks.delete(k); });
  mushaf.unsay(pt.keys);
  mushaf.go(pt.page, false);
  nextKind = e.kind;
  startLive(examPassage(pt), true, true).then(() => { if (live && exam === e) { blindDirty(); syncSeg(); } else if (exam === e) { exam = null; unVeil(); } });
}
/** the part's last word was reached: the take is ended, its mistakes are kept, then the next part, or the result */
async function examStep() {
  const e = exam; if (!e || goingOn || !live) return;
  const pt = e.parts[e.i];
  goingOn = true; // (a quiet stop: no summary, the mushaf stays hidden)
  if (settings.vibrate) navigator.vibrate?.([40, 60, 40]);
  await stopLive();
  if (exam !== e) return;
  // counted once the engine has settled its last words: what it confirms at the end is in the take's record
  const inPart = new Set(pt.keys);
  const rec = (pending?.mistakes ?? []).map((m) => wkey(m.s, m.a, m.w)).filter((k) => inPart.has(k));
  const errs = [...new Set([...rec, ...takeKeys((k) => inPart.has(k))])];
  e.errs = [...new Set([...e.errs, ...errs])];
  (e.takes ??= []).push({ keys: new Set(errs), rec: new Set(rec), sid: pending?.sid, before: pending?.before });
  e.i++;
  if (e.i >= e.parts.length) return examResult(e);
  if (e.quiz && e.id) runSave(e.id, { i: e.i, errs: e.errs, parts: e.parts.map((x) => ({ keys: x.keys, page: x.page })) });
  const same = e.parts[e.i].from === pt.from; // (a quiz of one short stretch asks the same place again)
  ask(`حسبك ✓ انتهيت من السؤال ${arNum(e.i)} من ${arNum(e.parts.length)}`, `أخطاؤك إلى الآن: <strong>${arNum(e.errs.length)}</strong>، والحد ${arNum(e.max)}. ${same ? "السؤال التالي من الموضع نفسه" : "السؤال التالي من موضع آخر"}، ومكان بدايته يظهر أعلى الشاشة.`, "السؤال التالي", { no: "أوقف الاختبار" }).then((yes) => {
    if (exam !== e) return;
    if (!yes) { exam = null; unVeil(); toast(e.id ? `أُوقف الاختبار. ما أنهيته محفوظ، وتكمل من السؤال ${arNum(e.i + 1)} متى رجعت` : "أُوقف الاختبار، ولم يُحسب", "", 4200); return; }
    const go = () => (stopping ? setTimeout(go, 300) : exam === e ? examAsk() : undefined);
    go();
  });
}
/** The end: the mistakes, each removable (a false one), others the app missed added, and the verdict following them. */
function examResult(e: Exam) {
  exam = null; unVeil();
  const errs = new Set(e.errs);
  let more = 0;
  askClose?.(false);
  const ov = document.createElement("div");
  ov.id = "ask";
  const word = (k: string) => { const [s2, a2, w2] = k.split(":").map(Number); return { t: ayahAt(ayahId(s2, a2)).w[w2 - 1] ?? "", at: `${surahName(s2)} ${arNum(a2)}` }; };
  const draw = () => {
    const n = errs.size + more, pass = n <= e.max;
    ov.innerHTML = `<div class="ask-card exres" role="alertdialog" aria-modal="true"><b>${e.quiz ? "حسبك · " : ""}انتهى ${e.title}</b>
      <p class="ex-v ${pass ? "ok" : "bad"}">${pass ? "اجتزت ✓" : "لم تجتز"}</p>
      <p>الأخطاء <strong>${arNum(n)}</strong> · الحد ${arNum(e.max)}</p>
      ${errs.size ? `<ul class="ex-errs">${[...errs].map((k) => { const w = word(k); return `<li><span class="qtxt">${esc(w.t)}</span><small>${w.at}</small><button class="dl-btn" data-x="${k}" aria-label="ليس خطأً">${ICON.x}</button></li>`; }).join("")}</ul>` : `<p class="note">لم يسجّل التطبيق أخطاء.</p>`}
      <div class="set"><span>أخطاء لم ينتبه لها التطبيق</span><div class="stepper"><button data-m="-1" aria-label="أنقص">−</button><output>${arNum(more)}</output><button data-m="1" aria-label="زد">+</button></div></div>
      <p class="note">صحّح قبل الاعتماد: احذف ما ليس خطأً بعلامة ✕، وزد ما فات التطبيق. النتيجة تتبع العدد.</p>
      <div class="btns"><button class="btn primary" data-ok>اعتمد النتيجة</button></div></div>`;
  };
  // «ليس خطأً»: out of the take that recorded it too, so the history, the colours and the weak words follow the result
  const notMistake = (k: string) => {
    const [s2, a2, w2] = k.split(":").map(Number);
    if (pending?.mistakes.some((m) => wkey(m.s, m.a, m.w) === k)) return dismissMistake(k); // (the last part's take)
    const t = e.takes?.find((x) => x.rec.has(k));
    if (t?.sid) forgetTakeMistake(t.sid, s2, a2, w2, t.before?.[k] ?? 0);
    mushaf.setMark(k, null); extra.delete(k);
    mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
  };
  const fin = () => {
    if (askClose !== fin) return;
    askClose = null; ov.remove();
    if (e.id) runSave(e.id, null);
    const pass = errs.size + more <= e.max;
    const pages = [...new Set([...errs].map((k) => { const [s2, a2] = k.split(":").map(Number); return pageOf(ayahId(s2, a2)); }))];
    e.done(pass, pass ? [] : pages.length ? pages : [...new Set(e.parts.map((x) => x.page))]);
  };
  askClose = fin;
  ov.addEventListener("click", (ev) => {
    const b = (ev.target as HTMLElement).closest<HTMLElement>("[data-x],[data-m],[data-ok]");
    if (!b) return;
    if (b.dataset.ok !== undefined) return fin();
    if (b.dataset.x) { errs.delete(b.dataset.x); notMistake(b.dataset.x); }
    if (b.dataset.m) more = Math.max(0, Math.min(50, more + Number(b.dataset.m)));
    draw();
  });
  draw();
  document.body.appendChild(ov);
}
/** التسميع of a page of the memorization wird: today's new page (after its repetitions), or one of الجوار or المراجعة */
async function tasmeePage(p: number) {
  const plan = ensureDay(loadPlan());
  if (!plan.day || !needTest(plan, p)) return hifzSheet();
  if (!(await reviewedFirst(mustRead(plan).filter((x) => x === p), () => setMustRead(plan, [p], false)))) return;
  const isNew = plan.day.newPages.includes(p), role = isNew ? "new" : (roleOf(plan, p) as "near" | "far");
  const seg = isNew ? wirdSegment(p) : null;
  examRun({ title: `تسميع ${seg ? `${halfName(seg.half)} من ` : ""}صفحة ${arNum(p)}`, kind: "hifz", max: testMax(plan, role), i: 0, errs: [],
    parts: [partOf(seg ? seg.keys : mushaf.pageWordKeys(p), p, seg ? "إلى آخر النصف" : "إلى آخر الصفحة")],
    done: (pass) => {
      const pl = ensureDay(loadPlan());
      if (pass) { const rel = markTested(pl, p); toast(`اجتزت تسميع صفحة ${arNum(p)} ✓${rel ? "<br>فُتح جديد اليوم" : ""}`, "", 3400); }
      else { setMustRead(pl, [p], true); toast(`لم تجتز تسميع صفحة ${arNum(p)}. راجعها من المصحف ثم أعد التسميع. ما أنجزته من القراءة باقٍ`, "", 5200); }
      syncReminder(); hifzSheet();
      // (the next page of the same part, when its turn has come: one tap instead of going back to look for it)
      const nx = pass && pl.day ? (isNew ? pl.day.newPages : tasmeeOf(pl, role as "near" | "far").left).find((x) => x !== p && needTest(pl, x)) : undefined;
      if (nx !== undefined) ask(`اجتزت تسميع صفحة ${arNum(p)} ✓`, `التالية: تسميع صفحة <strong>${arNum(nx)}</strong> (${pageLabel(nx)}). تبدأ الآن؟`, "ابدأ", { no: "لاحقاً" }).then((yes) => { if (yes) tasmeePage(nx); });
    } });
}
/** `n` questions from these pages, each from a different page while there are any: whole ayahs from a picked place,
 * `len` quarters of a page (running on into the next page when longer than what is left) */
function quizParts(pages: number[], n: number, len: number): ExamPart[] {
  const used: number[] = [], parts: ExamPart[] = [], mine = new Set(pages);
  const wordsOf = (a: number, b: number) => { let c = 0; for (let x = a; x <= b; x++) c += ayahAt(x).w.length; return c; };
  for (let i = 0; i < n; i++) {
    const fresh = pages.filter((x) => !used.includes(x));
    const { id } = quizPick(fresh.length ? fresh : pages);
    const pg = pageOf(id), [first, pgEnd] = pageRange(pg);
    const want = Math.max(6, Math.round((wordsOf(first, pgEnd) * len) / 4));
    // A question stays inside the quiz's own pages: it runs on into the next page only when that page is one of
    // them, and when too little is left after the picked ayah it starts earlier instead (back to the start of the
    // stretch of these pages at most).
    let lastPg = pg; while (lastPg < TOTAL_PAGES && mine.has(lastPg + 1) && lastPg - pg < Math.ceil(len / 4)) lastPg++;
    const last = pageRange(lastPg)[1];
    let firstPg = pg; while (firstPg > 1 && mine.has(firstPg - 1) && pg - firstPg < Math.ceil(len / 4)) firstPg--;
    const floor = pageRange(firstPg)[0];
    let start = id; while (start > floor && wordsOf(start, last) < want) start--;
    const keys: string[] = [];
    let at = start;
    for (; at <= last && keys.length < want; at++) { const a = ayahAt(at); a.w.forEach((_, j) => keys.push(wkey(a.s, a.a, j + 1))); }
    used.push(pg); if (pageOf(start) !== pg) used.push(pageOf(start));
    parts.push(quizPart(keys, pageOf(start)));
  }
  return parts;
}
/** القيود: the quiz that follows الجوار or المراجعة. Questions from today's pages of it, each from a different page
 * while there are any, each recited from memory for its length. */
async function revQuiz(role: "near" | "far") {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  const plan = ensureDay(loadPlan());
  if (!plan.day || !plan.test) return;
  const name = role === "near" ? "الجوار" : "المراجعة";
  if (!readDone(plan, role)) return toast(`أتمّ قراءة ${name} أولاً، ثم يأتي اختبارها`, "", 3200);
  const pages = role === "near" ? nearPages(plan) : plan.day.farPages;
  if (!pages.length) return;
  const owed = mustRead(plan).filter((x) => pages.includes(x));
  if (!(await reviewedFirst(owed, () => setMustRead(plan, owed, false)))) return;
  const sz = quizSize(plan, role), parts = quizParts(pages, sz.n, sz.len);
  examRun({ title: `اختبار ${name}`, quiz: true, id: `hifz:${role}:${plan.day.key}`, kind: "hifz", max: testMax(plan, role, true), i: 0, errs: [], parts,
    done: (pass, bad) => {
      const pl = ensureDay(loadPlan());
      if (pass) { const rel = quizPassed(pl, role); toast(`<b>اجتزت اختبار ${name} ✓</b>${rel ? "<br>فُتح جديد اليوم" : ""}`, "", 4200); }
      else { setMustRead(pl, bad, true); toast(`لم تجتز اختبار ${name}. راجع من المصحف: ${bad.length > 1 ? "الصفحات" : "صفحة"} ${bad.map(arNum).join("، ")}، ثم أعد الاختبار. مراجعتك باقية`, "", 6000); }
      syncReminder(); hifzSheet();
    } });
}
/** what is recited from memory next in today's wird, once its reading is done */
function nextExam(plan: ReturnType<typeof loadPlan>): (() => void) | null {
  const d = plan.day!;
  const nw = d.newPages.find((p) => needTest(plan, p));
  if (nw) return () => tasmeePage(nw);
  for (const r of ["near", "far"] as const) {
    const t = tasmeeOf(plan, r).left.find((p) => needTest(plan, p));
    if (t) return () => tasmeePage(t);
    if (hasQuiz(plan, r) && !quizOk(plan, r) && readDone(plan, r)) return () => revQuiz(r);
  }
  return null;
}
// (for the tests)
(window as unknown as Record<string, unknown>).quizNow = () => exam && { keys: exam.parts[exam.i]?.keys, i: exam.i };
(window as unknown as Record<string, unknown>).markOwn = (k: string) => markOwnMistake(k);
(window as unknown as Record<string, unknown>).quizPromptOf = (su: number, a: number) => quizPrompt(ayahId(su, a));
(window as unknown as Record<string, unknown>).pageKeys = (pg: number) => mushaf.pageWordKeys(pg);
function quizMe() {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  const plan = loadPlan();
  let pages = plan.memorized;
  if (!pages.length) pages = [...new Set(state.covered.map(pageOf))];
  if (!pages.length) return toast("احفظ أو اتلُ شيئاً أولاً، ثم أختبرك فيه");
  const { id, why } = quizPick(pages);
  const pg = pageOf(id);
  const ay = ayahAt(id);
  const q = quizPrompt(id);
  const shown = ay.w.slice(0, Math.min(3, ay.w.length)).map((_, i) => wkey(ay.s, ay.a, i + 1));
  closeSheet();
  // as in the wird's quizzes: no mushaf at all, and the surah is not named
  meQuiz = true;
  autoVeil();
  mushaf.go(pg, false);
  meCue = `<b>اختبرني</b><span>${q.ctx ? `بعد قوله: «<span class="qtxt">${esc(q.ctx)}</span>»<br>` : ""}ابدأ من: «<span class="qtxt">${esc(q.say)}</span>» وأكمل</span><small>غيباً · أوقف المايك متى شئت</small>`;
  if (why) toast(why, "", 3200);
  nextKind = "quiz";
  startLive(passageFrom(id), true).then(() => { if (live) { mushaf.markHint(shown); blindDirty(); } else { meQuiz = false; unVeil(); } });
}

/** a date or time in Arabic. The formatters are kept: making one for every line was what made «السجل» slow to open */
const whenFmt = new Map<string, Intl.DateTimeFormat>();
function fmtWhen(t: number, o: Intl.DateTimeFormatOptions): string {
  const k = (usesLatinDigits() ? "l" : "a") + JSON.stringify(o);
  let f = whenFmt.get(k);
  if (!f) whenFmt.set(k, (f = new Intl.DateTimeFormat(usesLatinDigits() ? "ar-AE-u-nu-latn" : "ar-AE-u-nu-arab", o)));
  return f.format(t);
}
// the first formatter of each kind is the slow one (the Arabic date tables are loaded): made while the app is idle, not when «السجل» opens
(window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 3000)))(() => {
  for (const o of [{ weekday: "long", day: "numeric", month: "long" }, { hour: "numeric", minute: "2-digit" }, { weekday: "short" }] as Intl.DateTimeFormatOptions[]) fmtWhen(0, o);
});
const KIND_AR: Record<TakeKind, string> = { tasmee: "تسميع", read: "قراءة", hifz: "ورد الحفظ", thabit: "ورد التثبيت", quiz: "اختبرني" };
/** السجل: every take, newest first, by day: what was read, for how long, and its mistakes */
function historyView(shown = 40, open: string | null = null): HTMLElement {
  const every = state.sessions; // read once: each reading parses the whole record
  const st = stats(every);
  const all = every.filter((s) => s.ms > 0).sort((a, b) => b.start - a.start);
  const weekAgo = Date.now() - 7 * 86400000;
  const weekMin = all.filter((s) => s.start >= weekAgo).reduce((n, s) => n + s.ms, 0) / 60000;
  const dayName = (t: number) => {
    const k = todayKey(t), now = Date.now();
    if (k === todayKey(now)) return "اليوم";
    if (k === todayKey(now - 86400000)) return "أمس";
    return fmtWhen(t, { weekday: "long", day: "numeric", month: "long" });
  };
  const time = (t: number) => fmtWhen(t, { hour: "numeric", minute: "2-digit" });
  let html = "", lastDay = "";
  for (const s of all.slice(0, shown)) {
    const d = dayName(s.start);
    if (d !== lastDay) { html += `<h3 class="hs-day">${d}</h3>`; lastDay = d; }
    const pages = new Set(s.ayahs.map(pageOf)).size;
    const kind = s.kind ? KIND_AR[s.kind] : "تلاوة";
    const errs = s.mistakes.length;
    const isOpen = open === s.id;
    html += `<div class="hs ${isOpen ? "open" : ""}"><button class="hs-head" data-hs="${s.id}" aria-expanded="${isOpen}">
      <span class="hs-top"><b>${rangeText(s.ayahs)}</b><span class="hs-kind k-${s.kind ?? "old"}">${kind}</span></span>
      <small>${time(s.start)} · ${fmtDur(s.ms)} · ${pagesN(pages)} · ${s.kind === "read" ? "بلا تصحيح" : errs ? `<em>${plural(errs, "خطأ واحد", "خطآن", "أخطاء", "خطأً")}</em>` : "بلا أخطاء"}</small></button>
      ${isOpen ? `<div class="hs-body">
        <p class="meta-line">${plural(s.ayahs.length, "آية واحدة", "آيتان", "آيات", "آية")}${s.passes ? ` · ${s.passes === 1 ? "صفحة أتممتها للورد" : `${plural(s.passes, "", "صفحتان", "صفحات", "صفحة")} أتممتها للورد`}` : ""}${s.hints ? ` · فُتح عليك ${timesN(s.hints)}` : ""}</p>
        ${errs ? `<ul class="list">${s.mistakes.map((m) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? ""}</small></button></div></li>`).join("")}</ul>` : ""}
        <div class="hs-rec" data-rec="${s.start}"></div>
        <div class="btns"><button class="btn" data-go="${s.ayahs.length ? Math.min(...s.ayahs) : 1}">${ICON.book} اذهب إلى موضعها</button><button class="btn" data-share="${s.id}">${ICON.up} شارك</button><button class="btn" data-del="${s.id}" style="color:var(--carmine)">احذف من السجل</button></div>
      </div>` : ""}</div>`;
  }
  const body = openSheet("السجل", `
    <div class="hero-stats">
      <div><b>${arNum(st.streak)}</b><small>${st.streak === 1 ? "يوم" : "أيام"} متتالية</small></div>
      <div><b>${arNum(Math.round(weekMin))}</b><small>دقيقة هذا الأسبوع</small></div>
      <div><b>${arNum(all.length)}</b><small>تلاوة</small></div>
    </div>
    ${all.length ? weekReport(all) : ""}
    ${all.length ? html : `<p class="empty">لا تلاوات بعد. كل تلاوة بالمايك تُحفظ هنا بمدتها وما قرأته وأخطائها.</p>`}
    ${all.length > shown ? `<div class="btns"><button class="btn wide" id="hs-more">عرض المزيد</button></div>` : ""}`, { tall: true, back: hifzHub });
  wireGo(body);
  body.querySelectorAll<HTMLElement>("[data-hs]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.hs!, y = body.scrollTop; // (the sheet's own scroll: kept, not back to the top)
    historyView(shown, open === id ? null : id).scrollTop = y;
  }));
  body.querySelectorAll<HTMLElement>("[data-del]").forEach((b) => (b.onclick = () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "اضغط مرة أخرى للحذف"; return; }
    const y = body.scrollTop, back = snapshot(); deleteSession(b.dataset.del!); historyView(shown).scrollTop = y;
    undoToast("حُذفت من السجل", () => { back(); if ($("sheet-title").textContent === "السجل") historyView(shown, open).scrollTop = y; });
  }));
  body.querySelectorAll<HTMLElement>("[data-share]").forEach((b) => (b.onclick = () => { const r = state.sessions.find((x) => x.id === b.dataset.share); if (r) shareTake(r); }));
  // the open take's recording, to listen to (it goes with «شارك» too)
  body.querySelectorAll<HTMLElement>("[data-rec]").forEach(async (el) => {
    const blob = await getRec(Number(el.dataset.rec));
    if (!blob || !el.isConnected) return;
    const url = URL.createObjectURL(blob);
    el.innerHTML = `<small>تسجيل التلاوة</small><audio controls preload="metadata" src="${url}"></audio>`;
    const sh = el.parentElement?.querySelector<HTMLElement>("[data-share]");
    if (sh) sh.innerHTML = `${ICON.up} شارك مع التسجيل`;
  });
  document.getElementById("hs-more")?.addEventListener("click", () => { const y = body.scrollTop; historyView(shown + 40, open).scrollTop = y; });
  return body;
}

/** this week against the last: minutes a day, mistakes for each page read, and the pages most mistaken */
function weekReport(all: SessionRec[]): string {
  const D = 86400000, start = new Date(); start.setHours(0, 0, 0, 0);
  const days = Array.from({ length: 7 }, (_, i) => start.getTime() - (6 - i) * D);
  const mins = days.map((t) => all.filter((s) => s.start >= t && s.start < t + D).reduce((n, s) => n + s.ms, 0) / 60000);
  const max = Math.max(5, ...mins);
  const wk = (from: number, to: number) => {
    const ss = all.filter((s) => s.start >= from && s.start < to && s.kind !== "read");
    const pages = ss.reduce((n, s) => n + new Set(s.ayahs.map(pageOf)).size, 0);
    const errs = ss.reduce((n, s) => n + s.mistakes.length, 0);
    return { pages, errs, rate: pages ? errs / pages : 0, ss };
  };
  const now = wk(days[0], days[6] + D), before = wk(days[0] - 7 * D, days[0]);
  const trend = !now.pages || !before.pages ? "" : now.rate < before.rate * 0.85 ? `<em class="up">أقل من الأسبوع الماضي</em>` : now.rate > before.rate * 1.15 ? `<em class="down">أكثر من الأسبوع الماضي</em>` : "مثل الأسبوع الماضي";
  const byPage = new Map<number, number>();
  for (const s of now.ss) for (const m of s.mistakes) { const pg = pageOf(ayahId(m.s, m.a)); byPage.set(pg, (byPage.get(pg) ?? 0) + 1); }
  const top = [...byPage.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const dn = (t: number) => fmtWhen(t, { weekday: "short" });
  return `<div class="wk">
    <div class="wk-bars">${mins.map((m, i) => `<div class="wk-d"><i style="height:${Math.round((m / max) * 100)}%"></i><small>${i === 6 ? "اليوم" : dn(days[i])}</small></div>`).join("")}</div>
    ${now.pages ? `<p class="wk-l">أخطاؤك هذا الأسبوع: ${now.errs ? `${arNum(Math.round(now.rate * 10) / 10)} لكل صفحة` : "لا أخطاء"}${trend ? ` · ${trend}` : ""}</p>` : ""}
    ${top.length ? `<p class="wk-l">أكثر الصفحات أخطاءً: ${top.map(([pg, n]) => `<button class="linkbtn" data-page="${pg}">صفحة ${arNum(pg)} (${arNum(n)})</button>`).join(" ")}</p>` : ""}
  </div>`;
}
/** a take's summary sent on (to a teacher, say): what was read, for how long, and its mistakes */
async function shareTake(s: SessionRec) {
  const kind = s.kind ? KIND_AR[s.kind] : "تلاوة";
  const when = fmtWhen(s.start, { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit" });
  const lines = [`${kind} · ${when}`, rangeText(s.ayahs), `المدة: ${fmtDur(s.ms)} · ${pagesN(new Set(s.ayahs.map(pageOf)).size)}`];
  if (s.kind !== "read") lines.push(s.mistakes.length ? `الأخطاء (${arNum(s.mistakes.length)}):` : "بلا أخطاء");
  for (const m of s.mistakes) lines.push(`• ${m.text} — ${surahName(m.s)} ${arNum(m.a)}${CLASS_AR[m.cls] ? ` (${CLASS_AR[m.cls]})` : ""}`);
  lines.push("", "من تطبيق تلاوة");
  const text = lines.join("\n");
  const sh = shell();
  const rec = await getRec(s.start);
  if (rec) {
    const name = `tilawa-${new Date(s.start).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.wav`;
    if (sh?.shareFile) {
      // the file goes to the app in pieces (the bridge carries text), and the app shares it with the summary
      const b64 = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.readAsDataURL(rec); });
      const CH = 1 << 20;
      sh.fileBegin!(name);
      for (let i = 0; i < b64.length; i += CH) sh.fileChunk!(b64.slice(i, i + CH));
      return sh.shareFile(text, "audio/wav");
    }
    const file = new File([rec], name, { type: "audio/wav" });
    if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], text }).catch(() => {}); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click();
    toast("نُزّل التسجيل");
    return;
  }
  if (sh?.share) return sh.share(text);
  if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
  navigator.clipboard?.writeText(text).then(() => toast("نُسخ الملخص، الصقه حيث تريد")).catch(() => {});
}
/** every word mistaken today (in the takes already saved), once each, in the mushaf's order */
function todayMistakes(): Mistake[] {
  const key = todayKey(), by = new Map<string, Mistake>();
  for (const se of state.sessions) if (todayKey(se.start) === key) for (const m of se.mistakes) by.set(wkey(m.s, m.a, m.w), m);
  return [...by.values()].sort((x, y) => ayahId(x.s, x.a) - ayahId(y.s, y.a) || x.w - y.w);
}
function reviewView(tab: "weak" | "today" | "similar" = "weak") {
  const st = stats();
  const today = todayMistakes();
  const sims = Object.values(loadSimilar()).sort((x, y) => y.n - x.n || y.t - x.t);
  const seg = `<div class="seg wide" id="rv-tab"><button data-v="weak" class="${tab === "weak" ? "on" : ""}">الأكثر تكراراً</button><button data-v="today" class="${tab === "today" ? "on" : ""}">اليوم${today.length ? ` (${arNum(today.length)})` : ""}</button><button data-v="similar" class="${tab === "similar" ? "on" : ""}">المتشابهات${sims.length ? ` (${arNum(sims.length)})` : ""}</button></div>`;
  const ayLine = (id: number) => { const a = ayahAt(id); return `<button class="main" style="text-align:start" data-go="${id}"><span class="qtxt">${esc(a.w.slice(0, 7).join(" "))}${a.w.length > 7 ? "…" : ""}</span><small>${surahName(a.s)} · آية ${arNum(a.a)}</small></button>`; };
  const rows = tab === "similar"
    ? (sims.length
      ? `<p class="note">مواضع انتقلت فيها من آية إلى آية تشبهها. راجع الموضعين معاً حتى تفرّق بينهما.</p>
         ${sims.map((x) => `<div class="sim"><div class="sim-h"><small>${x.n > 1 ? `حصل ${timesN(x.n)}` : "حصل مرة"}</small><button class="dl-btn" data-unsim="${x.a}-${x.b}" aria-label="احذفه">${ICON.x}</button></div>
           <div class="sim-r"><span class="sim-l">الصواب</span>${ayLine(x.a)}</div><div class="sim-r"><span class="sim-l wrong">انتقلت إلى</span>${ayLine(x.b)}</div></div>`).join("")}`
      : `<p class="empty">لا متشابهات بعد. إذا انتقلت أثناء التسميع من آية إلى آية تشبهها، يُسجَّل الموضعان هنا.</p>`)
    : tab === "today"
    ? (today.length
      ? `<p class="note">ما أخطأت فيه اليوم. اضغط على الموضع لتذهب إليه وتعيد تلاوته.</p>
         <ul class="list">${today.map((m) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? ""}</small></button></div></li>`).join("")}</ul>`
      : `<p class="empty">لا أخطاء اليوم.</p>`)
    : st.weak.length
    ? `<p class="note">الكلمات التي أخطأت فيها أكثر من غيرها. اضغط على الموضع لتذهب إليه، وامسحه إذا أتقنته.</p>
       <ul class="list">${st.weak.map(({ m, n }) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? ""} · ${timesN(n)}</small></button><button class="dl-btn" data-forget="${m.s}:${m.a}:${m.w}" aria-label="مسح هذا الخطأ">${ICON.x}</button></div></li>`).join("")}</ul>
       <div class="btns"><button class="btn wide" id="forget-all" style="color:var(--carmine)">مسح كل الأخطاء</button></div>`
    : `<p class="empty">لا أخطاء للمراجعة. تظهر هنا الكلمات التي تتكرر أخطاؤك فيها بعد جلسات التلاوة.</p>`;
  const body = openSheet("أخطائي", seg + rows, { back: hifzHub });
  body.querySelectorAll<HTMLElement>("#rv-tab button").forEach((b) => (b.onclick = () => reviewView(b.dataset.v as "weak" | "today" | "similar")));
  body.querySelectorAll<HTMLElement>("[data-unsim]").forEach((b) => (b.onclick = () => {
    const all = loadSimilar(), k = b.dataset.unsim!, was = all[k];
    delete all[k]; localStorage.setItem(SIM_KEY, JSON.stringify(all)); reviewView("similar");
    undoToast("حُذف", () => { const a2 = loadSimilar(); a2[k] = was; localStorage.setItem(SIM_KEY, JSON.stringify(a2)); if ($("sheet-title").textContent === "أخطائي") reviewView("similar"); });
  }));
  wireGo(body);
  body.querySelectorAll<HTMLElement>("[data-forget]").forEach((b) => (b.onclick = () => {
    const [s0, a, w] = b.dataset.forget!.split(":").map(Number);
    const back = snapshot();
    dismissMistake(wkey(s0, a, w), "all");
    b.closest("li")?.remove();
    undoToast("مُسح الخطأ", () => { back(); if ($("sheet-title").textContent === "أخطائي") reviewView(tab); });
    if (!body.querySelector("[data-forget]")) reviewView(tab);
  }));
  const all = document.getElementById("forget-all");
  if (all) all.onclick = async () => {
    if (!(await ask("مسح كل الأخطاء", "تُمسح كل الأخطاء المسجّلة وألوانها من المصحف ومن السجل. التلاوات نفسها تبقى. لا يمكن التراجع.", "امسح الأخطاء", { danger: true }))) return;
    forgetAllMistakes(); [...mushaf.marks.keys()].forEach((k) => mushaf.setMark(k, null)); mushaf.setHeat(settings.heat ? state.wscore ?? {} : {}); reviewView();
  };
}

/** listening from an ayah: the reciter and how many times each ayah is repeated are chosen here, then it plays */
function listenSheet(id: number) {
  if (live || starting) return toast("أوقف التلاوة أولاً ثم استمع");
  const reps: [number, string][] = [[1, "مرة"], [3, "٣"], [5, "٥"], [10, "١٠"]];
  const body = openSheet("الاستماع", `
    <div class="set"><span>القارئ</span><select class="sel" id="rec">${RECITERS.map(([v, l]) => `<option value="${v}" ${v === settings.reciter ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="set"><span>تكرار كل آية</span><div class="seg" id="ls-rep">${reps.map(([v, l]) => `<button data-v="${v}" class="${v === settings.repeat ? "on" : ""}">${l}</button>`).join("")}</div></div>
    <div class="btns"><button class="btn primary wide" id="ls-go">${ICON.play} استمع من هذه الآية</button><button class="btn wide" id="ls-page">${ICON.headph} استمع لهذه الصفحة كلها</button></div>`, { back: () => ayahSheet(id) });
  $<HTMLSelectElement>("rec").onchange = (e) => { settings.reciter = (e.target as HTMLSelectElement).value; saveSettings(); };
  body.querySelectorAll<HTMLElement>("#ls-rep button").forEach((b) => (b.onclick = () => { settings.repeat = +b.dataset.v!; saveSettings(); repLabel(); body.querySelectorAll("#ls-rep button").forEach((x) => x.classList.toggle("on", x === b)); }));
  $("ls-go").onclick = () => { closeSheet(); player.play(id); };
  $("ls-page").onclick = () => { closeSheet(); const [from, to] = pageRange(pageOf(id)); player.play(from, to); };
}
/** the reader's bookmarks, newest first (the third tab of the index) */
function bookmarksHtml(): string {
  const b = state.bookmarks;
  return b.length
    ? `<ul class="list">${b.slice().reverse().map((id) => { const a = ayahAt(id); return `<li><button class="row" data-go="${id}"><span class="main"><span class="qtxt">${esc(a.w.slice(0, 7).join(" "))}${a.w.length > 7 ? "…" : ""}</span><small>${surahName(a.s)} · آية ${arNum(a.a)} · صفحة ${arNum(pageOf(id))}</small></span></button></li>`; }).join("")}</ul>`
    : `<p class="empty">لا علامات بعد. اضغط رمز العلامة أعلى الصفحة، أو اضغط على آية واختر «علامة مرجعية».</p>`;
}
function bookmarksView() { indexSheet("bm"); }

let unJob: (() => void) | null = null;
let dlBack: () => void = () => settingsSheet();
function downloadsView(back?: () => void) {
  if (back) dlBack = back;
  const body = openSheet("التحميلات", `
    <h3 style="margin-top:0">المصاحف</h3>
    <p class="note">المصاحف المطبوعة تُحمَّل صفحاتها عند فتحها، أو حمّلها كاملة لتقرأ بلا إنترنت.</p>
    <ul class="list" id="ms-list"></ul>
    <h3>التفاسير</h3>
    <p class="note">الميسر موجود في التطبيق. والبقية تُحمَّل سورةً سورة عند فتحها، أو حمّلها كاملة.</p>
    <ul class="list" id="tf-list"></ul>
    <h3>التلاوات</h3>
    <p class="note">حمّل تلاوة قارئ لتستمع إليها بلا إنترنت.</p>
    <div id="job"></div>
    <ul class="list">${RECITERS.map(([r, n]) => {
      const d = downloaded(r);
      return `<li><button class="row rec-row" data-rec="${r}"><span class="main"><b>${n}${r === settings.reciter ? ' <span class="pill ok">القارئ الحالي</span>' : ""}</b><small>${d.surahs.length >= 114 ? `محمّل كاملاً · ${fmtMB(d.bytes)}` : d.surahs.length ? `${arNum(d.surahs.length)} من ١١٤ سورة · ${fmtMB(d.bytes)} من ${fmtMB(reciterBytes(r))}` : `كاملاً قرابة ${fmtMB(reciterBytes(r))}`}</small></span>${ICON.down.replace("<svg", '<svg style="color:var(--frame)"')}</button></li>`;
    }).join("")}</ul>`, { back: dlBack, tall: true, onClose: () => { unJob?.(); unJob = null; } });
  drawJob();
  unJob?.(); unJob = onJob(drawJob);
  body.querySelectorAll<HTMLElement>("[data-rec]").forEach((b) => (b.onclick = () => reciterDownloads(b.dataset.rec!)));
  drawTafsirList();
  drawMushafList();
}

type DlJob = { done: number; sig: { cancelled: boolean }; err?: string };
const msJobs = new Map<string, DlJob>();
let msSeq = 0;
const loadingText = (done: number, total: number) => `جارٍ التحميل… ${arNum(Math.round((done / total) * 100))}٪`;
/** while something downloads only its line of text changes: rebuilding the list every moment would swallow a tap on «إيقاف» */
const setSub = (list: string, id: string, text: string) => { const el = document.querySelector<HTMLElement>(`#${list} [data-row="${id}"] small`); if (el) el.textContent = text; };
async function drawMushafList() {
  const my = ++msSeq;
  if (!document.getElementById("ms-list")) return;
  const rows = await Promise.all(MUSHAFS.filter((m) => !isBundled(m.id)).map(async (m) => {
    const have = await downloadedPages(m.id), j = msJobs.get(m.id);
    const sub = j ? (j.err ? esc(j.err) : loadingText(j.done, 604)) : have >= 604 ? "محمّل كاملاً" : have ? `${arNum(have)} من ٦٠٤ صفحة · ${m.size}` : m.size;
    const del = `<button class="linkbtn danger" data-msd="${m.id}">حذف</button>`;
    const get = `<button class="dl-btn" data-msg="${m.id}" aria-label="${have ? "أكمل تحميل" : "تحميل"} ${m.name}">${ICON.down}</button>`;
    // some pages only (downloaded while reading, or a download that was stopped): they can be removed, or the rest fetched
    const btn = j && !j.err ? `<button class="linkbtn danger" data-msx="${m.id}">إيقاف</button>` : have >= 604 ? del : have ? del + get : get;
    const use = settings.mushaf === m.id ? ' <span class="pill ok">المستخدم</span>' : "";
    return `<li><div class="row" data-row="${m.id}"><span class="main"><b>${m.name}${use}</b><small>${sub}</small></span>${m.id === "tajweed" ? `<button class="linkbtn" data-tjk>الألوان</button>` : ""}${btn}</div></li>`;
  }));
  const ul = document.getElementById("ms-list");
  if (!ul || my !== msSeq) return; // closed meanwhile, or a newer state is already being drawn
  ul.innerHTML = rows.join("");
  ul.querySelectorAll<HTMLElement>("[data-msg]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.msg as MushafKind;
    const j: DlJob = { done: 0, sig: { cancelled: false } };
    msJobs.set(id, j); drawMushafList();
    downloadMushaf(id, (n) => { j.done = n; if (msJobs.get(id) === j) setSub("ms-list", id, loadingText(n, 604)); }, j.sig)
      .then(() => { if (msJobs.get(id) === j) msJobs.delete(id); drawMushafList(); if (!j.sig.cancelled) { toast("اكتمل تحميل المصحف"); offerMushaf(id); } })
      .catch((e) => { if (j.sig.cancelled) return; j.err = String((e as Error).message ?? e); drawMushafList(); setTimeout(() => { if (msJobs.get(id) === j) { msJobs.delete(id); drawMushafList(); } }, 5000); });
  }));
  ul.querySelectorAll<HTMLElement>("[data-tjk]").forEach((b) => (b.onclick = () => tajweedKey(() => downloadsView())));
  ul.querySelectorAll<HTMLElement>("[data-msx]").forEach((b) => (b.onclick = () => { const j = msJobs.get(b.dataset.msx!); if (j) j.sig.cancelled = true; msJobs.delete(b.dataset.msx!); drawMushafList(); }));
  ul.querySelectorAll<HTMLElement>("[data-msd]").forEach((b) => (b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "تأكيد الحذف"; return; }
    await removeMushaf(b.dataset.msd as MushafKind); drawMushafList();
  }));
}

const TF_SIZE: Record<string, string> = { saadi: "قرابة ٧ ميجا", ibnkathir: "قرابة ٨٠ ميجا", tabari: "قرابة ١٠٠ ميجا" };
const tfJobs = new Map<string, DlJob>();
function drawTafsirList() {
  const ul = document.getElementById("tf-list");
  if (!ul) return;
  ul.innerHTML = TAFSIRS.filter((t) => t.slug).map((t) => {
    const have = tafsirDownloaded(t.id).length, j = tfJobs.get(t.id);
    const sub = j ? (j.err ? esc(j.err) : loadingText(j.done, 114)) : have >= 114 ? "محمّل كاملاً" : have ? `${arNum(have)} من ١١٤ سورة · ${TF_SIZE[t.id]}` : TF_SIZE[t.id];
    const del = `<button class="linkbtn danger" data-tfd="${t.id}">حذف</button>`;
    const get = `<button class="dl-btn" data-tfg="${t.id}" aria-label="${have ? "أكمل تحميل" : "تحميل"} تفسير ${t.name}">${ICON.down}</button>`;
    const btn = j && !j.err ? `<button class="linkbtn danger" data-tfx="${t.id}">إيقاف</button>` : have >= 114 ? del : have ? del + get : get;
    return `<li><div class="row" data-row="${t.id}"><span class="main"><b>تفسير ${t.name}</b><small>${sub}</small></span>${btn}</div></li>`;
  }).join("");
  ul.querySelectorAll<HTMLElement>("[data-tfg]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.tfg!;
    const j: DlJob = { done: tafsirDownloaded(id).length, sig: { cancelled: false } };
    tfJobs.set(id, j); drawTafsirList();
    downloadTafsir(id, (n) => { j.done = n; if (tfJobs.get(id) === j) setSub("tf-list", id, loadingText(n, 114)); }, j.sig)
      .then(() => { if (tfJobs.get(id) === j) tfJobs.delete(id); drawTafsirList(); if (!j.sig.cancelled) toast("اكتمل تحميل التفسير"); })
      .catch((e) => { if (j.sig.cancelled) return; j.err = String((e as Error).message ?? e); drawTafsirList(); setTimeout(() => { if (tfJobs.get(id) === j) { tfJobs.delete(id); drawTafsirList(); } }, 5000); });
  }));
  ul.querySelectorAll<HTMLElement>("[data-tfx]").forEach((b) => (b.onclick = () => { const j = tfJobs.get(b.dataset.tfx!); if (j) j.sig.cancelled = true; tfJobs.delete(b.dataset.tfx!); drawTafsirList(); }));
  ul.querySelectorAll<HTMLElement>("[data-tfd]").forEach((b) => (b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "تأكيد الحذف"; return; }
    await removeTafsir(b.dataset.tfd!); drawTafsirList();
  }));
}
/** the audio download in progress. Built once; while it runs only the numbers change, so «إيقاف» stays under the finger */
function drawJob() {
  const el = document.getElementById("job");
  if (!el) return;
  if (!job) { el.innerHTML = ""; el.dataset.shape = ""; return; }
  const pct = Math.round((job.done / Math.max(1, job.total)) * 100);
  const shape = job.error ? "err:" + job.error : "ok";
  if (el.dataset.shape !== shape || !el.firstElementChild) {
    el.dataset.shape = shape;
    el.innerHTML = `<div class="job"><div class="top"><span id="j-title"></span><span id="j-pct"></span></div>
    <div class="bar"><i id="j-bar"></i></div>
    ${job.error ? `<div class="err">${esc(job.error)}</div>` : ""}
    <div style="display:flex;justify-content:flex-end;gap:6px;margin-top:6px">${job.error ? `<button class="linkbtn" id="j-retry">أكمل التحميل</button>` : ""}<button class="linkbtn danger" id="j-stop">إيقاف</button></div></div>`;
    $("j-stop").onclick = () => cancelDownload();
    const r = document.getElementById("j-retry");
    if (r) r.onclick = () => { const j = job; if (!j) return; cancelDownload(); download(j.rec, j.queue); };
  }
  $("j-title").textContent = `${reciterName(job.rec)} · سورة ${surahName(job.current)}${job.queue.length > 1 ? ` (+${arNum(job.queue.length - 1)})` : ""}`;
  $("j-pct").textContent = `${arNum(pct)}٪`;
  $("j-bar").style.width = `${pct}%`;
}

function reciterDownloads(rec: string, back?: () => void) {
  const render = () => {
    const have = new Set(downloaded(rec).surahs);
    const queued = new Set(job && job.rec === rec ? job.queue : []);
    const body = openSheet(reciterName(rec), `
      <div id="job"></div>
      <div class="btns" style="margin:0 0 12px">
        <button class="btn primary" id="d-all">${ICON.down} تحميل المصحف كاملاً</button>
        <button class="btn" id="d-use">${rec === settings.reciter ? `${ICON.check} القارئ الحالي` : "اجعله القارئ الحالي"}</button>
      </div>
      <p class="note">المصحف كاملاً قرابة ${fmtMB(reciterBytes(rec))}، فيُفضّل Wi‑Fi. أو حمّل السور التي تحتاجها فقط.</p>
      <ul class="list">${surahs.map((s, i) => {
        const n = i + 1;
        const st = have.has(n) ? "done" : queued.has(n) ? "q" : "";
        return `<li><div class="row"><span class="num"><span>${arNum(n)}</span></span><span class="main"><b>${s.name}</b><small>${arNum(s.n)} آية</small></span><button class="dl-btn ${st}" data-s="${n}" aria-label="${st === "done" ? "محمّلة" : "تحميل سورة " + s.name}">${st === "done" ? ICON.check : st === "q" ? '<span class="pill">في الانتظار</span>' : ICON.down}</button></div></li>`;
      }).join("")}</ul>
      ${have.size ? `<div class="btns"><button class="btn wide" id="d-del" style="color:var(--carmine)">حذف تحميلات ${reciterName(rec)}</button></div>` : ""}`,
      { back: back ?? (() => downloadsView()), tall: true, onClose: () => { unJob?.(); unJob = null; } });
    drawJob();
    body.querySelectorAll<HTMLElement>("[data-s]").forEach((b) => (b.onclick = () => {
      if (b.classList.contains("done")) return;
      download(rec, [Number(b.dataset.s)]);
      b.classList.add("q"); b.innerHTML = '<span class="pill">في الانتظار</span>';
    }));
    $("d-all").onclick = () => { download(rec, surahs.map((_, i) => i + 1)); toast("بدأ التحميل، يمكنك متابعة القراءة"); };
    $("d-use").onclick = () => { settings.reciter = rec; saveSettings(); render(); };
    const del = document.getElementById("d-del");
    if (del) del.onclick = async () => {
      if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "اضغط مرة أخرى لتأكيد الحذف"; return; }
      await removeDownloads(rec); render();
    };
    // keep the surah ticks fresh as files land
    let lastDone = downloaded(rec).surahs.length;
    unJob?.(); unJob = onJob(() => {
      drawJob();
      const now = downloaded(rec).surahs;
      if (now.length !== lastDone) {
        lastDone = now.length;
        now.forEach((s) => { const b = body.querySelector<HTMLElement>(`[data-s="${s}"]`); if (b && !b.classList.contains("done")) { b.className = "dl-btn done"; b.innerHTML = ICON.check; } });
      }
    });
  };
  render();
}

// ---------- settings ----------
/** what the chosen answer to a skip or a move means */
const jumpNote = () => settings.jump === "follow"
  ? "يتابعك أينما قرأت، وينبّهك على ما تخطّيته دون أن يوقفك"
  : "إذا تخطّيت أكثر من ثلاث كلمات أو انتقلت لموضع آخر يتوقف حتى ترجع وتكمل. الكلمة والكلمتان والثلاث ينبّهك عليها فقط";
/** what the chosen listening model means on this device */
/** the full model in the app: downloaded on request, its progress shown in the note */
let fullPoll = 0;
function watchFull() {
  clearInterval(fullPoll);
  fullPoll = window.setInterval(() => {
    const st = fullShell()?.fullState() ?? "ready", el = document.getElementById("tier-note");
    if (el) el.textContent = tierNote();
    if (st.startsWith("dl:")) return;
    clearInterval(fullPoll);
    if (st === "ready") { toast("اكتمل تحميل النموذج الكامل"); if (!live && !starting) loadEngine().catch(() => {}); }
    else if (st.startsWith("err:")) toast("تعذّر تحميل النموذج الكامل. تأكد من الإنترنت ثم أعد المحاولة");
  }, 700);
}
const tierNote = () => {
  const sh = fullShell(), st = sh?.fullState() ?? "ready";
  if (sh && st.startsWith("dl:")) return `جارٍ تحميل النموذج الكامل… ${arNum(Number(st.slice(3)))}٪`;
  if (sh && settings.tier === "full" && st !== "ready") return "النموذج الكامل غير محمّل: يُستعمل الخفيف حتى تحمّله (قرابة ٦٨ ميجا)";
  return tierNoteBase();
};
const tierNoteBase = () => settings.tier === "auto"
  ? `يختار لجهازك: ${autoTier() === "full" ? "الكامل" : "الخفيف، وهو الأسرع والأسلس على الجوال ودقته قريبة من الكامل"}`
  : settings.tier === "full" ? "أدق قليلاً وأثقل: قد يتأخر عن تلاوتك على الجوال" : "أسرع وأخف، ودقته قريبة من الكامل";
function settingsSheet() {
  const seg = (name: string, opts: [string, string][], val: string) =>
    `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === val ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const sw = (name: string, on: boolean) => `<button class="sw ${on ? "on" : ""}" data-sw="${name}" role="switch" aria-checked="${on}"></button>`;
  const body = openSheet("الإعدادات", `
    <h3>المصحف</h3>
    <div class="set"><span>الوضع الليلي<small>تلقائي: يتبع إعداد الجوال</small></span>${seg("theme", [["auto", "تلقائي"], ["light", "نهاري"], ["dark", "ليلي"]], settings.theme)}</div>
    <div class="set"><span>الأرقام<small>في القوائم والعدّادات. أرقام الآيات في المصحف تبقى كما هي</small></span>${seg("digits", [["ar", "&#1633;&#1634;&#1635;"], ["en", "123"]], settings.digits)}</div>
    <div class="set"><span>شكل المصحف<small id="ms-sub">${settings.mushaf === "app" ? "مصحف التطبيق: تقدر تكبّر خطه" : esc(mushafInfo(settings.mushaf)!.sub) + "، وحجمه ثابت"}</small></span>
      <select class="sel" id="ms">${[["app", "مصحف التطبيق"], ...MUSHAFS.map((m) => [m.id, m.name])].map(([v, l]) => `<option value="${v}" ${v === settings.mushaf ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="set"><span>حجم الخط<small>${settings.mushaf === "app" ? "الحجم الأصلي يملأ الصفحة كالمصحف الورقي" : "للمصحف المطبوع حجم ثابت كصفحته الورقية"}</small></span>
      <div class="stepper${settings.mushaf === "app" ? "" : " off"}" id="fs-st"><button data-fs="-1" aria-label="تصغير">−</button><output id="fs">${arNum(Math.round(settings.fontScale * 100))}٪</output><button data-fs="1" aria-label="تكبير">+</button></div></div>

    <div class="btns"><button class="btn wide" id="dl-open">${ICON.down} التحميلات</button></div>

    <h3>التلاوة</h3>
    <div class="set"><span>قراءة فقط<small>بلا تصحيح ولا تنبيه. تبدّله أيضاً بضغطة مطوّلة على المايك</small></span>${sw("plain", settings.plain)}</div>
    <div class="set"><span>إذا نسيت آية أو انتقلت<small id="jump-note">${jumpNote()}</small></span>${seg("jump", [["hold", "أوقفني"], ["follow", "تابِع معي"]], settings.jump)}</div>

    <h3>الفتح عليك</h3>
    <div class="set"><span>الفتح عليك<small>ما يظهر حين تضغط «افتح عليّ»</small></span>${seg("hint", [["word", "كلمة"], ["ayah", "آية"]], settings.hint)}</div>
    <div class="set"><span>إذا سكتّ<small>يفتح عليك وحده بعد هذه المدة</small></span>${seg("autoHint", [["0", "لا"], ["3", "٣ ث"], ["5", "٥ ث"], ["8", "٨ ث"]], String(settings.autoHint))}</div>

    <h3>بياناتك</h3>
    <div class="set"><span>احفظ تسجيل تلاواتي<small>يُسجَّل صوتك في كل تلاوة لتسمعه أو ترسله لشيخك من «السجل». يبقى في جهازك فقط: آخر ${arNum(30)} تسجيلاً، ومن التلاوة الطويلة أول ${arNum(Recorder.MAX_MIN)} دقيقة</small></span>${sw("recordTakes", settings.recordTakes)}</div>
    ${shell()?.autoBackup ? `<div class="set"><span>نسخة احتياطية كل أسبوع<small id="ab-note">${autoBackupNote()}</small></span>${sw("autoBackup", settings.autoBackup)}</div>` : ""}
    <div class="btns" style="margin-top:4px">
      <button class="btn" id="bk-save">${ICON.down} حفظ نسخة الآن</button>
      <button class="btn" id="bk-load">${ICON.up} استرجاع نسخة</button>
    </div>
    <p class="note">النسخة ملف فيه إعداداتك وأورادك ومحفوظك وسجلك، تنقله لجوال آخر وتسترجعه منه.</p>

    <details class="more"><summary>إعدادات متقدمة</summary>
    <div class="set"><span>تقليب الصفحات مع التلاوة</span>${sw("follow", settings.follow)}</div>
    <div class="set"><span>نتيجة التلاوة بعد الانتهاء<small>الأخطاء والمدة بعد كل تلاوة</small></span>${sw("showSummary", settings.showSummary)}</div>
    <div class="set"><span>اهتزاز عند الخطأ</span>${sw("vibrate", settings.vibrate)}</div>
    <div class="set"><span>متى يُحسب الخطأ<small>«بمهلة» تسمح لك بتصحيح نفسك قبل أن يُحسب</small></span>${seg("confirm", [["next-word", "فوراً"], ["delay", "بمهلة"]], settings.confirm)}</div>
    <div class="set"><span>نموذج الاستماع<small id="tier-note">${tierNote()}</small></span>${seg("tier", [["auto", "تلقائي"], ["full", "كامل"], ["lite", "خفيف"]], settings.tier)}</div>
    ${fullShell()?.fullState() === "ready" ? `<div class="btns"><button class="btn wide" id="full-rm">حذف النموذج الكامل من الجوال (٦٨ ميجا)</button></div>` : ""}
    <div class="btns"><button class="btn wide" id="wipe">مسح السجل والعلامات</button></div>
    <div class="btns"><button class="btn wide" id="errlog">نسخ تقرير الأعطال (${arNum(errCount())})</button></div>
    <p class="note">للدعم الفني: فتح التطبيق ${secs(bootMs)}${engineMs ? ` · تحميل نموذج الاستماع ${secs(engineMs)}` : ""}</p>
    </details>

    ${shell()?.setReminders ? `<details class="more"><summary>ودجت الشاشة الرئيسية</summary>
    <p class="note">شكل الودجت وألوانه. كل اختيار يظهر عليه فوراً.</p>
    <div class="set col"><span>المظهر</span><div class="seg wide" data-wl="theme">${[["app", "يتبع التطبيق"], ["dark", "ليلي"], ["light", "نهاري"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set col"><span>اللون</span><div class="seg wide wl-acc" data-wl="accent">${[["g", "ذهبي", "#D6B36A"], ["e", "أخضر", "#5FB58A"], ["b", "أزرق", "#6C9FE6"], ["r", "وردي", "#D9788C"], ["s", "فضي", "#AEB8BB"]].map(([v, l, c]) => `<button data-v="${v}"><i style="background:${c}"></i>${l}</button>`).join("")}</div></div>
    <div class="set col"><span>الخلفية</span><div class="seg wide" data-wl="alpha">${[["100", "معتمة"], ["70", "نصف شفافة"], ["40", "شفافة"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set"><span>الزوايا</span><div class="seg" data-wl="round">${[["1", "دائرية"], ["0", "خفيفة"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set col"><span>الأزرار<small>تلقائي: كلمات إذا اتسع الودجت، ورموز إذا ضاق</small></span><div class="seg wide" data-wl="btn">${[["auto", "تلقائي"], ["icons", "رموز دائماً"], ["words", "كلمات دائماً"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set"><span>زر «أتممت» في الودجت<small>يحسب القسم منتهياً بلا قراءة، بعد تأكيد</small></span><div class="seg" data-wl="done">${[["1", "يظهر"], ["0", "مخفي"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div></details>` : ""}

    <div class="btns" style="margin-top:14px"><button class="btn wide" id="tour">التعليمات الكاملة</button></div>
    <p class="note" style="margin-top:18px">يتعرّف «تلاوة» على قراءتك على جهازك دون إنترنت، ولا يخرج صوتك من الجوال. يكشف أخطاء الحفظ برواية حفص، ولا يحكم على أحكام التجويد. محرك الاستماع من مشروع Tilawa مفتوح المصدر، والنص القرآني من Tanzil، والتلاوات من EveryAyah، وصفحات مصحف المدينة بخطوط مجمع الملك فهد (QPC) عبر Quran Foundation، والتفاسير من مشروع tafsir_api.</p>
    <p class="note ver">${__APP_VERSION__ ? `الإصدار ${__APP_VERSION__.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d])}` : ""}</p>
  `, { tall: true });
  body.querySelectorAll<HTMLElement>("[data-seg]").forEach((g) => g.querySelectorAll<HTMLElement>("button").forEach((b) => (b.onclick = () => {
    g.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    const k = g.dataset.seg!, v = b.dataset.v!;
    if (k === "tier" && v === "full" && fullShell() && fullShell()!.fullState() !== "ready") {
      const sh = fullShell()!;
      if (!sh.fullState().startsWith("dl:")) ask("النموذج الكامل", "أدق قليلاً من الخفيف وأثقل على الجوال. يحتاج تحميله مرة واحدة: <strong>قرابة ٦٨ ميجا</strong>. وحتى يكتمل يُستعمل الخفيف.", "حمّله الآن", { no: "لاحقاً" })
        .then((yes) => { if (yes) { sh.fullDownload(); watchFull(); } const el = document.getElementById("tier-note"); if (el) el.textContent = tierNote(); });
    }
    if (k === "repeat" || k === "autoHint") (settings as unknown as Record<string, number>)[k] = +v; else (settings as unknown as Record<string, string>)[k] = v;
    saveSettings();
    if (k === "digits") return location.reload(); // (every screen is drawn again in the chosen numerals)
    if (k === "theme") applyTheme();
    if (k === "repeat") repLabel();
    if (k === "jump") $("jump-note").textContent = jumpNote();
    if (k === "tier") { $("tier-note").textContent = tierNote(); if (!live && !starting) loadEngine().catch(() => {}); }
  })));
  body.querySelectorAll<HTMLElement>("[data-sw]").forEach((b) => (b.onclick = async () => {
    const k = b.dataset.sw as "follow" | "vibrate" | "plain" | "showSummary" | "autoBackup" | "recordTakes";
    if (k === "recordTakes" && !settings.recordTakes) {
      // turned on: the microphone's permission is asked now, not in the middle of a take
      try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach((t) => t.stop()); }
      catch { toast("لم يُسمح باستعمال المايك، فلا يمكن التسجيل"); return; }
    }
    if (k === "recordTakes" && settings.recordTakes && !(await ask("إيقاف تسجيل التلاوات", "لا تُسجَّل التلاوات القادمة. والتسجيلات المحفوظة: تبقى، أو تحذفها الآن.", "أوقف واحذف المحفوظة", { no: "أوقف فقط" }))) {
      settings.recordTakes = false; saveSettings(); b.classList.remove("on"); b.setAttribute("aria-checked", "false"); return;
    } else if (k === "recordTakes" && settings.recordTakes) { clearRecs(); }
    settings[k] = !settings[k]; saveSettings();
    if (k === "plain") syncPlain();
    if (k === "autoBackup") { autoBackup(true); $("ab-note").textContent = autoBackupNote(); }
    b.classList.toggle("on", settings[k]); b.setAttribute("aria-checked", String(settings[k]));
  }));
  body.querySelectorAll<HTMLElement>("[data-fs]").forEach((b) => (b.onclick = () => {
    settings.fontScale = Math.round(Math.max(0.8, Math.min(2.5, settings.fontScale + 0.1 * +b.dataset.fs!)) * 10) / 10;
    saveSettings();
    $("fs").textContent = `${arNum(Math.round(settings.fontScale * 100))}٪`;
    mushaf.rerenderAll();
  }));
  $("dl-open").onclick = () => downloadsView(settingsSheet);
  $<HTMLSelectElement>("ms").onchange = async (e) => {
    const k = (e.target as HTMLSelectElement).value as MushafKind;
    await useMushaf(k);
    if (k === "tajweed" && settings.mushaf === "tajweed" && !localStorage.getItem("tasmee.tjKey")) { localStorage.setItem("tasmee.tjKey", "1"); return tajweedKey(settingsSheet); }
    settingsSheet();
  };
  document.getElementById("full-rm")?.addEventListener("click", async () => {
    if (live || starting) return toast("أوقف التلاوة أولاً");
    if (!(await ask("حذف النموذج الكامل", "يُحذف من الجوال ويُستعمل النموذج الخفيف. وتقدر تحمّله من جديد متى شئت.", "احذفه", { danger: true }))) return;
    fullShell()?.fullRemove();
    if (settings.tier === "full") { settings.tier = "auto"; saveSettings(); }
    loadEngine().catch(() => {});
    settingsSheet();
  });
  // the widget's look: each choice is saved and the widget drawn again at once
  const wlDraw = () => body.querySelectorAll<HTMLElement>("[data-wl]").forEach((g) => { const k = g.dataset.wl as keyof typeof settings.widget, cur = settings.widget[k]; g.querySelectorAll<HTMLElement>("button").forEach((x) => x.classList.toggle("on", x.dataset.v === (typeof cur === "boolean" ? (cur ? "1" : "0") : String(cur)))); });
  body.querySelectorAll<HTMLElement>("[data-wl] button").forEach((b) => (b.onclick = () => {
    const k = b.parentElement!.dataset.wl!, v = b.dataset.v!;
    (settings.widget as unknown as Record<string, unknown>)[k] = k === "round" || k === "done" ? v === "1" : k === "alpha" ? Number(v) : v;
    saveSettings(); syncReminder(); wlDraw();
  }));
  wlDraw();
  $("bk-save").onclick = () => saveBackup();
  $("tour").onclick = () => tourSheet(settingsSheet);
  $("errlog").onclick = async () => {
    const text = `تلاوة ${__APP_VERSION__} · ${navigator.userAgent}\nفتح ${Math.round(bootMs)}ms · نموذج ${Math.round(engineMs)}ms\n` + (errList().join("\n") || "لا أعطال مسجلة");
    try { await navigator.clipboard.writeText(text); toast("نُسخ التقرير، ألصقه في رسالة"); } catch { const sh = shell() as { share?(t: string): void } | undefined; if (sh?.share) sh.share(text); else toast("تعذّر النسخ", "err"); }
  };
  $("bk-load").onclick = () => openBackup();
  $("wipe").onclick = async () => {
    if (!(await ask("مسح السجل والعلامات", "يُمسح السجل والأخطاء والعلامات المرجعية. <strong>أورادك ومحفوظك وإعداداتك تبقى</strong>. لا يمكن التراجع.", "امسح", { danger: true }))) return;
    clearAll(); pending = null; [...mushaf.marks.keys()].forEach((k) => mushaf.setMark(k, null)); closeSheet(); onPage(mushaf.page); syncHeat();
  };
}

/** a mushaf just downloaded whole: used now, if the reciter wants (else it only sits in the downloads) */
async function offerMushaf(id: MushafKind) {
  if (settings.mushaf === id || live || starting) return;
  if (!(await ask(`اكتمل تحميل ${mushafInfo(id)?.name ?? "المصحف"}`, "تجعله المصحف الذي تقرأ منه الآن؟ وتقدر تغيّره متى شئت من الإعدادات: «شكل المصحف».", "استعمله الآن", { no: "ليس الآن" }))) return;
  await useMushaf(id);
  if (id === "tajweed" && settings.mushaf === "tajweed" && !localStorage.getItem("tasmee.tjKey")) { localStorage.setItem("tasmee.tjKey", "1"); return tajweedKey(() => downloadsView()); }
  if (document.getElementById("ms-list")) drawMushafList();
}
/** مفتاح ألوان التجويد: what each colour of the tajweed mushaf means */
function tajweedKey(back?: () => void) {
  const dark = document.documentElement.dataset.theme !== "light";
  openSheet("ألوان التجويد", `
    <p class="note">ألوان «مصحف التجويد»: كل لون يدل على حكم، فتطبّقه وأنت تقرأ.</p>
    <ul class="tjk">${TAJWEED.map((t) => `<li><i style="background:${dark ? t.dark : t.light}"></i><span><b>${t.rule}</b><small>${t.name} · ${t.note}</small></span></li>`).join("")}</ul>
    <p class="note">الأحمر بدرجاته للمدود: كلما اغمقّ اللون طال المد. والألوان لا تغني عن التلقي من شيخ متقن.</p>
    ${settings.mushaf === "tajweed" ? "" : `<div class="btns"><button class="btn primary wide" id="tjk-use">اقرأ من مصحف التجويد</button></div>`}`, { tall: true, back });
  document.getElementById("tjk-use")?.addEventListener("click", async () => { await useMushaf("tajweed"); if (settings.mushaf === "tajweed") closeSheet(); });
}
// ---------- which mushaf ----------
async function useMushaf(k: MushafKind) {
  if (live || starting) { toast("أوقف التلاوة أولاً ثم غيّر المصحف"); return; }
  const page = mushaf.page;
  const keepAyah = pageRange(page)[0]; // stay on the same place: pages break slightly differently
  try {
    const lay = await loadLayout().catch((e) => { if (k !== "app") throw e; return null; });
    setPageStarts(lay?.pageStart ?? null);
    settings.mushaf = k; saveSettings();
    mushaf.setKind(k, lay);
    mushaf.go(pageOf(keepAyah), false);
    onPage(mushaf.page);
  } catch { toast("تعذّر فتح المصحف", "err"); return; }
  if (k !== "app") {
    const have = await downloadedPages(k);
    if (have < 604) toast(navigator.onLine ? "تُحمَّل الصفحات أثناء تصفّحك. حمّل المصحف كاملاً من التحميلات لتقرأه بلا إنترنت" : "هذا المصحف يحتاج تحميلاً. حمّله من التحميلات", "", 4500);
  }
}

// ---------- the web version: works offline and installs to the home screen ----------
if ("serviceWorker" in navigator && location.hostname !== "appassets.androidplatform.net" && (location.protocol === "https:" || location.hostname === "localhost")) {
  addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
  // tell the user once when everything needed offline is saved on the device
  const offlineReady = async () => {
    if (localStorage.getItem("tasmee.offlineReady")) return true;
    try {
      const reg = await navigator.serviceWorker.ready;
      if (!reg.active) return false;
      // the engine's runtime (whatever its version) and at least one model are saved
      let runtime = false;
      for (const n of await caches.keys()) if (!runtime && n.startsWith("tilawa-") && n !== "tilawa-models") runtime = (await (await caches.open(n)).keys()).some((r) => /\/runtime\/ort\/.+\.wasm$/.test(r.url));
      const models = await (await caches.open("tilawa-models")).keys();
      if (!runtime || !models.length) return false;
      localStorage.setItem("tasmee.offlineReady", "1");
      toast("صار التطبيق يعمل بلا إنترنت على هذا الجهاز", "", 4000);
      return true;
    } catch { return false; }
  };
  let tries = 0;
  const poll = async () => { if (!(await offlineReady()) && ++tries < 40) setTimeout(poll, 3000); };
  setTimeout(poll, 4000);
  // keep the screen on while the mushaf is open, as the Android app does (the phone would dim it mid-recitation)
  type Lock = { release(): Promise<void>; addEventListener(t: "release", f: () => void): void };
  let lock: Lock | null = null;
  const awake = async () => {
    const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<Lock> } }).wakeLock;
    if (!wl || lock || document.visibilityState !== "visible") return;
    try { const l = await wl.request("screen"); lock = l; l.addEventListener("release", () => { if (lock === l) lock = null; }); } catch {}
  };
  document.addEventListener("visibilitychange", awake);
  awake();
}
// (the Android app too, which has no service worker)
setTimeout(checkVersion, 8000);
setTimeout(freeModelCache, 5000);

/**
 * A newer version: the site publishes version.json beside the web app. Looked at twice a day at most; a new
 * version is pointed out once a day until it is installed. The Android app gets the APK, the web app a reload.
 */
async function checkVersion() {
  if (!__APP_VERSION__ || navigator.onLine === false) return;
  try {
    const last = Number(localStorage.getItem("tasmee.verCheck") || 0);
    if (Date.now() - last < 12 * 3600000) return;
    localStorage.setItem("tasmee.verCheck", String(Date.now()));
    const android = !!shell();
    const url = android ? "https://0br19n.github.io/tilawa-web/app/version.json" : new URL("version.json", location.href).href;
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return;
    const v = (await r.json()) as { version?: string; apk?: string };
    if (!v.version || !(parseFloat(v.version) > parseFloat(__APP_VERSION__))) return;
    const ar = (x: string) => x.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d]);
    toast(`<b>نسخة جديدة متاحة (${ar(v.version)})</b><br><button class="linkbtn" id="ver-go">${android ? "حمّلها الآن" : "حدّث الصفحة"}</button>`, "act", 12000);
    const b = document.getElementById("ver-go");
    if (b) b.onclick = () => { if (android) location.href = v.apk || "https://github.com/0Br19n/tilawa-web/raw/downloads/tilawa.apk"; else location.reload(); };
  } catch {}
}

// ---------- backup ----------
/** the weekly backup (Android): written quietly, once a week, over the last one */
const AB_KEY = "tasmee.autobk";
function autoBackup(force = false) {
  const sh = shell();
  if (!settings.autoBackup || !sh?.autoBackup) return;
  let last: { t: number; where: string } | null = null;
  try { last = JSON.parse(localStorage.getItem(AB_KEY) ?? "null"); } catch {}
  if (!force && last && Date.now() - last.t < 7 * 86400000) return;
  const where = sh.autoBackup(backupJson());
  if (where) localStorage.setItem(AB_KEY, JSON.stringify({ t: Date.now(), where }));
}
function autoBackupNote() {
  if (!shell()?.autoBackup) return "في تطبيق أندرويد";
  let last: { t: number; where: string } | null = null;
  try { last = JSON.parse(localStorage.getItem(AB_KEY) ?? "null"); } catch {}
  if (!settings.autoBackup) return "موقوفة";
  return last ? `آخر نسخة ${fmtWhen(last.t, { day: "numeric", month: "long" })}، في مجلد التنزيلات «Tilawa»` : "تُحفظ في مجلد التنزيلات «Tilawa»";
}
function saveBackup() {
  const d = new Date();
  const name = `tilawa-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}.json`;
  const json = backupJson();
  const sh = shell();
  if (sh?.saveBackup) return sh.saveBackup(name, json);
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function openBackup() {
  const sh = shell();
  if (sh?.openBackup) return sh.openBackup();
  const inp = document.createElement("input");
  inp.type = "file"; inp.accept = "application/json,.json";
  inp.onchange = async () => { const f = inp.files?.[0]; if (f) onBackupFile(await f.text()); };
  inp.click();
}
async function onBackupFile(text: string) {
  const info = backupInfo(text);
  if (!info) return toast("هذا الملف ليس نسخة احتياطية من تطبيق تلاوة", "err", 3500);
  const when = info.at && !Number.isNaN(Date.parse(info.at)) ? fmtWhen(Date.parse(info.at), { day: "numeric", month: "long", year: "numeric" }) : "";
  if (!(await ask("استرجاع النسخة", `${when ? `نسخة بتاريخ <strong>${when}</strong>: ` : "في النسخة: "}${info.pages ? `محفوظ ${pagesN(info.pages)}` : "بلا محفوظ"}، ${info.takes ? `وسجل فيه ${plural(info.takes, "تلاوة واحدة", "تلاوتان", "تلاوات", "تلاوة")}` : "وبلا سجل تلاوات"}. <strong>يُستبدل بها كل ما في التطبيق الآن</strong> (الأوراد والمحفوظ والسجل والإعدادات)، ولا يمكن التراجع.`, "استرجع النسخة", { danger: true }))) return;
  try {
    if (!restoreJson(text)) return toast("هذا الملف ليس نسخة احتياطية من تطبيق تلاوة", "err", 3500);
  } catch { return toast("تعذّرت قراءة الملف", "err", 3500); }
  toast("استُرجعت النسخة، يُعاد فتح التطبيق…");
  setTimeout(() => location.reload(), 900);
}
const w0 = window as unknown as { onBackupFile: (t: string) => void; onBackupSaved: (ok: boolean) => void };
w0.onBackupFile = onBackupFile;
w0.onBackupSaved = (ok) => toast(ok ? "حُفظت النسخة الاحتياطية" : "لم تُحفظ النسخة", ok ? "" : "err");

document.querySelectorAll<HTMLElement>("[data-open]").forEach((b) => (b.onclick = () => {
  const k = b.dataset.open;
  if (k === "index") indexSheet(); else if (k === "search") searchSheet(); else if (k === "hifzhub") hifzHub(); else settingsSheet();
}));
$("where").onclick = () => indexSheet();

$("search-top").onclick = () => searchSheet();

// ---------- player ----------
const repLabel = () => ($("pl-rep").textContent = `×${arNum(settings.repeat)}`);
repLabel();
function playerShown(on: boolean) {
  if ($("player").hidden !== on) return;
  $("player").hidden = !on;
  document.body.classList.toggle("has-player", on);
  dispatchEvent(new Event("resize")); // refit the pages to the space left
}
player.onAyah = (id) => {
  mushaf.setPlaying(id);
  if (!id) return playerShown(false);
  const a = ayahAt(id);
  playerShown(true);
  $("pl-title").textContent = `${surahName(a.s)} ${arNum(a.a)}`;
  $("pl-reciter").textContent = reciterName(settings.reciter) + (player.local ? " · محمّلة" : "");
  syncPlDl();
  const p = pageOf(id);
  if (p !== mushaf.page) mushaf.go(p);
};
// the screen stays on while reciting, listening, or for a while after a touch: not for as long as the app is open
let audioOn = false, lastTouch = Date.now(), keptOn: boolean | null = null;
function keepScreen() {
  const sh = (window as unknown as { Shell?: { keepOn?(on: boolean): void } }).Shell;
  if (!sh?.keepOn) return;
  const on = !!live || starting || audioOn || Date.now() - lastTouch < 180000;
  if (on !== keptOn) { keptOn = on; try { sh.keepOn(on); } catch {} }
}
addEventListener("pointerdown", () => { lastTouch = Date.now(); keepScreen(); }, true);
setInterval(keepScreen, 15000);
player.onState = (playing, err) => {
  audioOn = playing; keepScreen();
  $("pl-icon").setAttribute("d", playing ? "M8 5h3v14H8zM13 5h3v14h-3z" : "M7.5 4.5l12 7.5-12 7.5z");
  if (err) toast(err, "err", 4500);
};
$("pl-toggle").onclick = () => player.toggle();
$("pl-prev").onclick = () => player.skip(-1);
$("pl-next").onclick = () => player.skip(1);
$("pl-close").onclick = () => player.stop();
$("pl-dl").onclick = () => {
  if (!player.id) return;
  const su = ayahAt(player.id).s;
  if (downloaded(settings.reciter).surahs.includes(su)) return toast(`سورة ${surahName(su)} محمّلة بصوت ${reciterName(settings.reciter)}`);
  download(settings.reciter, [su]);
  toast(`بدأ تحميل سورة ${surahName(su)}، تابع الاستماع`);
};
onJob(() => syncPlDl());
function syncPlDl() {
  if (!player.id) return;
  const su = ayahAt(player.id).s;
  const done = downloaded(settings.reciter).surahs.includes(su);
  const busy = !!job && job.rec === settings.reciter && job.queue.includes(su);
  $("pl-dl").classList.toggle("done", done);
  $("pl-dl").classList.toggle("busy", busy && !done);
  $("pl-dl").setAttribute("aria-label", done ? "السورة محمّلة" : "تحميل السورة للاستماع بلا إنترنت");
}
$("pl-rep").onclick = () => {
  const opts = [1, 3, 5, 10];
  settings.repeat = opts[(opts.indexOf(settings.repeat) + 1) % opts.length];
  saveSettings(); repLabel();
};

// ---------- Android back ----------
(window as unknown as { onBack: () => boolean }).onBack = () => {
  if (askClose) { askClose(false); return true; }
  if (sheetStep && !$("sheet").hidden && sheetStep()) return true;
  if (sheetBack && !$("sheet").hidden) { sheetBack(); return true; }
  if (closeSheet()) return true;
  if (live) { stopLive(); return true; }
  if (starting) { cancelStart = true; micUI("idle"); return true; }
  if (player.id) { player.stop(); return true; }
  return false;
};

boot().catch((e) => {
  const sp = document.getElementById("splash");
  if (!sp) return console.error(e);
  // the first opening needs the mushaf's data from the network (the web version); afterwards it is on the device
  sp.innerHTML = `<div style="padding:24px;text-align:center;font-family:Plex,system-ui,sans-serif">
    <p style="color:var(--carmine);font-size:16px;margin:0 0 6px">تعذّر فتح المصحف</p>
    <p style="color:var(--soft);font-size:13.5px;margin:0 0 16px">${navigator.onLine === false ? "لا يوجد اتصال بالإنترنت، والفتح الأول يحتاجه." : "تأكد من الاتصال بالإنترنت ثم أعد المحاولة."}</p>
    <button class="btn primary" id="boot-retry">أعد المحاولة</button>
    <p style="color:var(--soft);font-size:11px;margin:18px 0 0;direction:ltr;opacity:.7">${esc(String((e as Error)?.message ?? e)).slice(0, 160)}</p></div>`;
  document.getElementById("boot-retry")!.onclick = () => location.reload();
});
