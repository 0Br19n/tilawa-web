// The app itself: the mushaf and the player, booting, and the bars above and below the page.
import { downloadsView, tourSheet } from "./lazy";
import { Mushaf, wkey } from "../mushaf";
import { Player } from "../audio";
import { loadData, setPageStarts, ayahId, ayahAt } from "../data";
import { $, S, toast, opens, ask, snapshot, undoToast } from "./common";
import { onPage, scrubOpen } from "./scrub";
import { loadLayout, loadTajweed, downloadedPages } from "../qpc";
import { settings, saveSettings, state, ensureScores } from "../store";
import { dropFalseReadings } from "../wlog";
import { live, starting, markOwnMistake, dismissMistake, owed, takeDraft } from "./live";
import { ayahSheet, mistakeSheet, plural } from "./shared";
import { syncVeil, syncHeat } from "./veil";
import { loadEngine } from "../engine";
import { syncReminder, shell } from "./widget";
import { autoBackup } from "./backup";
import { pruneLogs, staleTakes, staleLog, keepMigrate, keepName, KEEP_OK } from "../prune";

export let bootMs = 0;
export let engineMs = 0;
export let booted = false;
// ---------- app ----------
export let mushaf: Mushaf;
export const player = new Player();
export async function boot() {
  await loadData();
  mushaf = new Mushaf($("pager"));
  mushaf.onPage(onPage);
  mushaf.onMissingFont = () => downloadsView();
  mushaf.onScrub = scrubOpen;
  // every mushaf here is the Madina mushaf's pages: the same page breaks, and its own glyphs for the words
  try { const lay = await loadLayout(); if (settings.mushaf === "tajweed") await loadTajweed().catch(() => {}); setPageStarts(lay.pageStart); mushaf.setKind(settings.mushaf, lay, false); }
  catch { if (settings.mushaf !== "app") { settings.mushaf = "app"; saveSettings(); } }
  // a tap on the page (a word or not) only hides or brings back the bars; holding a word opens what is behind it:
  // the ayah (tafsir, listening…) or the mistake marked on it, and while reciting it marks a mistake of one's own.
  // The ayah number opens the ayah with a tap.
  mushaf.onWordTap = (s, a, w) => {
    if (S.pickWord) { if (w) S.pickWord(wkey(s, a, w)); return; } // «أضف خطأ»
    if (!w) { if (!live) ayahSheet(ayahId(s, a)); return; } // the ayah-number ring
    toggleBars();
    if (live && !longHintShown) { longHintShown = true; toast("لتسجيل خطأ: اضغط مطوّلاً على الكلمة", "", 2200); }
  };
  mushaf.onWordLong = (s, a, w) => {
    const k = wkey(s, a, w);
    if (S.pickWord) return S.pickWord(k);
    const marked = mushaf.marks.has(k) || (settings.heat && (state.wscore ?? {})[k]);
    // a mistake marked in this take is taken off at once (the owner's wish: no sheet in the way; «تراجع» brings it back)
    // (so is a word the engine shows as left out and not yet sure of: holding it used to add a mistake on it instead)
    if (mushaf.marks.has(k) || mushaf.stop === k || [...owed.values()].includes(k)) { const back = snapshot(); dismissMistake(k, "take"); if (settings.vibrate) navigator.vibrate?.(20); undoToast("حُذف الخطأ", back, 2600); }
    else if (live) markOwnMistake(k);
    else if (marked) mistakeSheet(k, () => ayahSheet(ayahId(s, a), w));
    else ayahSheet(ayahId(s, a), w);
  };
  mushaf.onBlankTap = toggleBars;
  mushaf.go(state.page, false);
  onPage(mushaf.page);
  syncVeil();
  ensureScores((id) => { const a = ayahAt(id); return a.w.map((_, i) => wkey(a.s, a.a, i + 1)); });
  takeDraft();
  dropFalseReadings(); // (once: lines an older version left in «سجل الورد» for pages never read)
  syncHeat();
  requestAnimationFrame(() => $("splash").classList.add("gone"));
  setTimeout(() => $("splash").remove(), 600);
  setTimeout(() => { const t0 = performance.now(); loadEngine().then(() => { engineMs = performance.now() - t0; }).catch(() => {}); }, 1200); // warm up so the first tap is instant
  booted = true; bootMs = performance.now();
  syncReminder(); // refresh the notification text with today's ورد
  setTimeout(() => autoBackup(), 6000);
  setTimeout(() => void autoPrune(), 9000); // «مدة حفظ السجل» (after the weekly backup)
  setTimeout(() => (window as unknown as { onOpenFrom: () => void }).onOpenFrom(), 400);
  // the first time: how the app works
  if (!localStorage.getItem("tasmee.tour")) setTimeout(() => { if ($("sheet").hidden && !live) tourSheet(); }, 900);
  else askMadina();
}
/** The app does not carry the Madina mushaf's pages (it would be ~100 MB bigger): the first time, it offers them. */
/** «مدة حفظ السجل» when the app opens. Nothing is deleted by itself before the reciter has agreed once: asked with how
 *  many takes would go, and a no makes the keeping time «دائماً» (the owner, 12-17). */
export async function autoPrune() {
  try {
    keepMigrate();
    const d = settings.keepDays;
    if (!d) return;
    if (!localStorage.getItem(KEEP_OK)) {
      const n = staleTakes(d);
      if (!n && !staleLog(d)) return; // (nothing old enough yet: asked the day there is)
      if (live || starting || S.exam || S.meQuiz || S.askClose) return; // (not over a recitation or another question: next time)
      const yes = await ask("مدة حفظ السجل", `التطبيق يحذف وحده ما هو أقدم من <strong>${keepName(d)}</strong> من التلاوات وتسجيلاتها وسجل الأوراد. ${n ? `عندك الآن <strong>${plural(n, "تلاوة واحدة", "تلاوتان", "تلاوات", "تلاوة")}</strong> أقدم من ذلك.` : "عندك الآن من سجل الأوراد ما هو أقدم من ذلك."} أحذفها؟<br><small>المحذوف لا يُسترجع، ومحفوظك وخطتك لا يتأثران. المدة تتغيّر من الإعدادات.</small>`, "احذف", { no: "أبقِ السجل كله", danger: true });
      if (!yes) { settings.keepDays = 0; saveSettings(); toast("مدة حفظ السجل: دائماً<br><small>لن يُحذف شيء. تغيّرها من الإعدادات</small>", "", 4200); return; }
      localStorage.setItem(KEEP_OK, "1");
    }
    const gone = pruneLogs();
    if (gone) toast(`حُذفت ${plural(gone, "تلاوة واحدة", "تلاوتان", "تلاوات", "تلاوة")} أقدم من ${keepName(d)}`, "", 2600);
  } catch { /* next time */ }
}
export async function askMadina() {
  if (!shell() || localStorage.getItem("tasmee.askedMadina") || opens < 2) return;
  if ((await downloadedPages("madina")) >= 604) return;
  localStorage.setItem("tasmee.askedMadina", "1");
  const yes = await ask("خط مصحف المدينة", "صفحات المصحف بخط مجمع الملك فهد، كما في المصحف الورقي، وهو أوضح وأجمل. حمّلها مرة واحدة (<strong>قرابة ٩٨ ميجا</strong>) ليعمل المصحف بلا إنترنت. وإن أجّلت، تُجلب كل صفحة من الإنترنت حين تفتحها.", "حمّله الآن", { no: "لاحقاً" });
  if (!yes) return;
  downloadsView();
  // its button is there once the screen and its list are drawn (the screen's code may still be loading): wait for it
  const t0 = Date.now();
  const tap = () => { const b = document.querySelector<HTMLElement>('#ms-list [data-msg="madina"]'); if (b) b.click(); else if (Date.now() - t0 < 8000) setTimeout(tap, 150); };
  setTimeout(tap, 150);
}
// ---------- the bars above and below: a tap on the page hides them (the page takes the whole screen), another brings them back ----------
export let longHintShown = false;
/** full screen while reciting: the line at the top (where the reader is, or his wird's line) has a row of its own above
 * the page, there all along so that the page never moves when the line changes. True when that changed. */
export function cueRoom(): boolean {
  const b = document.body.classList;
  const need = b.contains("bare") && b.contains("live");
  if (need === b.contains("cue-room")) return false;
  b.toggle("cue-room", need);
  return true;
}
export function setBars(shown: boolean) {
  if (document.body.classList.contains("bare") === !shown) return;
  // The page gets more (or less) room. It is laid out for it at once, then eased from where it was to where it is
  // now, in one movement with the bars: no jump, and no second change after the bars have gone.
  const box = () => document.querySelector<HTMLElement>(`#pager .slide[data-p="${mushaf.page}"] .qlines, #pager .slide[data-p="${mushaf.page}"] .txt`);
  const el0 = box(), a = el0?.getBoundingClientRect();
  document.body.classList.toggle("bare", !shown);
  cueRoom(); // (the line at the top takes a row of its own there: the page is measured once, for the room it ends with)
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
export function toggleBars() { setBars(document.body.classList.contains("bare")); }
