// Listening from an ayah, and the bookmarks.
import { indexSheet } from "./index";
import { RECITERS } from "../audio";
import { arNum, ayahAt, pageOf, pageRange, surahName } from "../data";
import { saveSettings, settings, state } from "../store";
import { player } from "./app";
import { closeSheet, esc, ICON, openSheet, toast, $ } from "./common";
import { live, starting } from "./live";
import { repLabel } from "./player";
import { ayahSheet } from "./shared";

/** listening from an ayah: the reciter and how many times each ayah is repeated are chosen here, then it plays */
export function listenSheet(id: number) {
  if (live || starting) return void toast("أوقف التلاوة أولاً ثم استمع");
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
export function bookmarksHtml(): string {
  const b = state.bookmarks;
  return b.length
    ? `<ul class="list">${b.slice().reverse().map((id) => { const a = ayahAt(id); return `<li><button class="row" data-go="${id}"><span class="main"><span class="qtxt">${esc(a.w.slice(0, 7).join(" "))}${a.w.length > 7 ? "…" : ""}</span><small>${surahName(a.s)} · آية ${arNum(a.a)} · صفحة ${arNum(pageOf(id))}</small></span></button></li>`; }).join("")}</ul>`
    : `<p class="empty">لا علامات بعد. اضغط رمز العلامة أعلى الصفحة، أو اضغط على آية واختر «علامة مرجعية».</p>`;
}
export function bookmarksView() { indexSheet("bm"); }
