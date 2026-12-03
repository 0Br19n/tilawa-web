import type { CheckerEvent, EngineEvent, PositionEvent } from "@tilawa/core";
import {
  TOTAL_PAGES, arNum, ayahAt, ayahId, pageSplit, juzFirstPage, juzOf, loadData, pageOf, pageRange, rubOf, searchAyahs, normalize,
  surahFirstPage, surahName, surahOfPage, surahs, skeleton, setPageStarts,
} from "./data";
import { MUSHAFS, downloadMushaf, downloadedPages, loadLayout, mushafInfo, removeMushaf, type MushafKind } from "./qpc";
import { Mushaf, wkey } from "./mushaf";
import { daysLeft, khatmDay, khatmPass, khatmToday, loadKhatm, saveKhatm, startKhatm } from "./khatm";
import { Live, type Passage, activeTier, autoTier, loadEngine, rememberTooSlow } from "./engine";
import { Player, RECITERS, cancelDownload, download, downloaded, job, onJob, reciterName, removeDownloads } from "./audio";
import { pickQuiz } from "./quiz";
import { addManualMistake, addSession, backupJson, clearAll, ensureScores, updateScores, forgetAllMistakes, forgetMistake, forgetTakeMistake, restoreJson, saveSettings, settings, state, stats, type Mistake } from "./store";
import { DEFAULT_PLAN, dayProgress, ensureDay, halfName, loadPlan, markReviewed, nearPages, nextDaySummary, pagesBefore, previewReview, pagesN, recordPass, savePlan, setupPlan, summaryLine, target, todayKey } from "./hifz";
import { TAFSIRS, downloadTafsir, removeTafsir, tafsirDownloaded, tafsirOf } from "./tafsir";

declare const __APP_VERSION__: string; // set when the app is built (vite.config.ts)
const $ = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const CLASS_AR: Record<string, string> = {
  wrong_word: "كلمة خاطئة", omitted_word: "كلمة ناقصة", added_word: "كلمة زائدة", skipped_passage: "تخطّي مقطع",
  manual: "خطأ سجّلته", hinted: "فُتح عليك", moved: "انتقال لموضع آخر",
};
const I = (d: string) => `<svg viewBox="0 0 24 24"><path d="${d}"/></svg>`;
const ICON = {
  play: I("M7.5 4.5l12 7.5-12 7.5z"),
  repeat: I("M17 3l3 3-3 3M4 11V9a3 3 0 0 1 3-3h13M7 21l-3-3 3-3M20 13v2a3 3 0 0 1-3 3H4"),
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
function applyTheme() {
  const sh = (window as unknown as { Shell?: { night?(): boolean } }).Shell;
  const systemDark = sh?.night ? sh.night() : matchMedia("(prefers-color-scheme: dark)").matches;
  const dark = settings.theme === "dark" || (settings.theme === "auto" && systemDark);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", dark ? "#0C1211" : "#F7F5EF");
  (window as unknown as { Shell?: { theme(d: boolean): void } }).Shell?.theme(dark);
}
applyTheme();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", applyTheme);
(window as unknown as { onSystemTheme?: () => void }).onSystemTheme = applyTheme;
document.addEventListener("visibilitychange", () => { if (!document.hidden && settings.theme === "auto") applyTheme(); });

// ---------- toast ----------
function toast(html: string, cls = "", ms = 2600) {
  const t = document.createElement("div");
  t.className = "t " + cls;
  t.innerHTML = html;
  $("toast").append(t);
  while ($("toast").children.length > 3) $("toast").firstElementChild!.remove();
  setTimeout(() => t.remove(), ms);
}

// ---------- sheet ----------
let sheetClose: (() => void) | null = null;
let sheetBack: (() => void) | null = null;
function openSheet(title: string, html: string, o: { tall?: boolean; back?: () => void; onClose?: () => void } = {}) {
  $("sheet-title").textContent = title;
  $("sheet-body").innerHTML = html;
  $("sheet").classList.toggle("tall", !!o.tall);
  $("sheet-back").hidden = !o.back;
  sheetBack = o.back ?? null;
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
  const f = sheetClose; sheetClose = null; sheetBack = null; f?.();
  return true;
}
$("scrim").onclick = closeSheet;
$("sheet-x").onclick = closeSheet;
$("sheet-back").onclick = () => sheetBack?.();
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
  if (settings.mushaf !== "app") {
    try { const lay = await loadLayout(); setPageStarts(lay.pageStart); mushaf.setKind(settings.mushaf, lay); }
    catch { settings.mushaf = "app"; saveSettings(); }
  }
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
    if (live) { if (mushaf.marks.has(k)) mistakeSheet(k); else { markOwnMistake(k); toast("سُجّل خطأ", "", 1200); } }
    else if (marked) mistakeSheet(k, () => ayahSheet(ayahId(s, a), w));
    else ayahSheet(ayahId(s, a), w);
  };
  mushaf.onBlankTap = toggleBars;
  mushaf.go(state.page, false);
  onPage(mushaf.page);
  syncVeil();
  ensureScores((id) => { const a = ayahAt(id); return a.w.map((_, i) => wkey(a.s, a.a, i + 1)); });
  syncHeat();
  requestAnimationFrame(() => $("splash").classList.add("gone"));
  setTimeout(() => $("splash").remove(), 600);
  setTimeout(() => loadEngine().catch(() => {}), 1200); // warm up so the first tap is instant
  syncReminder(); // refresh the notification text with today's ورد
  setTimeout(() => (window as unknown as { onOpenFrom: () => void }).onOpenFrom(), 400);
  // the first time: how the app works
  if (!localStorage.getItem("tasmee.tour")) setTimeout(() => { if ($("sheet").hidden && !live) tourSheet(); }, 900);
}

function onPage(p: number) {
  state.page = p;
  if (resumeAt && pageOf(resumeAt) !== p) resumeAt = 0; // left the page they were going to continue from
  syncSeg();
  const [from] = pageRange(p);
  $("w-surah").textContent = `سورة ${surahName(surahOfPage(p))}`;
  $("w-meta").innerHTML = `<span>صفحة ${arNum(p)}</span><i>·</i><span>الجزء ${arNum(juzOf(from))}</span><i>·</i><span>الحزب ${arNum(Math.ceil(rubOf(from) / 4))}</span>`;
  $("bm").classList.toggle("on", state.bookmarks.some((id) => pageOf(id) === p));
}

$("bm").onclick = () => {
  const p = mushaf.page;
  let b = state.bookmarks;
  const had = b.some((id) => pageOf(id) === p);
  b = had ? b.filter((id) => pageOf(id) !== p) : [...b, pageRange(p)[0]];
  state.bookmarks = b;
  toast(had ? "أُزيلت العلامة" : `وُضعت علامة على صفحة ${arNum(p)}`);
  onPage(p);
};

// three steps: shown → hidden (the page stays, words appear as you recite) → بلا مصحف (no page at all) → shown
$("veil").onclick = () => {
  if (!settings.veil) { settings.veil = true; settings.blind = false; }
  else if (!settings.blind) settings.blind = true;
  else { settings.veil = false; settings.blind = false; }
  saveSettings();
  syncVeil();
  toast(settings.blind ? "تسميع بلا مصحف: لا يظهر شكل الصفحة، وتظهر الكلمات التي قرأتها فقط"
    : settings.veil ? "الآيات مخفية، وتظهر كلماتها مع تلاوتك" : "الآيات ظاهرة", "", 3200);
};
function syncVeil() {
  if (settings.blind) settings.veil = true;
  document.body.classList.toggle("veiled", settings.veil);
  document.body.classList.toggle("blind", settings.blind);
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
    if (!ay) continue;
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
  $("bl-where").textContent = lastPos ? surahName(ayahAt(lastPos.id).s) : live ? "يبحث عن موضعك…" : "تسميع بلا مصحف";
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
  mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
}
$("heat").onclick = () => {
  settings.heat = !settings.heat; saveSettings(); syncHeat();
  const n = Object.keys(state.wscore ?? {}).length;
  toast(settings.heat ? (n ? "تظهر مواضع أخطائك: يغمق اللون كلما تكرر الخطأ، ويخفّ كلما قرأتها صحيحة" : "لا أخطاء سابقة لتظهر بعد") : "أُخفيت مواضع الأخطاء", "", 3500);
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
function giveHint(auto = false) {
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
  if (auto) toast(settings.hint === "ayah" ? "فُتحت عليك الآية" : "فُتحت عليك كلمة", "", 1500);
}
$("hint").onclick = () => giveHint();
// automatic الفتح after a stretch of silence
setInterval(() => {
  if (!live || !settings.veil || !settings.autoHint || !lastPos) return;
  const quiet = Date.now() - Math.max(lastMoveAt, lastVoiceAt, lastAutoHintAt);
  if (quiet > settings.autoHint * 1000) giveHint(true);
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
  toast("سُجّل خطأ · اضغط الكلمة مرة أخرى لحذفه", "", 1800);
}
let lastMoveAt = 0, lastVoiceAt = 0, lastAutoHintAt = 0;

const MIC_D = "M12 3.5a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0v-5a3 3 0 0 1 3-3zM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5v3";
function micUI(mode: "idle" | "loading" | "live") {
  const m = $("mic");
  m.classList.toggle("live", mode === "live");
  m.classList.toggle("loading", mode === "loading");
  m.setAttribute("aria-label", mode === "idle" ? "ابدأ التلاوة" : "إيقاف");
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

async function startLive(passage: Passage | null = null) {
  if (starting || live) return;
  commitPending();
  pending = null;
  starting = true;
  cancelStart = false;
  player.stop();
  mushaf.clearSession(); blindDirty();
  confirmed = new Map(); skipSpans.clear(); owed.clear(); unsure = []; extra.clear(); segPassed = ""; jumps = []; stops = []; held = null; heldBy = ""; lastOrigin = ""; cand = null; run = 0; $("live-chip").classList.remove("held"); lastPos = null; lagWarned = false; advancedFrom = 0; repeatPage = 0; quietUntil = 0; ignored.clear(); hintsUsed = 0; lastMoveAt = lastVoiceAt = lastAutoHintAt = 0; noiseFloor = NaN;
  $("live-count").textContent = "";
  $("live-txt").textContent = "جارٍ التجهيز…";
  $("live-chip").classList.remove("locked");
  micUI("loading");
  const l = new Live(passage);
  try {
    await l.start(onEvent, onLevel, (f) => $("mic").style.setProperty("--p", String(Math.round(f * 100))), onLag,
      (msg) => { if (live === l) { toast(esc(msg || "توقف محرك الاستماع."), "err", 6000); stopLive(); } });
    if (cancelStart) { starting = false; await l.stop(); micUI("idle"); return; }
    live = l;
    micUI("live");
    $("live-txt").textContent = "ابدأ التلاوة من أي موضع…";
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

async function stopLive() {
  setBars(true);
  const l = live;
  if (!l) return;
  live = null;
  stopping = true;
  micUI("idle"); // the button responds at once; the engine settles in the background
  onLevel(-100);
  mushaf.setCurrent(null);
  let mistakes: CheckerEvent[] = [], ms = Date.now() - l.started;
  try { ({ mistakes, ms } = await l.stop()); } finally { stopping = false; }
  const all = new Map<string, CheckerEvent>();
  confirmed.forEach((e) => all.set(e.id, e));
  mistakes.forEach((e) => { if (!ignored.has(e.id)) all.set(e.id, e); });
  const list = settings.showMistakes ? [...all.values()] : [];
  for (const m of list) mushaf.setMark(wkey(m.location.surah, m.location.ayah, m.location.word), m.errorClass);
  const recited = [...new Set([...mushaf.said].map((k) => { const [s, a] = k.split(":").map(Number); return ayahId(s, a); }))];
  const ms2: Mistake[] = list.map((m) => ({
    cls: m.errorClass, s: m.location.surah, a: m.location.ayah, w: m.location.word,
    text: ayahAt(ayahId(m.location.surah, m.location.ayah))?.w[m.location.word - 1] ?? "",
  }));
  for (const [k, m] of extra) if (!ms2.some((x) => wkey(x.s, x.a, x.w) === k)) ms2.push(m);
  ms2.sort((x, y) => ayahId(x.s, x.a) - ayahId(y.s, y.a) || x.w - y.w);
  pending = { started: l.started, ms, recited, mistakes: ms2, said: [...mushaf.said], saved: false };
  if (!settings.showSummary || document.hidden) commitPending();
  // the phone could not keep up with the full model: use the light one next time
  if (l.maxLag > 3000 && settings.tier !== "lite" && activeTier !== "lite") {
    if (settings.tier === "auto") rememberTooSlow(); else { settings.tier = "lite"; saveSettings(); }
    toast("جهازك كان يتأخر في المتابعة بالنموذج الكامل، فسأستعمل الخفيف من المرة القادمة.", "", 4500);
  }
  blindDirty();
  if (settings.showSummary) summarySheet(recited, ms2, ms);
  else if (recited.length) toast(ms2.length ? `انتهت التلاوة · ${arNum(ms2.length)} ${ms2.length === 1 ? "خطأ" : "أخطاء"}` : "انتهت التلاوة، تقبّل الله منك", "", 2500);
}

/** The last take, kept until the reciter has looked at its mistakes (and removed false ones). */
let pending: { started: number; ms: number; recited: number[]; mistakes: Mistake[]; said: string[]; saved: boolean; sid?: string; before?: Record<string, number> } | null = null;
function commitPending() {
  const p = pending;
  if (!p || p.saved) return;
  p.saved = true;
  if (p.recited.length) {
    const sc = state.wscore ?? {};
    p.before = Object.fromEntries(p.mistakes.map((m) => { const k = wkey(m.s, m.a, m.w); return [k, sc[k] ?? 0]; }));
    updateScores(p.mistakes.map((m) => wkey(m.s, m.a, m.w)), p.said);
    if (settings.heat) mushaf.setHeat(state.wscore ?? {});
  }
  if (p.ms > 4000 && p.recited.length) {
    p.sid = String(Date.now());
    addSession({ id: p.sid, start: p.started, ms: p.ms, mode: "free", ayahs: p.recited, mistakes: p.mistakes });
  }
}
// the phone may close the app while the result is open: keep the take
// the phone cannot hear from the background: a take left running there ends after half a minute
let hiddenTimer = 0;
document.addEventListener("visibilitychange", () => {
  clearTimeout(hiddenTimer);
  if (!document.hidden) return;
  if (!live) commitPending();
  else hiddenTimer = window.setTimeout(() => { if (document.hidden && live) stopLive(); }, 30000);
});
addEventListener("pagehide", () => commitPending());

/**
 * "It wasn't a mistake". scope "take": a word marked in the last recitation — only that recitation's record of it goes.
 * scope "all": the reciter clears the word's whole history (مراجعة أخطائي, or a past mistake shown on the page).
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

$("mic").onclick = () => {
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
  localStorage.setItem("tasmee.tour", "1");
  if (back) closeSheet();
  const cards: [string, string, string][] = [
    [ICON.book, "أهلاً بك في تلاوة", "مصحف يسمعك وأنت تقرأ من حفظك، ويتابعك كلمة كلمة، وينبّهك إذا أخطأت. يعمل بلا إنترنت، وصوتك لا يخرج من جوالك."],
    [ICON.mic, "اضغط المايك واقرأ", "من أي موضع، يعرف مكانك من أول كلمات. والكلمة الخاطئة أو الناقصة تتلوّن مكانها."],
    [ICON.target, "إذا نسيت آية أو انتقلت", "يوقفك حتى ترجع وتكمل، والكلمة والكلمتان والثلاث ينبّهك عليها فقط. وإن قصدت الانتقال فاضغط «تابع من هنا»، أو أوقف المايك وابدأ من جديد."],
    [ICON.grid, "ضغطة على الصفحة", "تخفي الأشرطة فوق وتحت لتأخذ الصفحة الشاشة كلها، وضغطة أخرى ترجعها."],
    [ICON.check, "اضغط مطوّلاً على كلمة", "تفتح آيتها: التفسير والاستماع والنسخ. وأثناء التلاوة يسجّل الضغط المطوّل خطأً بنفسك. وضغطة على رقم الآية تفتحها كذلك."],
    [ICON.eye, "زر العين", "يخفي الآيات فتظهر كلماتها مع قراءتك، وضغطة ثانية للتسميع بلا مصحف. وإن توقفت يفتح عليك كلمة أو آية."],
    [ICON.repeat, "الأوراد والإعدادات", "في الأوراد: ورد الحفظ، وورد الختمة، واختبرني، وخريطة الحفظ، والتذكيرات. وفي الإعدادات: مصحف المدينة أو التجويد، والوضع الليلي، والقارئ، وهذه التعليمات متى أردتها."],
  ];
  document.getElementById("tour-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "tour-ov";
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  let i = 0;
  const done = () => { ov.remove(); back?.(); };
  const draw = (dir = 0) => {
    const [icon, t, d] = cards[i], last = i === cards.length - 1;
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
  const where = `${surahName(na.s)} آية ${arNum(na.a)}`;
  held = { at, msg: `توقّف · أكمل من ${where}`, origin, kind, key: marked ? k : "" };
  $("live-chip").classList.add("held");
  $("live-txt").textContent = held.msg;
  if (settings.vibrate) navigator.vibrate?.([90, 60, 90]);
  toast(kind === "forgot"
    ? `<b>نسيت</b> · أكمل من ${where}<br><small>أو تابع من حيث أنت:</small> <button class="linkbtn" data-gohere>تابع من هنا</button>`
    : `<b>انتقلت إلى ${surahName(ca.s)} آية ${arNum(ca.a)}</b><br>أكمل من ${where}<br><small>أو تابع من حيث أنت:</small> <button class="linkbtn" data-gohere>تابع من هنا</button>`, "act", 5000);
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
  if (held && settings.jump === "follow") { held = null; heldBy = ""; $("live-chip").classList.remove("held"); } // the setting was changed mid-take
  if (held) {
    // back at the stop: a word near it, or evidence that began there after the stop (not the far place they were stopped in)
    const near = nearAnchor(held.at, here, fresh);
    caughtUp = !near && readOn(held.at, 40, held.origin);
    if (!caughtUp && !near) { $("live-txt").textContent = held.msg; return; }
    held = null; heldBy = ""; released = true;
    $("live-chip").classList.remove("held");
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
      const early = earlyOnly(lastPos) && here.id !== lastPos.id && ayahAt(lastPos.id - 1);
      if (early) mushaf.unsay([...wordsBetween({ id: lastPos.id, w: 1 }, lastPos)]);
      if (settings.jump !== "follow") { hold(kind, here, early ? back(lastPos, lastPos.w) : lastPos, okey); return; }
      // the reciter chose to be followed wherever they read: say where it went, and carry on from there
      if (kind === "moved") toast(`انتقلت إلى ${surahName(w.surah)} · آية ${arNum(w.ayah)}`, "", 1800);
      arrived = first;
    }
    cand = null;
  }
  $("live-txt").textContent = `${surahName(w.surah)} · آية ${arNum(w.ayah)}`;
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
    const gap = [...wordsBetween(anew ?? lastPos, cur)];
    // (one word the engine did not report on the way is taken as read; more than that is not)
    if (anew || caughtUp || gap.length <= 3) fill = gap;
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
  const seg = wirdSegment(p);
  const covered = (keys: string[]) => keys.filter((k) => mushaf.said.has(k)).length / Math.max(1, keys.length);
  const restartWith = (keys: string[]) => setTimeout(() => { if (!live) return; mushaf.unsay(keys); keys.forEach((k) => mushaf.setMark(k, null)); lastPos = null; lastOrigin = ""; unsure = []; held = null; heldBy = ""; stops = []; cand = null; run = 0; advancedFrom = 0; segPassed = ""; $("live-chip").classList.remove("held"); mushaf.setCurrent(null); quietUntil = Date.now() + 6000; blindDirty(); }, 900);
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
      if (settings.follow && p < TOTAL_PAGES) setTimeout(() => { if (live && mushaf.page === p) mushaf.go(p + 1); }, 900);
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
function syncSeg() {
  const s = mushaf ? wirdSegment(mushaf.page) : null;
  const e = s && s.half === 1 ? s.end : null;
  // at an ayah's end the mark goes after its number
  mushaf?.setSegEnd(e ? wkey(ayahAt(e.id).s, ayahAt(e.id).a, e.w === ayahAt(e.id).w.length ? 0 : e.w) : null);
}
let segPassed = ""; // the half-page end already counted (until the next repetition starts)

/** A full pass over a page of today's ورد: count it and tell the reciter. */
function onPagePass(p: number, half?: 1 | 2): { again: boolean } | null {
  const plan = loadPlan();
  if (!plan.enabled) return null;
  const r = recordPass(plan, p);
  if (!r.role) return null;
  syncReminder(); // what is left of today's wird has changed
  if (r.role === "new") {
    const t = target(plan);
    const what = half ? `${halfName(half)} من صفحة ${arNum(p)}` : `صفحة ${arNum(p)}`;
    if (r.done) {
      toast(r.reps === t ? `أتممت تكرار ${what} ${timesN(t)} ✓` : `${what}: ${timesN(r.reps!)}`, "", 3200);
      if (settings.vibrate) navigator.vibrate?.([40, 60, 40]);
      return { again: false };
    }
    toast(`التكرار ${arNum(r.reps!)} من ${arNum(t)}`, "", 2200);
    return { again: true };
  }
  toast(r.role === "near" ? `الجوار: صفحة ${arNum(p)} ✓` : `المراجعة: صفحة ${arNum(p)} ✓`, "", 2200);
  return { again: false };
}

function onChecker(e: CheckerEvent) {
  if (!settings.showMistakes) return;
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
    if (skip && !known && ks.length > SKIP_OK && settings.jump !== "follow" && live && !held && lastPos && run >= SETTLED && ord(lastPos) > ord(from0) && ord(at) < ord(from0)) {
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
      ? `<div class="result-head"><div class="big">${arNum(recited.length)}</div><div>آية تلوتها، تقبّل الله منك</div></div>`
      : `<div class="result-head ${list.length ? "bad" : ""}"><div class="big">${list.length ? arNum(list.length) : "✓"}</div>
        <div>${list.length ? (list.length === 1 ? "خطأ واحد" : list.length === 2 ? "خطآن" : list.length <= 10 ? "أخطاء" : "خطأً") : "تلاوة بلا أخطاء، بارك الله فيك"}</div></div>`;
    const body = openSheet("نتيجة التلاوة", `
      ${head}${prog && prog.total ? `<p class="meta-line" style="margin-bottom:6px">ورد اليوم: ${arNum(prog.done)} من ${arNum(prog.total)}</p>` : ""}
      ${hintsUsed ? `<p class="meta-line" style="color:var(--gilt)">فُتح عليك ${hintsUsed === 1 ? "مرة واحدة" : hintsUsed === 2 ? "مرتين" : hintsUsed <= 10 ? `${arNum(hintsUsed)} مرات` : `${arNum(hintsUsed)} مرة`}</p>` : ""}
      <p class="meta-line">${rangeText(recited)}<br>${pagesN(new Set(recited.map(pageOf)).size)} · ${plural(recited.length, "آية واحدة", "آيتان", "آيات", "آية")} · ${fmtDur(dur)}</p>
      ${list.length ? `<h3>الأخطاء</h3><p class="note">إذا كان التطبيق مخطئاً في أحدها فاحذفه بـ ✕ قبل الحفظ.</p>
        <ul class="list">${list.map((m) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? m.cls}</small></button><button class="dl-btn" data-dismiss="${wkey(m.s, m.a, m.w)}" aria-label="ليس خطأ، احذفه">${ICON.x}</button></div></li>`).join("")}</ul>` : ""}
      <div class="btns">
        <button class="btn primary" id="keep">${ICON.check} حفظ</button>
        <button class="btn" id="again">تلاوة جديدة</button>
        ${todayN ? `<button class="btn wide" id="today-err">راجع أخطاء اليوم (${arNum(todayN)})</button>` : ""}
      </div>`, { onClose: commitPending });
    const te = document.getElementById("today-err");
    if (te) te.onclick = () => { closeSheet(); reviewView("today"); };
    wireGo(body);
    body.querySelectorAll<HTMLElement>("[data-dismiss]").forEach((b) => (b.onclick = () => { dismissMistake(b.dataset.dismiss!); sheetClose = null; draw(); toast("حُذف الخطأ"); }));
    $("again").onclick = () => { closeSheet(); startLive(); };
    $("keep").onclick = () => { closeSheet(); toast("حُفظت التلاوة"); };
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
  $("mk-del").onclick = () => { dismissMistake(k, mushaf.marks.has(k) ? "take" : "all"); closeSheet(); toast("حُذف الخطأ"); };
  const more = document.getElementById("mk-more"); if (more && then) more.onclick = then;
  const cl = document.getElementById("mk-close"); if (cl) cl.onclick = closeSheet;
}

// ---------- ayah sheet ----------
/** The reciter marks a word as his own mistake after the take (the engine missed it). */
function recordOwnMistake(k: string) {
  const m = mistakeOf(k, "manual");
  if (pending && !pending.saved) pending.mistakes.push(m);
  else {
    const r = addManualMistake(m, pending?.sid ?? null);
    if (pending) { pending.mistakes.push(m); pending.sid ??= r.sid; pending.before = { ...(pending.before ?? {}), [k]: r.old }; }
  }
  mushaf.setMark(k, "manual");
  blindDirty();
  if (settings.heat) mushaf.setHeat(state.wscore ?? {});
  toast("سُجّل الخطأ", "", 1600);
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
      ${wk && !mushaf.marks.has(wk) ? `<button class="btn" id="a-err" style="color:var(--carmine)">${ICON.x} سجّل «${esc(ay.w[word - 1] ?? "")}» خطأ</button>` : ""}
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
        box.innerHTML = `<p class="note">يحتاج هذا التفسير اتصالاً بالإنترنت أول مرة لتحميل تفسير السورة، ثم يبقى محفوظاً في جوالك. أو حمّله كاملاً من زر «تحميل التفاسير» تحت.</p>`;
    }
  };
  document.querySelectorAll<HTMLElement>("#tf-tabs button").forEach((b) => (b.onclick = () => showTafsir(b.dataset.tf!)));
  showTafsir(TAFSIRS.some((t) => t.id === settings.tafsir) ? settings.tafsir : "muyassar");
  $("a-play").onclick = () => { closeSheet(); player.play(id); };
  $("a-rep").onclick = () => {
    closeSheet();
    const n = Math.max(5, settings.repeat);
    player.play(id, id, n);
    toast(`تُكرَّر الآية ${timesN(n)}`);
  };
  $("a-bm").onclick = () => {
    state.bookmarks = isBm ? bms.filter((b) => b !== id) : [...bms, id];
    closeSheet(); onPage(mushaf.page);
    toast(isBm ? "أُزيلت العلامة" : "حُفظت العلامة");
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
type Shell = { setReminders?(json: string, ask: boolean): void; takeOpen?(): string; saveBackup?(name: string, json: string): void; openBackup?(): void };
const shell = () => (window as unknown as { Shell?: Shell }).Shell;

// ---------- التذكيرات: as many as wanted, each with its time, days and kind ----------
type RemKind = "all" | "hifz" | "khatm" | "quiz";
type Rem = { on: boolean; h: number; m: number; days: number[]; kind: RemKind };
const REM_KINDS: [RemKind, string][] = [["all", "كل الأوراد"], ["hifz", "ورد الحفظ"], ["khatm", "ورد الختمة"], ["quiz", "اختبرني"]];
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
  const plan = ensureDay(loadPlan()), k = khatmToday(loadKhatm());
  const info: Record<string, { today: string; next: string; done: boolean }> = {};
  if (plan.enabled && plan.day) {
    const pr = dayProgress(plan);
    info.hifz = { today: summaryLine(plan), next: nextDaySummary(plan), done: pr.total > 0 && pr.done >= pr.total };
  }
  if (k.enabled) {
    const d = khatmDay(k);
    info.khatm = { today: `الختمة: ${pagesN(Math.max(0, d.goal - d.read))} من صفحة ${arNum(k.pos)}`, next: `الختمة: ${pagesN(Math.min(k.perDay, TOTAL_PAGES - k.pos + 1))} من صفحة ${arNum(k.pos)}`, done: d.met };
  }
  try { sh.setReminders(JSON.stringify({ items: loadRems(), day: todayKey(), info }), ask); } catch {}
}
const remSummary = () => {
  const on = loadRems().filter((r) => r.on);
  return on.length ? on.map((r) => `${String(r.h).padStart(2, "0").replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d])}:${String(r.m).padStart(2, "0").replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d])}`).join(" · ") : "لا تذكيرات";
};
function remindersSheet() {
  const rems = loadRems();
  openSheet("التذكيرات", `<div id="rem-list"></div>
    <div class="btns"><button class="btn" id="rem-add">+ أضف تذكيراً</button></div>
    <p class="note">لكل تذكير وقته وأيامه ونوعه. تذكير ورد الحفظ أو الختمة يخبرك بما بقي منه، ولا يصلك إن أتممته في يومه.</p>`, { back: hifzHub });
  const save = (ask = false) => { saveRems(rems); syncReminder(ask); };
  const draw = () => {
    $("rem-list").innerHTML = rems.length ? rems.map((r, i) => `<div class="rem-card${r.on ? "" : " off"}" data-i="${i}">
      <div class="rem-top"><input type="time" class="time" data-f="t" value="${String(r.h).padStart(2, "0")}:${String(r.m).padStart(2, "0")}" aria-label="الوقت">
        <select class="sel" data-f="kind" aria-label="نوع التذكير">${REM_KINDS.map(([k, n]) => `<option value="${k}" ${k === r.kind ? "selected" : ""}>${n}</option>`).join("")}</select>
        <button class="sw ${r.on ? "on" : ""}" data-f="on" role="switch" aria-checked="${r.on}" aria-label="تشغيل التذكير"></button></div>
      <div class="rem-days">${WEEK.map(([d, n]) => `<button data-d="${d}" class="${r.days.includes(d) ? "on" : ""}" aria-pressed="${r.days.includes(d)}">${n}</button>`).join("")}</div>
      <button class="linkbtn danger" data-f="del">حذف</button></div>`).join("") : `<p class="empty">لا تذكيرات بعد</p>`;
    $("rem-list").querySelectorAll<HTMLElement>(".rem-card").forEach((card) => {
      const r = rems[Number(card.dataset.i)];
      card.querySelector<HTMLInputElement>('[data-f="t"]')!.onchange = (e) => { const [h, m] = ((e.target as HTMLInputElement).value || "20:00").split(":").map(Number); r.h = h || 0; r.m = m || 0; save(); };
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
    save(true); draw(); toast("أُضيف تذكير، عدّل وقته وأيامه ونوعه");
  };
  draw();
}
/** a tapped reminder opens what it reminded of */
(window as unknown as { onOpenFrom: () => void }).onOpenFrom = () => {
  const o = shell()?.takeOpen?.() ?? "";
  if (o === "quiz") quizMe(); else if (o === "hifz") hifzSheet(); else if (o === "khatm") khatmSheet(); else if (o === "all") hifzHub();
};

function startWird() {
  const plan = ensureDay(loadPlan());
  if (!plan.day) return;
  const t = target(plan);
  const next = plan.day.newPages.find((p) => (plan.day!.reps[p] ?? 0) < t)
    ?? nearPages(plan).find((p) => !plan.day!.nearDone.includes(p))
    ?? plan.day.farPages.find((p) => !plan.day!.farDone.includes(p));
  if (!next) return toast("أتممت ورد اليوم، بارك الله فيك ✓");
  closeSheet();
  mushaf.go(next, false);
  if (plan.day.half && next === plan.day.newPages[0]) {
    const sp = pageSplit(next);
    if (sp) toast(plan.day.half === 1 ? `${halfName(1)}: إلى آية ${arNum(ayahAt(sp.id).a)} حيث العلامة الذهبية` : `${halfName(2)}: ابدأ بعد آية ${arNum(ayahAt(sp.id).a)}${sp.w < ayahAt(sp.id).w.length ? " (من منتصفها)" : ""}`, "", 3500);
  }
  // tell the engine which page is coming, so it locks on it from the first words
  setTimeout(() => startLive(pagePassage(next, next === plan.day!.newPages[0] ? plan.day!.half : undefined)), 300);
}

function hifzSheet() {
  const plan = ensureDay(loadPlan());
  if (!plan.enabled || !plan.day) return hifzSetup();
  const d = plan.day;
  const t = target(plan);
  const prog = dayProgress(plan);
  const pct = prog.total ? Math.round((prog.done / prog.total) * 100) : 0;
  const near = nearPages(plan);
  const chip = (p: number, done: boolean, kind: string) =>
    `<div class="pchip ${done ? "done" : ""}"><button class="pc-go" data-page="${p}"><b>${arNum(p)}</b><small>${pageLabel(p)}</small></button><button class="pc-tick" data-tick="${kind}:${p}" aria-label="${done ? "إلغاء الإنجاز" : "تمّت"}">${ICON.check}</button></div>`;
  const body = openSheet("ورد الحفظ", `
    <div class="ring-row"><svg viewBox="0 0 54 54"><circle class="rb" cx="27" cy="27" r="22"/><circle class="rf" cx="27" cy="27" r="22" pathLength="100" stroke-dasharray="${pct} 100"/></svg>
      <span><b>${pct >= 100 ? "أتممت ورد اليوم ✓" : `ورد اليوم: ${arNum(pct)}٪`}</b><small>${plan.memorized.length ? `محفوظك ${arNum(plan.memorized.length)} من ٦٠٤ صفحة` : "لم تكتمل أول صفحة بعد"}</small></span></div>
    <button class="btn primary wide" id="hz-go" style="width:100%">${ICON.mic} ابدأ ورد اليوم</button>

    <h3>الجديد${plan.reps ? ` · تكرار ${d.half ? "كل نصف" : "كل صفحة"} ${timesN(t)}` : ""}</h3>
    ${d.newPages.length ? d.newPages.map((p) => {
      const n = d.reps[p] ?? 0;
      const sp = d.half ? pageSplit(p) : null;
      const seg = sp ? (d.half === 1 ? `من أول الصفحة إلى آية ${arNum(ayahAt(sp.id).a)}` : `من بعد آية ${arNum(ayahAt(sp.id).a)} إلى آخر الصفحة`) : "";
      return `<div class="newcard ${n >= t ? "done" : ""}"><button class="nc-main" data-page="${p}"><span class="nc-pg">صفحة ${arNum(p)}${d.half ? ` · ${halfName(d.half)}` : ""}</span><span class="qtxt">${d.half === 2 && sp ? wordsAfter(sp) : pageFirstWords(p)}…</span><small>${seg || pageLabel(p)}</small></button>
        <div class="nc-count"><button data-rep="-1:${p}" aria-label="أنقص">−</button><output>${arNum(Math.min(n, t))}<small>/${arNum(t)}</small></output><button data-rep="1:${p}" aria-label="زد">+</button></div></div>`;
    }).join("") : `<p class="note">أكملت الحفظ إلى آخر الخطة. عدّل نقطة البداية من إعدادات الخطة لتكمل.</p>`}

    ${plan.near ? `<h3>الجوار · ${plan.near === 1 ? "آخر صفحة حفظتها" : `آخر ${pagesN(plan.near)} حفظتها`}</h3>${near.length ? `<div class="pchips">${near.map((p) => chip(p, d.nearDone.includes(p), "near")).join("")}</div>` : `<p class="note">تظهر هنا آخر الصفحات التي تحفظها.</p>`}` : ""}
    ${plan.far || plan.farBy === "days" ? `<h3>المراجعة · ${plan.farBy === "days" ? `تختم محفوظك كل ${plural(plan.farDays ?? 7, "يوم", "يومين", "أيام", "يوماً")}` : `${pagesN(plan.far)} يومياً بالتناوب`}</h3>${d.farPages.length ? `<div class="pchips">${d.farPages.map((p) => chip(p, d.farDone.includes(p), "far")).join("")}</div>` : `<p class="note">تبدأ المراجعة عندما يزيد محفوظك عن صفحات الجوار.</p>`}` : ""}

    <p class="note" style="margin-top:12px">يُحسب التكرار تلقائياً عندما تتلو الصفحة كاملة بالمايك، وتبقى الصفحة أمامك حتى تكمل العدد. ويمكنك الزيادة والإنقاص يدوياً.</p>
    <div class="btns">
      <button class="btn" id="hz-map">${ICON.grid} خريطة الحفظ</button>
      <button class="btn" id="hz-edit">${ICON.sliders} إعدادات الخطة</button>
    </div>`, { tall: true, back: hifzHub });
  wireGo(body);
  $("hz-go").onclick = startWird;
  $("hz-map").onclick = () => mapView(hifzSheet);
  $("hz-edit").onclick = () => hifzSetup(true);
  body.querySelectorAll<HTMLElement>("[data-rep]").forEach((b) => (b.onclick = () => {
    const [dv, pg] = b.dataset.rep!.split(":").map(Number);
    const pl = ensureDay(loadPlan());
    pl.day!.reps[pg] = Math.max(0, Math.min(t, (pl.day!.reps[pg] ?? 0) + dv));
    savePlan(pl); syncSeg(); syncReminder(); hifzSheet();
  }));
  body.querySelectorAll<HTMLElement>("[data-tick]").forEach((b) => (b.onclick = () => {
    const [kind, pgs] = b.dataset.tick!.split(":");
    const pg = Number(pgs);
    const pl = ensureDay(loadPlan());
    const list = kind === "near" ? pl.day!.nearDone : pl.day!.farDone;
    const i = list.indexOf(pg);
    if (i >= 0) list.splice(i, 1); else { list.push(pg); markReviewed(pl, pg); }
    savePlan(pl); syncSeg(); syncReminder(); hifzSheet();
  }));
}

function hifzSetup(edit = false) {
  const cur = loadPlan();
  const base = edit && cur.enabled ? cur : { ...DEFAULT_PLAN, start: 1, dir: 1 as const };
  let o: { start: number; startBy: "surah" | "page"; dir: 1 | -1; perDay: number; reps: number; near: number; far: number; farBy: "pages" | "days"; farDays: number; before: number } = { start: base.start, startBy: base.startBy ?? "surah", dir: base.dir, perDay: base.perDay, reps: base.reps, near: base.near, far: base.far, farBy: base.farBy ?? "pages", farDays: base.farDays ?? 7, before: 0 };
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
  // (a new plan asks about what is already memorized second, so that the review step can say what it comes to)
  const grp = (n: number, t: string, d: string, inner: string) => `<section class="grp" data-g="${[1, 3, 4, 2][n - 1]}"><h3>${t}</h3><p class="gd">${d}</p>${inner}</section>`;
  const body = openSheet(edit ? "إعدادات الخطة" : "خطة حفظ جديدة", `
    <div class="${edit ? "" : "wz"}">
    ${edit ? "" : `<div class="wz-top"><div class="wz-dots" id="wz-dots"></div><span id="wz-n"></span></div>`}
    ${grp(1, "من أين تبدأ؟", "اتجاه حفظك، والسورة أو الصفحة التي تبدأ منها.", `
      <div class="pick2" data-k="dir"><button data-v="1"><b>من الفاتحة</b><small>نحو الناس</small></button><button data-v="-1"><b>من الناس</b><small>نحو الفاتحة، سورةً سورة</small></button></div>
      <div class="set"><span>تبدأ من</span><div class="seg" id="sby"><button data-v="surah">أول سورة</button><button data-v="page">صفحة</button></div></div>
      <div class="set" id="row-su"><span>السورة</span><select class="sel" id="su">${surahs.map((x, i) => `<option value="${i + 1}" ${i + 1 === startSurah ? "selected" : ""}>${arNum(i + 1)}. ${x.name}</option>`).join("")}</select></div>
      <div class="set" id="row-pg"><span>الصفحة<small id="pg-su"></small></span><input class="sel pg-in" id="pg" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" value="${o.start}" aria-label="رقم صفحة البداية"></div>`)}
    ${grp(2, "كم تحفظ كل يوم؟", "الجديد: ما تحفظه اليوم وتكرره حتى يثبت.", `
      <div class="pick3" data-k="perDay"><button data-v="0.5"><b>نصف صفحة</b></button><button data-v="1"><b>صفحة</b></button><button data-v="2"><b>صفحتان</b></button></div>
      <div class="set"><span>تكرار الجديد<small>كم مرة تتلوه غيباً ليُحسب محفوظاً</small></span><div class="stepper"><button data-st="reps:-1" aria-label="أنقص التكرار">−</button><output id="o-reps"></output><button data-st="reps:1" aria-label="زد التكرار">+</button></div></div>`)}
    ${grp(3, "كيف تراجع؟", "الجوار: آخر ما حفظته، كل يوم. والمراجعة: محفوظك الأقدم بالتناوب.", `
      <div class="set"><span>الجوار<small>آخر كم صفحة حفظتها · الصفر يوقفه</small></span><div class="stepper"><button data-st="near:-1" aria-label="أنقص الجوار">−</button><output id="o-near"></output><button data-st="near:1" aria-label="زد الجوار">+</button></div></div>
      <div class="set"><span>المراجعة</span><div class="seg" id="farby"><button data-v="pages">بالصفحات</button><button data-v="days">بالأيام</button></div></div>
      <div class="set"><span id="far-lbl">صفحات كل يوم</span><div class="stepper"><button data-st="far:-1" aria-label="أنقص">−</button><output id="o-far"></output><button data-st="far:1" aria-label="زد">+</button></div></div>
      <p class="note calc" id="far-note"></p>`)}
    ${grp(4, edit ? "أضف محفوظاً سابقاً" : "هل عندك محفوظ سابق؟", edit ? "صفحات أو سور تحفظها من قبل: تدخل في المراجعة ويتجاوزها الجديد." : "يدخل في المراجعة ويتجاوزه الجديد. إن لم يكن عندك محفوظ فتجاوز هذه الخطوة.", `
      ${edit ? "" : `<p class="gq">ما قبل نقطة البداية<small id="before-note"></small></p>
      <div class="pick3" id="bmode"><button data-v="none"><b>لا شيء</b></button><button data-v="all"><b>كله</b><small id="bm-all"></small></button><button data-v="some"><b>بعضه</b></button></div>
      <div class="set" id="row-before"><span>كم صفحة منه<small>الأقرب إلى البداية</small></span><div class="stepper"><button data-st="before:-1" aria-label="أنقص محفوظك قبل البداية">−</button><input class="sel pg-in" id="o-before" type="number" inputmode="numeric" min="0" aria-label="عدد الصفحات"><button data-st="before:1" aria-label="زد محفوظك قبل البداية">+</button></div></div>`}
      <details class="scat" id="scat"><summary><span><b>من مواضع متفرقة</b><small id="scat-sum"></small></span><span class="chev">‹</span></summary>
        <div class="scat-range"><span>من صفحة</span><input class="sel pg-in" id="sc-a" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" aria-label="من صفحة"><span>إلى</span><input class="sel pg-in" id="sc-b" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" aria-label="إلى صفحة"><button class="btn" id="sc-add">أضف</button></div>
        <div class="scat-chips" id="sc-ranges"></div>
        <p class="note">أو اختر سوراً كاملة:</p>
        <div class="scat-list">${surahs.map((x, i) => `<label><input type="checkbox" data-su="${i + 1}"><span>${arNum(i + 1)}. ${x.name}</span></label>`).join("")}</div>
      </details>`)}
    ${edit ? "" : `<div class="wz-sum" id="wz-sum"></div>`}
    <div class="btns${edit ? "" : " wz-nav"}">
      ${edit ? "" : `<button class="btn" id="wz-prev">السابق</button><button class="btn primary" id="wz-next">التالي</button>`}
      <button class="btn primary wide" id="hz-save">${edit ? "حفظ التعديل" : "ابدأ الخطة"}</button>
      ${edit ? `<button class="btn wide" id="hz-del" style="color:var(--carmine)">حذف الخطة والبدء من جديد</button>` : ""}</div></div>`, { tall: true, back: edit ? hifzSheet : hifzHub });
  let step = 1;
  const STEPS = 4;
  let bMode: "none" | "all" | "some" = "none";
  const LIM: Record<string, [number, number]> = { reps: [0, 40], near: [0, 40], far: [0, 60], farDays: [1, 120], before: [0, 603] };
  // ---- scattered memorized pages: whole surahs, or page ranges ----
  const scSurahs = new Set<number>();
  const scRanges: [number, number][] = [];
  const lastPg = (su: number) => pageOf(ayahId(su, surahs[su - 1].n));
  const scPages = () => {
    const set = new Set<number>();
    for (const su of scSurahs) for (let pg = surahFirstPage(su); pg <= lastPg(su); pg++) set.add(pg);
    for (const [a, b] of scRanges) for (let pg = a; pg <= b; pg++) set.add(pg);
    return [...set].sort((a, b) => a - b);
  };
  // where the plan would start with what is chosen now, and how many pages come before it in this direction
  const startNow = () => {
    if (o.startBy === "page") { const pg = Math.round(Number($<HTMLInputElement>("pg").value)); return pg >= 1 && pg <= TOTAL_PAGES ? pg : 0; }
    return surahFirstPage(Number($<HTMLSelectElement>("su").value));
  };
  const maxBefore = () => { const st = startNow(); return st ? pagesBefore(o.dir, st, TOTAL_PAGES).length : 0; };
  const draw = () => {
    body.querySelectorAll<HTMLElement>("[data-k]").forEach((g) => g.querySelectorAll<HTMLElement>("button").forEach((b) => b.classList.toggle("on", String((o as unknown as Record<string, number>)[g.dataset.k!]) === b.dataset.v)));
    $("o-reps").textContent = o.reps ? arNum(o.reps) : "بلا";
    $("o-near").textContent = o.near ? arNum(o.near) : "موقوف";
    // المراجعة: pages a day, or a full pass over the older memorized pages every so many days
    const byDays = o.farBy === "days";
    body.querySelectorAll<HTMLElement>("#farby button").forEach((b) => b.classList.toggle("on", b.dataset.v === o.farBy));
    body.querySelectorAll<HTMLElement>('[data-st^="far"]').forEach((b) => (b.dataset.st = `${byDays ? "farDays" : "far"}:${b.dataset.st!.split(":")[1]}`));
    $("far-lbl").textContent = byDays ? "تختم محفوظك كل" : "صفحات كل يوم";
    $("o-far").textContent = byDays ? plural(o.farDays, "يوم", "يومين", "أيام", "يوماً") : o.far ? arNum(o.far) : "موقوفة";
    // what the choice comes to: by days → the pages a day it works out to; by pages → the days a full pass takes
    const st0 = startNow();
    const pv = previewReview({ start: st0 || o.start, dir: o.dir, near: o.near, before: Math.min(o.before, st0 ? pagesBefore(o.dir, st0, TOTAL_PAGES).length : 0), extra: scPages() }, edit && cur.enabled ? cur : undefined);
    const split = pv.mem ? `محفوظك ${pagesN(pv.mem)}${pv.near ? `، منها ${arNum(pv.near)} في الجوار` : ""}` : "لا محفوظ قديم بعد";
    const daysN = (n: number) => plural(n, "يوم واحد", "يومين", "أيام", "يوماً");
    $("far-note").textContent = byDays
      ? (pv.pool ? `= ${pagesN(Math.ceil(pv.pool / o.farDays))} كل يوم الآن (المراجعة على ${pagesN(pv.pool)}: ${split})، وتزيد كلما زاد حفظك`
                 : `= لا صفحات الآن (${split})، وتبدأ وتزيد كلما زاد حفظك`)
      : !o.far ? "المراجعة موقوفة"
      : (pv.pool ? `= تختم المراجعة كل ${daysN(Math.ceil(pv.pool / o.far))} الآن (المراجعة على ${pagesN(pv.pool)}: ${split})، وتطول المدة كلما زاد حفظك`
                 : `= لا شيء للمراجعة الآن (${split})`);
    const mb = maxBefore();
    LIM.before = [0, mb];
    if (o.before > mb) o.before = mb;
    if (!edit) {
      // none, all of it, or some: the number is typed or stepped only for "some"
      if (bMode === "all") o.before = mb;
      if (bMode === "none") o.before = 0;
      const ob = $<HTMLInputElement>("o-before"); if (document.activeElement !== ob) ob.value = String(o.before);
      ob.max = String(mb);
      $("bm-all").textContent = mb ? pagesN(mb) : "";
      body.querySelectorAll<HTMLElement>("#bmode button").forEach((b) => { b.classList.toggle("on", b.dataset.v === bMode); (b as HTMLButtonElement).disabled = !mb && b.dataset.v !== "none"; });
      $("row-before").hidden = bMode !== "some" || !mb;
      $("before-note").textContent = mb ? "" : " · لا صفحات قبل البداية في هذا الاتجاه";
    }
    const sc = scPages();
    $("scat-sum").textContent = sc.length ? `اخترت ${pagesN(sc.length)}` : "سور كاملة أو صفحات من أي مكان";
    $("sc-ranges").innerHTML = scRanges.map(([a, b], i) => `<button class="pill" data-rm="${i}">${a === b ? `صفحة ${arNum(a)}` : `${arNum(a)}–${arNum(b)}`} ✕</button>`).join("");
    $("sc-ranges").querySelectorAll<HTMLElement>("[data-rm]").forEach((x) => (x.onclick = () => { scRanges.splice(Number(x.dataset.rm), 1); draw(); }));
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
        <li><span>الجديد</span><span>${o.perDay === 0.5 ? "نصف صفحة" : pagesN(o.perDay)} يومياً${o.reps ? ` · تكرار ${arNum(o.reps)}` : ""}</span></li>
        <li><span>الجوار</span><span>${o.near ? `آخر ${pagesN(o.near)}` : "موقوف"}</span></li>
        <li><span>المراجعة</span><span>${rev}</span></li>
        <li><span>محفوظك السابق</span><span>${pv.mem ? pagesN(pv.mem) : "لا شيء"}</span></li></ul>`;
    }
  };
  if (!edit) {
    $("wz-next").onclick = () => {
      if (step === 1 && !startNow()) return toast("اكتب رقم صفحة من ١ إلى ٦٠٤");
      step = Math.min(STEPS, step + 1); draw(); body.scrollTop = 0;
    };
    $("wz-prev").onclick = () => { step = Math.max(1, step - 1); draw(); body.scrollTop = 0; };
  }
  body.querySelectorAll<HTMLElement>("#sby button").forEach((b) => (b.onclick = () => { o.startBy = b.dataset.v as "surah" | "page"; draw(); }));
  if (!edit) {
    body.querySelectorAll<HTMLElement>("#bmode button").forEach((b) => (b.onclick = () => { bMode = b.dataset.v as typeof bMode; if (bMode === "some" && (o.before === 0 || o.before === maxBefore())) o.before = Math.min(20, maxBefore()); draw(); }));
    $<HTMLInputElement>("o-before").oninput = (e) => { const v = Math.round(Number((e.target as HTMLInputElement).value)); if (v >= 0) { o.before = Math.min(v, maxBefore()); draw(); } };
  }
  body.querySelectorAll<HTMLElement>("#farby button").forEach((b) => (b.onclick = () => { o.farBy = b.dataset.v as "pages" | "days"; draw(); }));
  $("pg").oninput = draw;
  $("su").onchange = draw;
  body.querySelectorAll<HTMLInputElement>("[data-su]").forEach((c) => (c.onchange = () => { const su = Number(c.dataset.su); if (c.checked) scSurahs.add(su); else scSurahs.delete(su); draw(); }));
  $("sc-add").onclick = () => {
    let a = Math.round(Number($<HTMLInputElement>("sc-a").value)), b = Math.round(Number($<HTMLInputElement>("sc-b").value) || a);
    if (a > b) [a, b] = [b, a];
    if (!(a >= 1 && b <= TOTAL_PAGES)) return toast("اكتب أرقام صفحات من ١ إلى ٦٠٤");
    scRanges.push([a, b]); $<HTMLInputElement>("sc-a").value = ""; $<HTMLInputElement>("sc-b").value = ""; draw();
  };
  body.querySelectorAll<HTMLElement>("[data-k]").forEach((g) => g.querySelectorAll<HTMLElement>("button").forEach((b) => (b.onclick = () => {
    const v = Number(b.dataset.v);
    if (g.dataset.k === "dir" && v !== o.dir) {
      // the other direction starts at the other end: الفاتحة ↔ الناس (unless another surah or page was picked)
      const su = $<HTMLSelectElement>("su"), pg = $<HTMLInputElement>("pg");
      if (su.value === (v === -1 ? "1" : "114")) su.value = v === -1 ? "114" : "1";
      if (pg.value === (v === -1 ? "1" : String(TOTAL_PAGES)) || !pg.value) pg.value = v === -1 ? String(TOTAL_PAGES) : "1";
    }
    (o as unknown as Record<string, number>)[g.dataset.k!] = v; draw();
  })));
  // keeping a − or + pressed keeps counting
  let wait = 0, tick = 0;
  const release = () => { clearTimeout(wait); clearInterval(tick); };
  body.querySelectorAll<HTMLElement>("[data-st]").forEach((b) => {
    const step = () => { const [k, dv] = b.dataset.st!.split(":"); const [lo, hi] = LIM[k]; (o as unknown as Record<string, number>)[k] = Math.max(lo, Math.min(hi, (o as unknown as Record<string, number>)[k] + Number(dv))); draw(); };
    b.onclick = step;
    b.onpointerdown = () => { release(); wait = window.setTimeout(() => (tick = window.setInterval(() => (b.isConnected ? step() : release()), 70)), 400); };
    b.onpointerup = b.onpointerleave = b.onpointercancel = release;
  });
  $("hz-save").onclick = () => {
    if (o.startBy === "page") {
      const pg = Math.round(Number($<HTMLInputElement>("pg").value));
      if (!(pg >= 1 && pg <= TOTAL_PAGES)) { toast("اكتب رقم صفحة من ١ إلى ٦٠٤"); return; }
      o.start = pg;
    } else {
      // backwards (from الناس) too, a surah is memorized from its first page to its last, then the surah before it
      o.start = surahFirstPage(Number($<HTMLSelectElement>("su").value));
    }
    release();
    setupPlan({ ...o, startSurah: o.startBy === "surah" ? Number($<HTMLSelectElement>("su").value) : undefined, extra: scPages() }, edit && cur.enabled ? cur : undefined);
    syncSeg();
    syncReminder();
    toast(edit ? "حُفظت إعدادات الخطة" : "بدأت خطة الحفظ، وفّقك الله");
    hifzSheet();
  };
  const del = document.getElementById("hz-del");
  if (del) del.onclick = () => {
    if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "اضغط مرة أخرى للتأكيد"; return; }
    // the reminder is for the khatm wird too: it stays as it was set
    savePlan({ ...DEFAULT_PLAN, memorized: [], lastRev: {}, reminder: cur.reminder }); syncSeg(); syncReminder(); toast("حُذفت الخطة"); hifzSetup();
  };
  draw();
}

/** خريطة الحفظ: every page of the mushaf, coloured by how well it is held. */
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
    for (let pg = a; pg <= b; pg++) cells += `<button class="${cls(pg)}" data-page="${pg}" title="${pg}"></button>`;
    return `<div class="jrow"><span class="jn">${arNum(j + 1)}</span><div class="cells">${cells}</div></div>`;
  }).join("");
  const weak = [...mem].filter((pg) => info.get(pg)?.err).length;
  const NOTE = "كل مربع صفحة، وكل سطر جزء. اضغط على أي مربع لتذهب إلى صفحته.";
  const body = openSheet("خريطة الحفظ", `
    <div class="hero-stats"><div><b id="mp-n">${arNum(mem.size)}</b><small>صفحة محفوظة</small></div><div><b id="mp-pc">${arNum(Math.round((mem.size / 604) * 1000) / 10)}٪</b><small>من المصحف</small></div><div><b>${arNum(weak)}</b><small>تحتاج تثبيتاً</small></div></div>
    <div class="btns" style="margin:10px 0 4px"><button class="btn" id="mp-edit">${ICON.grid} تعديل المحفوظ</button></div>
    <div class="legend map-legend"><span><i class="c-strong"></i>متقنة</span><span><i class="c-weak"></i>فيها أخطاء</span><span><i class="c-old"></i>لم تُراجع منذ ٣ أسابيع</span><span><i class="c-mem"></i>محفوظة</span><span><i class="c-new"></i>جديد اليوم</span><span><i class="c-read"></i>تلوتها</span></div>
    <div class="map" id="map">${rows}</div>
    <p class="note" id="mp-note">${NOTE}</p>`, { tall: true, back });
  wireGo(body);
  // editing: a tap adds the page to what is memorized, or takes it out (out of الجوار and المراجعة with it)
  const edit = $("mp-edit");
  let editing = false;
  edit.onclick = () => {
    editing = !editing;
    edit.innerHTML = editing ? `${ICON.check} تم` : `${ICON.grid} تعديل المحفوظ`;
    edit.classList.toggle("primary", editing);
    $("map").classList.toggle("editing", editing);
    $("mp-note").textContent = editing ? `اضغط على صفحة لتضيفها إلى محفوظك، أو على صفحة محفوظة لتزيلها منه. الصفحة المزالة تخرج من الجوار والمراجعة.${loadPlan().enabled ? "" : " وحين تبدأ خطة الحفظ تتجاوز هذه الصفحات وتراجعها."}` : NOTE;
    if (editing) $("map").scrollIntoView({ block: "start", behavior: "smooth" });
  };
  $("map").addEventListener("click", (ev) => {
    if (!editing) return;
    const b = (ev.target as HTMLElement).closest<HTMLElement>("[data-page]");
    if (!b) return;
    ev.stopPropagation(); ev.preventDefault(); // (not to the page: that is the map's tap when not editing)
    const pg = Number(b.dataset.page);
    const pl = ensureDay(loadPlan());
    if (pl.day?.newPages.includes(pg)) return toast("هذه صفحة حفظك الجديد لليوم");
    const i = pl.memorized.indexOf(pg);
    if (i >= 0) {
      pl.memorized.splice(i, 1); delete pl.lastRev[pg]; mem.delete(pg);
      if (pl.day) { pl.day.farPages = pl.day.farPages.filter((x) => x !== pg); pl.day.farDone = pl.day.farDone.filter((x) => x !== pg); pl.day.nearDone = pl.day.nearDone.filter((x) => x !== pg); }
    } else { pl.memorized.unshift(pg); mem.add(pg); } // memorized earlier, elsewhere: the oldest (into المراجعة, not الجوار)
    savePlan(pl); syncSeg(); syncReminder();
    b.className = cls(pg);
    $("mp-n").textContent = arNum(mem.size);
    $("mp-pc").textContent = `${arNum(Math.round((mem.size / 604) * 1000) / 10)}٪`;
  }, true);
}

// ---------- index ----------
function indexSheet() {
  const here = surahOfPage(mushaf.page);
  const body = openSheet("الفهرس", `
    <div class="tabs" id="tabs"><button data-t="surah" class="on">السور</button><button data-t="juz">الأجزاء</button></div>
    <div id="ix"></div>`, { tall: true });
  const ix = $("ix");
  const draw = (t: string) => {
    body.querySelectorAll<HTMLElement>("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    ix.innerHTML = t === "surah"
      ? `<ul class="list">${surahs.map((s, i) => `<li><button class="row${i + 1 === here ? " here" : ""}" data-page="${surahFirstPage(i + 1)}"><span class="num"><span>${arNum(i + 1)}</span></span><span class="main"><b>${s.name}</b><small>${s.mk ? "مكية" : "مدنية"} · ${arNum(s.n)} آية</small></span><span class="aside">ص ${arNum(surahFirstPage(i + 1))}</span></button></li>`).join("")}</ul>`
      : `<ul class="list">${Array.from({ length: 30 }, (_, j) => {
        const p = juzFirstPage(j + 1); const a = ayahAt(pageRange(p)[0]);
        return `<li><button class="row" data-page="${p}"><span class="num"><span>${arNum(j + 1)}</span></span><span class="main"><b>الجزء ${arNum(j + 1)}</b><small>يبدأ من ${surahName(a.s)} ${arNum(a.a)}</small></span><span class="aside">ص ${arNum(p)}</span></button></li>`;
      }).join("")}</ul>`;
    wireGo(ix);
    if (t === "surah") ix.querySelector(".row.here")?.scrollIntoView({ block: "center" });
  };
  body.querySelectorAll<HTMLElement>("#tabs button").forEach((b) => (b.onclick = () => draw(b.dataset.t!)));
  draw("surah");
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
  if (r === "khatm") toast(`<b>ختمت القرآن، تقبّل الله منك</b><br><small>هذه ختمتك رقم ${arNum(k.done)}، وتبدأ الختمة التالية من الفاتحة</small>`, "", 6000);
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
    <p class="note">تُحسب الصفحة عندما تتلوها إلى آخرها بالمايك، وتنتقل الختمة إلى التي بعدها. وإذا قرأت من المصحف بلا مايك علّمها يدوياً.</p>
    <div class="btns">
      <button class="btn" id="kh-mark">${ICON.check} قرأت صفحة ${arNum(k.pos)}</button>
      <button class="btn" id="kh-edit">${ICON.sliders} إعدادات الختمة</button>
    </div>`, { tall: true, back: hifzHub });
  $("kh-go").onclick = () => khatmGo(k);
  $("kh-mark").onclick = () => {
    const kk = loadKhatm();
    const r = khatmPass(kk, kk.pos);
    if (r === "khatm") toast(`<b>ختمت القرآن، تقبّل الله منك</b>`, "", 5000);
    syncReminder();
    khatmSheet();
  };
  $("kh-edit").onclick = () => khatmSetup(true);
}
function khatmSetup(edit = false) {
  const cur = loadKhatm();
  let per = edit ? cur.perDay : 20;
  let from = edit ? cur.pos : 1;
  const DAYS = [7, 10, 15, 20, 30, 60];
  const body = openSheet(edit ? "إعدادات الختمة" : "ورد الختمة", `
    ${edit ? "" : `<p class="note">حدّد كم تقرأ كل يوم، ويتابع التطبيق تلاوتك صفحة صفحة حتى تختم، ثم يبدأ ختمة جديدة.</p>`}
    <div class="set"><span>أختم خلال<small>يحسب عدد الصفحات اليومية</small></span><div class="seg" id="kh-days">${DAYS.map((n) => `<button data-v="${n}">${arNum(n)}</button>`).join("")}</div></div>
    <div class="set"><span>صفحات يومياً</span><div class="stepper"><button data-st="-1" aria-label="أنقص الصفحات">−</button><output id="kh-per"></output><button data-st="1" aria-label="زد الصفحات">+</button></div></div>
    <div class="set"><span>${edit ? "الصفحة التالية" : "تبدأ من صفحة"}<small id="kh-from-su"></small></span><input class="sel pg-in" id="kh-from" type="number" inputmode="numeric" min="1" max="${TOTAL_PAGES}" value="${from}" aria-label="صفحة البداية"></div>
    <p class="note" id="kh-sum"></p>
    <div class="btns"><button class="btn primary wide" id="kh-save">${edit ? "حفظ التعديل" : "ابدأ الختمة"}</button>
    ${edit ? `<button class="btn wide" id="kh-del" style="color:var(--carmine)">إيقاف ورد الختمة</button>` : ""}</div>`, { tall: true, back: edit ? khatmSheet : hifzHub });
  const draw = () => {
    from = Math.round(Number($<HTMLInputElement>("kh-from").value));
    const ok = from >= 1 && from <= TOTAL_PAGES;
    $("kh-per").textContent = arNum(per);
    $("kh-from-su").textContent = ok ? surahName(surahOfPage(from)) : "من ١ إلى ٦٠٤";
    body.querySelectorAll<HTMLElement>("#kh-days button").forEach((b) => b.classList.toggle("on", Math.ceil(TOTAL_PAGES / Number(b.dataset.v)) === per));
    const days = ok ? Math.ceil((TOTAL_PAGES - from + 1) / per) : 0;
    // a juz is twenty pages: say so only when the amount is close to a round number of them
    const juz = per / 20;
    const jz = Math.abs(juz - 0.5) < 0.06 ? "قرابة نصف جزء" : juz >= 0.95 && Math.abs(juz - Math.round(juz)) < 0.13 ? `قرابة ${plural(Math.round(juz), "جزء", "جزأين", "أجزاء", "جزءاً")}` : "";
    $("kh-sum").textContent = ok ? `تختم بعد ${plural(days, "يوم واحد", "يومين", "أيام", "يوماً")} إن شاء الله، ويكون ورد اليوم ${pagesN(per)}${jz ? ` (${jz})` : ""}.` : "";
  };
  body.querySelectorAll<HTMLElement>("#kh-days button").forEach((b) => (b.onclick = () => { per = Math.ceil(TOTAL_PAGES / Number(b.dataset.v)); draw(); }));
  body.querySelectorAll<HTMLElement>("[data-st]").forEach((b) => (b.onclick = () => { per = Math.max(1, Math.min(TOTAL_PAGES, per + Number(b.dataset.st))); draw(); }));
  $("kh-from").oninput = draw;
  $("kh-save").onclick = () => {
    if (!(from >= 1 && from <= TOTAL_PAGES)) return toast("اكتب رقم صفحة من ١ إلى ٦٠٤");
    if (edit) { const k = loadKhatm(); const moved = k.pos !== from; k.perDay = per; k.pos = from; if (moved) k.dayStart = from; saveKhatm(k); toast("حُفظت إعدادات الختمة"); }
    else { startKhatm(per, from); toast("بدأت الختمة، يسّرها الله لك"); }
    syncReminder();
    khatmSheet();
  };
  const del = document.getElementById("kh-del");
  if (del) del.onclick = () => {
    if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "اضغط مرة أخرى للتأكيد"; return; }
    saveKhatm({ ...loadKhatm(), enabled: false }); syncReminder(); toast("أوقفت ورد الختمة"); hifzHub();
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
  const body = openSheet("الأوراد", `
    <h3 class="wh">ورد اليوم</h3>
    ${card("hifz", ICON.book, "ورد الحفظ", plan.enabled, hDone, hDone ? "أتممت ورد اليوم" : `${arNum(hp.done)} من ${arNum(hp.total)} اليوم`, hp.done, hp.total, "الجديد والجوار والمراجعة")}
    ${card("khatm", ICON.repeat, "ورد الختمة", k.enabled, kd.met, kd.met ? "أتممت ورد اليوم" : `${arNum(kd.read)} من ${arNum(kd.goal)} صفحة · التالية ${arNum(k.pos)}`, kd.read, kd.goal, "اختم القرآن بورد يومي تحدده")}
    <h3 class="wh">أدوات</h3>
    <div class="wgrid">
      ${tile("resume", ICON.play, "أكمل تلاوتي", last ? `${surahName(ayahAt(last).s)} ${arNum(ayahAt(last).a)}` : "")}
      ${tile("quiz", ICON.target, "اختبرني")}
      ${tile("map", ICON.grid, "خريطة الحفظ", plan.memorized.length ? pagesN(plan.memorized.length) : "")}
      ${tile("progress", ICON.chart, "تقدّمي", st.streak > 1 ? `${plural(st.streak, "", "يومان", "أيام", "يوماً")} متتالية` : "")}
      ${tile("review", ICON.x, "أخطائي", st.weak.length ? plural(st.weak.length, "موضع", "موضعان", "مواضع", "موضعاً") : "")}
      ${shell()?.setReminders ? tile("rem", ICON.bell, "التذكيرات", loadRems().some((r) => r.on) ? remSummary() : "") : ""}
    </div>`);
  wireFeatureRows(body);
}
function featuresSheet() {
  const row = (f: string, icon: string, t: string, sub: string) =>
    `<li><button class="frow" data-f="${f}"><span class="ti">${icon}</span><span class="main"><b>${t}</b><small>${sub}</small></span><span class="chev">‹</span></button></li>`;
  const body = openSheet("المزايا", `<ul class="flist">
    ${row("downloads", ICON.down, "التحميلات", job ? `جارٍ التحميل… ${arNum(Math.round((job.done / job.total) * 100))}٪` : "التلاوات والمصاحف والتفاسير بلا إنترنت")}
    ${row("bookmarks", ICON.bm, "العلامات", state.bookmarks.length ? `${arNum(state.bookmarks.length)} علامة` : "لا علامات بعد")}
    ${row("listen", ICON.headph, "استمع لهذه الصفحة", reciterName(settings.reciter))}
  </ul>`);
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
    else if (f === "map") mapView();
    else if (f === "quiz") quizMe();
    else if (f === "rem") remindersSheet();
    else if (f === "progress") progressView();
    else if (f === "review") reviewView();
    else if (f === "downloads") downloadsView(featuresSheet);
    else if (f === "bookmarks") bookmarksView();
    else if (f === "listen") {
      if (live || starting) return toast("أوقف التلاوة أولاً ثم استمع");
      closeSheet(); const [from, to] = pageRange(mushaf.page); player.play(from, to);
    }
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
function quizMe() {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  const plan = loadPlan();
  let pages = plan.memorized;
  if (!pages.length) pages = [...new Set(state.covered.map(pageOf))];
  if (!pages.length) return toast("احفظ أو اتلُ شيئاً أولاً، ثم أختبرك فيه");
  const { id, why } = quizPick(pages);
  const pg = pageOf(id);
  const ay = ayahAt(id);
  const shown = ay.w.slice(0, Math.min(3, ay.w.length)).map((_, i) => wkey(ay.s, ay.a, i + 1));
  closeSheet();
  if (!settings.veil) { settings.veil = true; saveSettings(); syncVeil(); }
  mushaf.go(pg);
  toast(`<b>اختبار</b> · ${surahName(ay.s)} آية ${arNum(ay.a)}<br>ابدأ من: «${esc(ay.w.slice(0, 3).join(" "))}» وأكمل${why ? `<br><small>${why}</small>` : ""}`, "", 6000);
  startLive(passageFrom(id)).then(() => { if (live) { mushaf.markHint(shown); blindDirty(); } });
}

function progressView() {
  const st = stats();
  const days: string[] = [];
  const today = st.dayKey(Date.now());
  const start = new Date(); start.setHours(12, 0, 0, 0); start.setDate(start.getDate() - (16 * 7 - 1));
  for (let i = 0; i < 16 * 7; i++) {
    const day = new Date(start); day.setDate(start.getDate() + i);
    const k = st.dayKey(day.getTime());
    const min = (st.byDay.get(k) ?? 0) / 60000;
    const l = min === 0 ? "" : min < settings.goal / 2 ? "l1" : min < settings.goal ? "l2" : "l3";
    days.push(`<i class="${l}${k === today ? " today" : ""}"></i>`);
  }
  const pct = (st.covered / 6236) * 100;
  const gp = Math.min(100, (st.todayMin / settings.goal) * 100);
  const recent = state.sessions.filter((s) => s.ayahs.length).slice(-20).reverse();
  const body = openSheet("تقدّمي", `
    <div class="ring-row"><svg viewBox="0 0 54 54"><circle class="rb" cx="27" cy="27" r="22"/><circle class="rf" cx="27" cy="27" r="22" pathLength="100" stroke-dasharray="${gp} 100"/></svg>
      <span><b>${arNum(Math.round(st.todayMin))} من ${arNum(settings.goal)} دقيقة اليوم</b><small>${gp >= 100 ? "أتممت هدف اليوم" : "تغيّر الهدف من الإعدادات"}</small></span></div>
    <div class="hero-stats">
      <div><b>${arNum(st.streak)}</b><small>أيام متتالية</small></div>
      <div><b>${arNum(Math.round(st.totalMin))}</b><small>دقيقة إجمالاً</small></div>
      <div><b>${arNum(st.sessions)}</b><small>جلسة</small></div>
    </div>
    <h3>آخر ١٦ أسبوعاً</h3>
    <div class="heat">${days.join("")}</div>
    <h3>ما سمّعته من القرآن</h3>
    <div class="bar"><i style="width:${Math.max(pct, st.covered ? 1 : 0)}%"></i></div>
    <div class="khatma"><span>${arNum(st.covered)} من ٦٢٣٦ آية</span><span>${arNum(Math.round(pct * 10) / 10)}٪</span></div>
    <h3>الجلسات الأخيرة</h3>
    ${recent.length ? `<ul class="list">${recent.map((s) => `<li><button class="row" data-go="${s.ayahs.length ? Math.min(...s.ayahs) : 1}"><span class="main"><b>${rangeText(s.ayahs)}</b><small>${new Date(s.start).toLocaleDateString("ar-AE-u-nu-arab", { weekday: "long", day: "numeric", month: "long" })} · ${fmtDur(s.ms)}</small></span><span class="chip ${s.mistakes.length ? "wrong_word" : "added_word"}">${s.mistakes.length ? plural(s.mistakes.length, "خطأ", "خطآن", "أخطاء", "خطأ") : "متقن"}</span></button></li>`).join("")}</ul>` : `<p class="empty">لا جلسات بعد. اضغط زر المايكروفون وابدأ التلاوة من أي صفحة.</p>`}
  `, { back: hifzHub });
  wireGo(body);
}

/** every word mistaken today (in the takes already saved), once each, in the mushaf's order */
function todayMistakes(): Mistake[] {
  const key = todayKey(), by = new Map<string, Mistake>();
  for (const se of state.sessions) if (todayKey(se.start) === key) for (const m of se.mistakes) by.set(wkey(m.s, m.a, m.w), m);
  return [...by.values()].sort((x, y) => ayahId(x.s, x.a) - ayahId(y.s, y.a) || x.w - y.w);
}
function reviewView(tab: "weak" | "today" = "weak") {
  const st = stats();
  const today = todayMistakes();
  const seg = `<div class="seg wide" id="rv-tab"><button data-v="weak" class="${tab === "weak" ? "on" : ""}">الأكثر تكراراً</button><button data-v="today" class="${tab === "today" ? "on" : ""}">اليوم${today.length ? ` (${arNum(today.length)})` : ""}</button></div>`;
  const rows = tab === "today"
    ? (today.length
      ? `<p class="note">ما أخطأت فيه اليوم. اضغط على الموضع لتذهب إليه وتعيد تلاوته.</p>
         <ul class="list">${today.map((m) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? ""}</small></button></div></li>`).join("")}</ul>`
      : `<p class="empty">لا أخطاء اليوم.</p>`)
    : st.weak.length
    ? `<p class="note">الكلمات التي أخطأت فيها أكثر من غيرها. اضغط على الموضع لتذهب إليه، وامسحه إذا أتقنته.</p>
       <ul class="list">${st.weak.map(({ m, n }) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? ""} · ${timesN(n)}</small></button><button class="dl-btn" data-forget="${m.s}:${m.a}:${m.w}" aria-label="مسح هذا الخطأ">${ICON.x}</button></div></li>`).join("")}</ul>
       <div class="btns"><button class="btn wide" id="forget-all" style="color:var(--carmine)">مسح كل الأخطاء</button></div>`
    : `<p class="empty">لا أخطاء للمراجعة. تظهر هنا الكلمات التي تتكرر أخطاؤك فيها بعد جلسات التلاوة.</p>`;
  const body = openSheet("مراجعة أخطائي", seg + rows, { back: hifzHub });
  body.querySelectorAll<HTMLElement>("#rv-tab button").forEach((b) => (b.onclick = () => reviewView(b.dataset.v as "weak" | "today")));
  wireGo(body);
  body.querySelectorAll<HTMLElement>("[data-forget]").forEach((b) => (b.onclick = () => {
    const [s0, a, w] = b.dataset.forget!.split(":").map(Number);
    dismissMistake(wkey(s0, a, w), "all");
    b.closest("li")?.remove();
    toast("مُسح الخطأ");
    if (!body.querySelector("[data-forget]")) reviewView(tab);
  }));
  const all = document.getElementById("forget-all");
  if (all) all.onclick = () => {
    if (!all.dataset.sure) { all.dataset.sure = "1"; all.textContent = "اضغط مرة أخرى للتأكيد"; return; }
    forgetAllMistakes(); [...mushaf.marks.keys()].forEach((k) => mushaf.setMark(k, null)); mushaf.setHeat(settings.heat ? state.wscore ?? {} : {}); toast("مُسحت كل الأخطاء"); reviewView();
  };
}

function bookmarksView() {
  const b = state.bookmarks;
  const body = openSheet("العلامات", b.length
    ? `<ul class="list">${b.slice().reverse().map((id) => { const a = ayahAt(id); return `<li><button class="row" data-go="${id}"><span class="main"><span class="qtxt">${esc(a.w.slice(0, 7).join(" "))}${a.w.length > 7 ? "…" : ""}</span><small>${surahName(a.s)} · آية ${arNum(a.a)} · صفحة ${arNum(pageOf(id))}</small></span></button></li>`; }).join("")}</ul>`
    : `<p class="empty">لا علامات بعد. اضغط رمز العلامة أعلى الصفحة، أو اضغط على آية واختر «علامة مرجعية».</p>`, { back: featuresSheet });
  wireGo(body);
}

let unJob: (() => void) | null = null;
let dlBack: () => void = featuresSheet;
function downloadsView(back?: () => void) {
  if (back) dlBack = back;
  const body = openSheet("التحميلات", `
    <h3 style="margin-top:0">المصاحف</h3>
    <p class="note">مصحف التطبيق موجود دائماً. المصاحف المطبوعة تُحمَّل صفحاتها عند فتحها، أو حمّلها كاملة لتقرأ بلا إنترنت.</p>
    <ul class="list" id="ms-list"></ul>
    <h3>التفاسير</h3>
    <p class="note">الميسر موجود في التطبيق. والسعدي وابن كثير والطبري يُحمَّل تفسير كل سورة عند فتحه أول مرة، أو حمّل الكتاب كاملاً لتقرأه بلا إنترنت.</p>
    <ul class="list" id="tf-list"></ul>
    <h3>التلاوات</h3>
    <p class="note">حمّل تلاوة قارئ لتستمع إليها بلا إنترنت. تُحفظ داخل التطبيق.</p>
    <div id="job"></div>
    <ul class="list">${RECITERS.map(([r, n]) => {
      const d = downloaded(r);
      return `<li><button class="row rec-row" data-rec="${r}"><span class="main"><b>${n}${r === settings.reciter ? ' <span class="pill ok">القارئ الحالي</span>' : ""}</b><small>${d.surahs.length ? `${arNum(d.surahs.length)} من ١١٤ سورة · ${fmtMB(d.bytes)}` : "غير محمّل"}</small></span>${ICON.down.replace("<svg", '<svg style="color:var(--frame)"')}</button></li>`;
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
  const rows = await Promise.all(MUSHAFS.map(async (m) => {
    const have = await downloadedPages(m.id), j = msJobs.get(m.id);
    const sub = j ? (j.err ? esc(j.err) : loadingText(j.done, 604)) : have >= 604 ? "محمّل كاملاً" : have ? `${arNum(have)} من ٦٠٤ صفحة · ${m.size}` : m.size;
    const del = `<button class="linkbtn danger" data-msd="${m.id}">حذف</button>`;
    const get = `<button class="dl-btn" data-msg="${m.id}" aria-label="${have ? "أكمل تحميل" : "تحميل"} ${m.name}">${ICON.down}</button>`;
    // some pages only (downloaded while reading, or a download that was stopped): they can be removed, or the rest fetched
    const btn = j && !j.err ? `<button class="linkbtn danger" data-msx="${m.id}">إيقاف</button>` : have >= 604 ? del : have ? del + get : get;
    const use = settings.mushaf === m.id ? ' <span class="pill ok">المستخدم</span>' : "";
    return `<li><div class="row" data-row="${m.id}"><span class="main"><b>${m.name}${use}</b><small>${sub}</small></span>${btn}</div></li>`;
  }));
  const ul = document.getElementById("ms-list");
  if (!ul || my !== msSeq) return; // closed meanwhile, or a newer state is already being drawn
  ul.innerHTML = rows.join("");
  ul.querySelectorAll<HTMLElement>("[data-msg]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.msg as MushafKind;
    const j: DlJob = { done: 0, sig: { cancelled: false } };
    msJobs.set(id, j); drawMushafList();
    downloadMushaf(id, (n) => { j.done = n; if (msJobs.get(id) === j) setSub("ms-list", id, loadingText(n, 604)); }, j.sig)
      .then(() => { if (msJobs.get(id) === j) msJobs.delete(id); drawMushafList(); if (!j.sig.cancelled) toast("اكتمل تحميل المصحف"); })
      .catch((e) => { if (j.sig.cancelled) return; j.err = String((e as Error).message ?? e); drawMushafList(); setTimeout(() => { if (msJobs.get(id) === j) { msJobs.delete(id); drawMushafList(); } }, 5000); });
  }));
  ul.querySelectorAll<HTMLElement>("[data-msx]").forEach((b) => (b.onclick = () => { const j = msJobs.get(b.dataset.msx!); if (j) j.sig.cancelled = true; msJobs.delete(b.dataset.msx!); drawMushafList(); }));
  ul.querySelectorAll<HTMLElement>("[data-msd]").forEach((b) => (b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "تأكيد الحذف"; return; }
    await removeMushaf(b.dataset.msd as MushafKind); drawMushafList(); toast("حُذف المصحف من الجوال");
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
    await removeTafsir(b.dataset.tfd!); drawTafsirList(); toast("حُذف التفسير");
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
      <p class="note">المصحف كاملاً قرابة ١ جيجابايت، فيُفضّل التحميل على شبكة Wi‑Fi. أو حمّل السور التي تحتاجها فقط.</p>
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
    $("d-use").onclick = () => { settings.reciter = rec; saveSettings(); toast(`القارئ الحالي: ${reciterName(rec)}`); render(); };
    const del = document.getElementById("d-del");
    if (del) del.onclick = async () => {
      if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "اضغط مرة أخرى لتأكيد الحذف"; return; }
      await removeDownloads(rec); toast("حُذفت التحميلات"); render();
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
const tierNote = () => settings.tier === "auto"
  ? `يختار لجهازك: ${autoTier() === "full" ? "الكامل" : "الخفيف، وهو الأسرع والأسلس على الجوال ودقته قريبة من الكامل"}`
  : settings.tier === "full" ? "أدق قليلاً وأثقل: قد يتأخر عن تلاوتك على الجوال" : "أسرع وأخف، ودقته قريبة من الكامل";
function settingsSheet() {
  const seg = (name: string, opts: [string, string][], val: string) =>
    `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === val ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const sw = (name: string, on: boolean) => `<button class="sw ${on ? "on" : ""}" data-sw="${name}" role="switch" aria-checked="${on}"></button>`;
  const body = openSheet("الإعدادات", `
    <h3>القراءة</h3>
    <div class="set"><span>الوضع الليلي<small>تلقائي: يتبع إعداد الجوال</small></span>${seg("theme", [["auto", "تلقائي"], ["light", "نهاري"], ["dark", "ليلي"]], settings.theme)}</div>
    <div class="set"><span>شكل المصحف<small id="ms-sub">${settings.mushaf === "app" ? "مصحف التطبيق: تقدر تكبّر خطه" : esc(mushafInfo(settings.mushaf)!.sub) + "، وحجمه ثابت"}</small></span>
      <select class="sel" id="ms">${[["app", "مصحف التطبيق"], ...MUSHAFS.map((m) => [m.id, m.name])].map(([v, l]) => `<option value="${v}" ${v === settings.mushaf ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="set"><span>حجم الخط<small>${settings.mushaf === "app" ? "الحجم الأصلي يملأ الصفحة كالمصحف الورقي" : "للمصحف المطبوع حجم ثابت كصفحته الورقية"}</small></span>
      <div class="stepper${settings.mushaf === "app" ? "" : " off"}" id="fs-st"><button data-fs="-1" aria-label="تصغير">−</button><output id="fs">${arNum(Math.round(settings.fontScale * 100))}٪</output><button data-fs="1" aria-label="تكبير">+</button></div></div>

    <h3>التلاوة</h3>
    <div class="set"><span>تقليب الصفحات مع التلاوة</span>${sw("follow", settings.follow)}</div>
    <div class="set"><span>إذا نسيت آية أو انتقلت<small id="jump-note">${jumpNote()}</small></span>${seg("jump", [["hold", "أوقفني"], ["follow", "تابِع معي"]], settings.jump)}</div>
    <div class="set"><span>الفتح عليك<small>عند الإخفاء يظهر زر «افتح عليّ» أثناء التلاوة</small></span>${seg("hint", [["word", "كلمة"], ["ayah", "آية"]], settings.hint)}</div>
    <div class="set"><span>فتح تلقائي إذا توقفت<small>يفتح عليك وحده بعد سكوت هذه المدة</small></span>${seg("autoHint", [["0", "لا"], ["3", "٣ ث"], ["5", "٥ ث"], ["8", "٨ ث"]], String(settings.autoHint))}</div>
    <div class="set"><span>نتيجة التلاوة بعد الانتهاء<small>تعرض الأخطاء لتراجعها وتحذف ما لم يكن خطأ قبل الحفظ</small></span>${sw("showSummary", settings.showSummary)}</div>
    <div class="set"><span>إظهار الأخطاء<small>أطفئه لقيام الليل: يتابعك ويقلّب الصفحات دون أن ينبّهك</small></span>${sw("showMistakes", settings.showMistakes)}</div>
    <div class="set"><span>اهتزاز عند الخطأ</span>${sw("vibrate", settings.vibrate)}</div>
    <div class="set"><span>متى يُحسب الخطأ<small>فوراً عند الكلمة التالية، أو بعد مهلة قصيرة تسمح لك بالتصحيح</small></span>${seg("confirm", [["next-word", "فوراً"], ["delay", "بمهلة"]], settings.confirm)}</div>
    <div class="set"><span>نموذج الاستماع<small id="tier-note">${tierNote()}</small></span>${seg("tier", [["auto", "تلقائي"], ["full", "كامل"], ["lite", "خفيف"]], settings.tier)}</div>
    <div class="set"><span>هدف اليوم</span><div class="stepper"><button data-goal="-5" aria-label="أقل">−</button><output id="gl">${arNum(settings.goal)} د</output><button data-goal="5" aria-label="أكثر">+</button></div></div>

    <h3>الاستماع</h3>
    <div class="set"><span>القارئ</span><select class="sel" id="rec">${RECITERS.map(([v, l]) => `<option value="${v}" ${v === settings.reciter ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="set"><span>تكرار كل آية</span>${seg("repeat", [["1", "١"], ["3", "٣"], ["5", "٥"], ["10", "١٠"]], String(settings.repeat))}</div>

    <div class="btns" style="margin-top:14px"><button class="btn wide" id="tour">التعليمات: كيف تستعمل التطبيق</button></div>
    <h3>البيانات</h3>
    <div class="btns" style="margin-top:4px">
      <button class="btn" id="bk-save">${ICON.down} حفظ نسخة احتياطية</button>
      <button class="btn" id="bk-load">${ICON.up} استرجاع نسخة</button>
      <button class="btn wide" id="wipe">مسح سجل التقدّم والعلامات</button>
    </div>
    <p class="note">النسخة الاحتياطية ملف فيه إعداداتك وتقدّمك وعلاماتك وخطة الحفظ، تنقله لجوال آخر وتسترجعه منه. التلاوات والتفاسير المحمّلة لا تدخل فيه.</p>
    <p class="note" style="margin-top:18px">يتعرّف «تلاوة» على قراءتك على جهازك دون إنترنت، ولا يخرج صوتك من الجوال. يكشف أخطاء الحفظ برواية حفص، ولا يحكم على أحكام التجويد. محرك الاستماع من مشروع Tilawa مفتوح المصدر، والنص القرآني من Tanzil، والتلاوات من EveryAyah، وصفحات مصحف المدينة بخطوط مجمع الملك فهد (QPC) عبر Quran Foundation، والتفاسير من مشروع tafsir_api.</p>
    <p class="note ver">${__APP_VERSION__ ? `الإصدار ${__APP_VERSION__.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[+d])}` : ""}</p>
  `, { tall: true });
  body.querySelectorAll<HTMLElement>("[data-seg]").forEach((g) => g.querySelectorAll<HTMLElement>("button").forEach((b) => (b.onclick = () => {
    g.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    const k = g.dataset.seg!, v = b.dataset.v!;
    if (k === "repeat" || k === "autoHint") (settings as unknown as Record<string, number>)[k] = +v; else (settings as unknown as Record<string, string>)[k] = v;
    saveSettings();
    if (k === "theme") applyTheme();
    if (k === "repeat") repLabel();
    if (k === "jump") $("jump-note").textContent = jumpNote();
    if (k === "tier") { $("tier-note").textContent = tierNote(); if (!live && !starting) loadEngine().catch(() => {}); }
  })));
  body.querySelectorAll<HTMLElement>("[data-sw]").forEach((b) => (b.onclick = () => {
    const k = b.dataset.sw as "follow" | "vibrate" | "showMistakes" | "showSummary";
    settings[k] = !settings[k]; saveSettings();
    b.classList.toggle("on", settings[k]); b.setAttribute("aria-checked", String(settings[k]));
  }));
  body.querySelectorAll<HTMLElement>("[data-fs]").forEach((b) => (b.onclick = () => {
    settings.fontScale = Math.round(Math.max(0.8, Math.min(2.5, settings.fontScale + 0.1 * +b.dataset.fs!)) * 10) / 10;
    saveSettings();
    $("fs").textContent = `${arNum(Math.round(settings.fontScale * 100))}٪`;
    mushaf.rerenderAll();
  }));
  body.querySelectorAll<HTMLElement>("[data-goal]").forEach((b) => (b.onclick = () => {
    settings.goal = Math.max(5, Math.min(120, settings.goal + +b.dataset.goal!)); saveSettings();
    $("gl").textContent = `${arNum(settings.goal)} د`;
  }));
  $<HTMLSelectElement>("rec").onchange = (e) => { settings.reciter = (e.target as HTMLSelectElement).value; saveSettings(); };
  $<HTMLSelectElement>("ms").onchange = async (e) => {
    const k = (e.target as HTMLSelectElement).value as MushafKind;
    await useMushaf(k);
    settingsSheet();
  };
  $("bk-save").onclick = () => saveBackup();
  $("tour").onclick = () => tourSheet(settingsSheet);
  $("bk-load").onclick = () => openBackup();
  $("wipe").onclick = () => {
    const b = $("wipe");
    if (b.dataset.sure) { clearAll(); pending = null; [...mushaf.marks.keys()].forEach((k) => mushaf.setMark(k, null)); closeSheet(); onPage(mushaf.page); syncHeat(); toast("مُسح السجل"); }
    else { b.dataset.sure = "1"; b.textContent = "اضغط مرة أخرى للتأكيد"; b.style.color = "var(--carmine)"; }
  };
}

// ---------- which mushaf ----------
async function useMushaf(k: MushafKind) {
  if (live || starting) { toast("أوقف التلاوة أولاً ثم غيّر المصحف"); return; }
  const page = mushaf.page;
  const keepAyah = pageRange(page)[0]; // stay on the same place: pages break slightly differently
  try {
    const lay = k === "app" ? null : await loadLayout();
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
function onBackupFile(text: string) {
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
  if (k === "index") indexSheet(); else if (k === "search") searchSheet(); else if (k === "features") featuresSheet(); else if (k === "hifzhub") hifzHub(); else settingsSheet();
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
player.onState = (playing, err) => {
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
