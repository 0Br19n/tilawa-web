// Hiding the page (إخفاء / بلا مصحف), the heat of mistakes on it, and الفتح (revealing the next word or ayah).
import { settings, state, saveSettings } from "../store";
import { $, esc, S } from "./common";
import { mushaf, cueRoom } from "./app";
import { ayahId, ayahAt, surahName, arNum, pageRange, pageOf, itemAt } from "../data";
import { hidePlace } from "./exam";
import { lastPos, live, extra, mistakeOf, liveCount, lastMoveAt, lastVoiceAt } from "./live";
import { wkey, unkey } from "../mushaf";

/**
 * The page hides and shows in one soft dissolve of the whole picture (a view transition: two pictures cross-faded by
 * the compositor), not by every word animating its own blur, which stutters on a phone. Where the WebView has no view
 * transitions the words change as before. Words revealed one by one in a recitation keep their own short fade.
 * Only when the reciter himself presses to hide or show, and not while reciting: a view transition holds the picture
 * still for a moment, which must not happen to a recitation being followed, nor when a quiz starts or stops.
 */
function veilClasses(fade: boolean) {
  const b = document.body, apply = () => { b.classList.toggle("veiled", settings.veil); b.classList.toggle("blind", settings.blind); };
  const doc = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void> } };
  const same = b.classList.contains("veiled") === settings.veil && b.classList.contains("blind") === settings.blind;
  if (same || !fade || live || document.hidden || !doc.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) return apply();
  b.classList.add("veil-x");
  const end = () => b.classList.remove("veil-x");
  try { doc.startViewTransition(apply).finished.then(end, end); } catch { apply(); end(); }
}
export function syncVeil(fade = false) {
  if (settings.blind) settings.veil = true;
  veilClasses(fade);
  $("veil-seg").querySelectorAll<HTMLElement>("[data-v]").forEach((b) => b.classList.toggle("on", (b.dataset.v === "blind") === settings.blind));
  $("blind").hidden = !settings.blind;
  $("veil").setAttribute("aria-pressed", String(settings.veil));
  $("veil").setAttribute("aria-label", settings.blind ? "تسميع بلا مصحف (اضغط لإظهار الآيات)" : settings.veil ? "الآيات مخفية (اضغط للتسميع بلا مصحف)" : "إخفاء الآيات");
  syncHint();
  blindDirty();
}
// ---------- تسميع بلا مصحف: only the words recited so far, as plain running text ----------
export let blindQueued = false;
export function blindDirty() {
  if (!settings.blind || blindQueued) return;
  blindQueued = true;
  requestAnimationFrame(() => { blindQueued = false; blindRender(); });
}
/** the pieces of the running text as last written, one element and one space each */
let blindOut: string[] = [];
export function blindRender() {
  if (!settings.blind || !mushaf) return;
  const order = (k: string) => { const [s, a, w] = unkey(k); return ayahId(s, a) * 1000 + w; };
  const keys = [...new Set([...mushaf.said, ...mushaf.hints, ...mushaf.marks.keys()])].sort((x, y) => order(x) - order(y));
  const out: string[] = [];
  let prev = 0;
  for (const k of keys) {
    const [s, a, w] = unkey(k);
    const id = ayahId(s, a), ay = ayahAt(id);
    if (!ay || !ay.w[w - 1]) continue;
    const o = order(k);
    if (prev && o !== prev + 1 && !(w === 1 && Math.floor(prev / 1000) === id - 1)) out.push(`<span class="bl-gap">…</span>`);
    if (w === 1 && a === 1) out.push(`<span class="bl-sura">${surahName(s)}</span>`);
    // (in the Madina mushaf's own glyphs, as on its pages, once the page's font is on the phone; else its plain font)
    const g = mushaf.glyphWord(s, a, w, blindDirty);
    const next = w < ay.w.length ? mushaf.glyphWord(s, a, w + 1, blindDirty) : null;
    if (!g?.skip) {
      const k2 = next?.skip ? wkey(s, a, w + 1) : "";
      const m = mushaf.marks.get(k) ?? (k2 ? mushaf.marks.get(k2) : undefined);
      const cls = m ? `bw m ${m}` : mushaf.hints.has(k) && !mushaf.said.has(k) ? "bw hint" : "bw";
      out.push(g ? `<span class="${cls} gl" style="font-family:'${g.fam}'" data-k="${k}">${g.t}</span>` : `<span class="${cls}" data-k="${k}">${esc(ay.w[w - 1] ?? "")}</span>`);
    }
    if (w === ay.w.length) { const e = mushaf.glyphWord(s, a, 0, blindDirty); out.push(e ? `<span class="bl-end" style="font-family:'${e.fam}'">${e.t}</span>` : `<span class="bl-am">${arNum(a)}</span>`); }
    prev = o;
  }
  // (stopped at a word that was not read: its place, the word itself not shown)
  if (mushaf.stop) out.push(`<span class="bw stop">⋯</span>`);
  // (only what changed is written: the words already there stay as they are. Writing the whole text again at every
  // word was the heaviest thing on a slow phone)
  const box = $("bl-text");
  if (box.childNodes.length !== blindOut.length * 2) { box.textContent = ""; blindOut = []; } // (someone else wrote in it)
  let same = 0;
  while (same < out.length && same < blindOut.length && out[same] === blindOut[same]) same++;
  while (box.childNodes.length > same * 2) box.lastChild!.remove();
  if (same < out.length) box.insertAdjacentHTML("beforeend", out.slice(same).map((x) => x + " ").join(""));
  blindOut = out;
  $("bl-empty").hidden = keys.length > 0;
  followText(box);
  $("bl-where").textContent = hidePlace() ? (S.exam?.title ?? "اختبار") : lastPos ? surahName(ayahAt(lastPos.id).s) : live ? "يبحث عن موضعك…" : "تسميع بلا مصحف";
  $("bl-sub").textContent = lastPos ? `الآية ${arNum(ayahAt(lastPos.id).a)}` : "";
}
/**
 * The running text with no mushaf follows the reading, its last line at two thirds of the height (`--bl-room`, an empty
 * third under it). (7.57, the owner: «لو لمست الشاشة تبدأ تنزل والشاشة ما تنزل معي، ولو حركت شوي فوق ما يرجع», and his
 * choice of what was offered) A touch, a finger resting on it or a small slip changes nothing: only the text pulled up
 * by two lines or more is left where it is, and comes back by itself some seconds after the finger is lifted, also
 * when nothing more is read. (Under a finger just put down it stays still for a moment: a long press marks a word.)
 */
const TEXT_BACK = 4000, PRESS_MS = 700;
let textUp = false, textTop = 0, fingerAt = 0, textT = 0;
const textEnd = (b: HTMLElement) => b.scrollHeight - b.clientHeight;
const dragging = (b: HTMLElement) => !!fingerAt && textTop - b.scrollTop > 6;
function followText(b: HTMLElement) {
  if (textUp || dragging(b)) return;
  if (fingerAt && Date.now() - fingerAt < PRESS_MS) { clearTimeout(textT); textT = window.setTimeout(() => followText(b), PRESS_MS); return; }
  textTop = b.scrollTop; b.scrollTop = textEnd(b); // (it glides there: `textTop` is where it is seen to be)
}
export function textHome() { textUp = false; clearTimeout(textT); followText($("bl-text")); }
function watchText() {
  const b = $("bl-text"), two = () => 2 * (parseFloat(getComputedStyle(b).lineHeight) || 56);
  const settle = () => { clearTimeout(textT); if (live && !fingerAt) textT = window.setTimeout(() => { if (live && !fingerAt) textHome(); }, textUp ? TEXT_BACK : 160); };
  b.addEventListener("scroll", () => {
    const y = b.scrollTop, left = textEnd(b) - y;
    if (y > textTop) textTop = y;
    if (left < two() / 2) textUp = false; else if (left >= two() && textTop - y >= two()) textUp = true;
    settle();
  }, { passive: true });
  b.addEventListener("pointerdown", () => { fingerAt = Date.now(); clearTimeout(textT); if (!textUp) textTop = b.scrollTop; }, true);
  const lift = () => { if (fingerAt) { fingerAt = 0; settle(); } };
  // (a finger that starts to scroll is "cancelled" as a pointer while it is still down: the touch says when it is lifted)
  const off = (e: TouchEvent) => { if (!e.touches.length) lift(); };
  window.addEventListener("pointerup", lift, true);
  window.addEventListener("touchend", off, { capture: true, passive: true }); window.addEventListener("touchcancel", off, { capture: true, passive: true });
  new ResizeObserver(() => { b.style.setProperty("--bl-room", Math.round(b.clientHeight / 3) + "px"); if (live) followText(b); }).observe(b);
}
export function syncHeat() {
  document.body.classList.toggle("show-heat", settings.heat);
  mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
}
export function syncHint() {
  const h = document.getElementById("hint");
  const on = settings.veil && document.body.classList.contains("live");
  if (h) h.hidden = !on;
  // (in a test the mushaf stays hidden: nothing to choose)
  const v = document.getElementById("vmode");
  // (there from the moment the ayahs are hidden, in the same place before reciting and during it: the owner found the
  // choice at the top before a take and at the bottom in it confusing)
  if (v) { v.hidden = !settings.veil || hidePlace(); const t = settings.blind ? "بالمصحف" : "بلا مصحف"; v.setAttribute("aria-label", t); v.querySelector("span")!.textContent = t; }
}
// ---------- الفتح: reveal the next word or ayah while reciting from memory ----------
export function nextHidden(): { id: number; w: number } | null {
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
/** «افتح عليّ»: the next word, or what is left of its ayah (both are on the button, side by side) */
export function giveHint(kind: "word" | "ayah" = "word") {
  if (!live || !settings.veil) return;
  const nx = nextHidden();
  if (!nx) return;
  const ay = ayahAt(nx.id);
  const keys = kind === "ayah"
    ? ay.w.map((_, i) => wkey(ay.s, ay.a, i + 1)).filter((_, i) => i + 1 >= nx.w)
    : [wkey(ay.s, ay.a, nx.w)];
  if (pageOf(nx.id) !== mushaf.page) mushaf.go(pageOf(nx.id));
  mushaf.markHint(keys);
  blindDirty();
  const k0 = itemAt(keys, 0);
  // (the word the follow is stopped at already carries the mistake of its place: opening it is not a second one)
  if (mushaf.stop === k0) { mushaf.setStop(null); const m = extra.get(k0); if (m) mushaf.setMark(k0, m.cls); liveCount(); }
  else if (!mushaf.marks.has(k0)) { extra.set(k0, mistakeOf(k0, "hinted")); mushaf.setMark(k0, "hinted"); liveCount(); }
  S.hintsUsed++;
  S.lastAutoHintAt = Date.now();
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  watchText();
  // (holding a word in the running text: the phone's long-press menu, taken as a long press)
  $("bl-text").addEventListener("contextmenu", (e) => {
    const w = (e.target as HTMLElement).closest<HTMLElement>(".bw");
    if (!w) return;
    e.preventDefault();
    const [s, a, n] = unkey(w.dataset.k!);
    mushaf.onWordLong(s, a, n);
  });
  $("bl-text").addEventListener("click", (e) => {
    const w = (e.target as HTMLElement).closest<HTMLElement>(".bw");
    if (!w) return;
    const [s, a, n] = unkey(w.dataset.k!);
    mushaf.onWordTap(s, a, n);
  });
  // the wird's line: its height (for what is written under its large form), and a row of its own in full screen
  const cue = $("cue");
  const room = () => { if (cueRoom()) mushaf.refit(); };
  new MutationObserver(room).observe(cue, { attributes: true, attributeFilter: ["hidden", "class"] });
  new MutationObserver(room).observe(document.body, { attributes: true, attributeFilter: ["class"] });
  new ResizeObserver(() => { if (cue.offsetHeight) document.body.style.setProperty("--cue-h", cue.offsetHeight + "px"); }).observe(cue);
  $("hint").querySelectorAll<HTMLElement>("[data-h]").forEach((b) => (b.onclick = () => giveHint(b.dataset.h === "ayah" ? "ayah" : "word")));
  // while reciting: between the page with its ayahs hidden and no page at all (the top bar's choice is not there then)
  $("vmode").onclick = () => {
    if (hidePlace()) return;
    settings.veil = true; settings.blind = !settings.blind;
    saveSettings(); syncVeil(true);
  };
  // automatic الفتح after a stretch of silence
  setInterval(() => {
    if (!live || S.exam || !settings.veil || !settings.autoHint || !lastPos) return;
    const quiet = Date.now() - Math.max(lastMoveAt, lastVoiceAt, S.lastAutoHintAt);
    if (quiet > settings.autoHint * 1000) giveHint();
  }, 500);
}
