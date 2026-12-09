// Hiding the page (إخفاء / بلا مصحف), the heat of mistakes on it, and الفتح (revealing the next word or ayah).
import { settings, state, saveSettings } from "../store";
import { $, esc, S, toast } from "./common";
import { mushaf } from "./app";
import { ayahId, ayahAt, surahName, arNum, pageRange, pageOf } from "../data";
import { hidePlace } from "./exam";
import { lastPos, live, extra, mistakeOf, liveCount, lastMoveAt, lastVoiceAt } from "./live";
import { wkey } from "../mushaf";

export function syncVeil() {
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
export let blindQueued = false;
export function blindDirty() {
  if (!settings.blind || blindQueued) return;
  blindQueued = true;
  requestAnimationFrame(() => { blindQueued = false; blindRender(); });
}
export function blindRender() {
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
  $("bl-where").textContent = hidePlace() ? (S.exam?.title ?? "اختبار") : lastPos ? surahName(ayahAt(lastPos.id).s) : live ? "يبحث عن موضعك…" : "تسميع بلا مصحف";
  $("bl-sub").textContent = lastPos ? `الآية ${arNum(ayahAt(lastPos.id).a)}` : "";
}
export function syncHeat() {
  document.body.classList.toggle("show-heat", settings.heat);
  $("heat").setAttribute("aria-pressed", String(settings.heat));
  // (the button's label is «الأخطاء السابقة»: «الأخطاء» alone read as counting mistakes, not showing the old ones)
  $("heat").setAttribute("aria-label", settings.heat ? "إخفاء الأخطاء السابقة" : "إظهار الأخطاء السابقة");
  mushaf.setHeat(settings.heat ? state.wscore ?? {} : {});
}
export function syncHint() {
  const h = document.getElementById("hint");
  if (h) h.hidden = !(settings.veil && document.body.classList.contains("live"));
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
export function giveHint() {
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
  S.hintsUsed++;
  S.lastAutoHintAt = Date.now();
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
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
  $("heat").onclick = () => {
    settings.heat = !settings.heat; saveSettings(); syncHeat();
    const n = Object.keys(state.wscore ?? {}).length;
    if (settings.heat && !n) toast("لا أخطاء سابقة لتظهر بعد", "", 2400); // (otherwise the page itself shows it)
  };
  $("hint").onclick = () => giveHint();
  // automatic الفتح after a stretch of silence
  setInterval(() => {
    if (!live || S.exam || !settings.veil || !settings.autoHint || !lastPos) return;
    const quiet = Date.now() - Math.max(lastMoveAt, lastVoiceAt, S.lastAutoHintAt);
    if (quiet > settings.autoHint * 1000) giveHint();
  }, 500);
}
