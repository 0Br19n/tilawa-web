// The strip to move by pages, juz or quarters (opened from the page's corners), and what happens when the page changes.
import { juzFirstPage, rubFirstPage, pageRange, juzOf, rubOf, arNum, TOTAL_PAGES, ayahAt, rubFirstAyah, surahName, pageOf, pageNames } from "../data";
import { RUB_AR } from "../mushaf";
import { live, starting, syncSeg } from "./live";
import { toast, $, S, undoToast } from "./common";
import { mushaf } from "./app";
import { settings, state, holdVeil, saveSettings } from "../store";
import { syncVeil } from "./veil";

// ---------- the strip to move by pages, juz or quarters (opened from the page's corners) ----------
export type ScrubBy = "page" | "juz" | "rub";
export let scrub: { by: ScrubBy; n: number; idx: number } | null = null;
export let scrubbing = false; // the strip is being moved: the page follows it, not the other way
export const SCRUB_W = 64;
/** where an item of the strip goes, and what it is called */
export const scrubPage = (by: ScrubBy, i: number) => (by === "page" ? i : by === "juz" ? juzFirstPage(i) : rubFirstPage(i));
export const scrubIndex = (by: ScrubBy, p: number) => { const [f] = pageRange(p); return by === "page" ? p : by === "juz" ? juzOf(f) : rubOf(f); };
export function scrubItem(by: ScrubBy, i: number) {
  if (by !== "rub") return arNum(i);
  const q = (i - 1) % 4;
  return q ? `<small>${RUB_AR[q]}</small>${arNum(Math.ceil(i / 4))}` : arNum(Math.ceil(i / 4));
}
export function scrubOpen(by: ScrubBy) {
  if (live || starting) return toast("أوقف التلاوة أولاً");
  // (7.29: locked to a wird's pages: there is nowhere else to move to)
  if (S.wird) return toast("المصحف على صفحات الورد الآن<br><small>قلّب بينها، أو اخرج من الورد بـ✕ أعلى الصفحة</small>", "", 3200);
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
export function scrubTo(i: number, smooth: boolean) {
  const strip = $("sc-strip");
  strip.scrollTo({ left: -(i - 1) * SCRUB_W, behavior: smooth ? "smooth" : "auto" });
}
export function scrubLabel(i: number) {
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
export function scrubSync(p: number) {
  if (!scrub) return;
  const i = scrubIndex(scrub.by, p);
  if (i === scrub.idx) return;
  scrub.idx = i; scrubTo(i, true); scrubLabel(i);
}
export function scrubClose() {
  scrub = null;
  const el = document.getElementById("scrub");
  if (el) el.hidden = true;
  document.body.classList.remove("scrubbing");
}
export function onPage(p: number) {
  state.page = p;
  if (S.resumeAt && pageOf(S.resumeAt) !== p) S.resumeAt = 0; // left the page they were going to continue from
  syncSeg();
  // (as at the top of the printed page: a page of two or three short surahs names them all, on one line, smaller if need be)
  const ws = $("w-surah");
  ws.textContent = `سورة ${pageNames(p)}`;
  ws.style.fontSize = "";
  for (let px = 22; px >= 11 && ws.scrollWidth > ws.clientWidth + 1; px--) ws.style.fontSize = `${px}px`;
  if (scrub && !scrubbing) scrubSync(p);
  $("bm").classList.toggle("on", state.bookmarks.some((id) => pageOf(id) === p));
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  $("bm").onclick = () => {
    const p = mushaf.page;
    let b = state.bookmarks;
    const had = b.some((id) => pageOf(id) === p);
    const was = b, gone = b.filter((id) => pageOf(id) === p).length;
    b = had ? b.filter((id) => pageOf(id) !== p) : [...b, pageRange(p)[0]];
    state.bookmarks = b;
    onPage(p);
    // (review 12-24: one press took every mark on the page, those put on its ayahs too, with no way back)
    if (gone > 1) undoToast(`حُذفت ${arNum(gone)} علامات من الصفحة`, () => { state.bookmarks = was; onPage(mushaf.page); });
  };
  // three steps: shown → hidden (the page stays, words appear as you recite) → بلا مصحف (no page at all) → shown
  $("veil").onclick = () => {
    if (S.exam) return void toast("المصحف مخفي حتى ينتهي التسميع غيباً", "", 2600);
    // (hidden for one take only, by اختبرني: what is chosen here is the reciter's own choice from now on)
    if (S.veilWas) { S.veilWas = null; holdVeil(null); }
    // the eye hides and shows; how it hides (the ayahs only, or the whole mushaf) is chosen in the top bar while hidden
    settings.veil = !settings.veil; settings.blind = false;
    saveSettings();
    syncVeil(true);
  };
  $("veil-seg").onclick = (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>("[data-v]");
    if (!b || S.exam || live || starting) return;
    if (S.veilWas) { S.veilWas = null; holdVeil(null); }
    settings.veil = true; settings.blind = b.dataset.v === "blind";
    saveSettings();
    syncVeil(true);
  };
}
