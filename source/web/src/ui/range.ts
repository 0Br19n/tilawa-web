// «من–إلى»: a stretch of the mushaf chosen as pages, surahs, juz, or from an ayah to an ayah. One picker for the listening
// options and for اختبرني (the owner asked for the quiz's range «بنفس شكل خيارات الاستماع»).
import { arNum, ayahAt, ayahId, juzFirstAyah, juzOf, pageNames, pageOf, pageRange, surahAt, surahName, surahs } from "../data";
import { $ } from "./common";
import { plural } from "./shared";

export type By = "page" | "surah" | "juz" | "range";
const UNITS: readonly string[] = ["page", "surah", "juz"];
export const isBy = (v: string): v is By => v === "range" || UNITS.includes(v);
export interface RangeOpts {
  /** the start of the elements' ids ("ls": #ls-by, #ls-fs, #ls-uf …) */
  id: string;
  /** where the reader is: the page in view, and the ayah (the page's first, or the one the sheet was opened from) */
  page: number; at: number;
  /** the tabs in order, [value, words]. A value that is not page / surah / juz / range is the caller's own: it has no
   *  from–to, and `own` gives its line */
  tabs: [string, string][];
  /** the tab it opens on, and the stretch (for page / surah / juz: the units holding its two ends) */
  by: string; a: number; b: number;
  own?: (tab: string) => string;
}
export interface RangePick { html: string; wire: (body: HTMLElement, changed?: () => void) => void; by: () => string; span: () => [number, number] }

const unitN = (u: By) => (u === "page" ? 604 : u === "surah" ? 114 : 30);
const unitName = (u: By, i: number) => (u === "page" ? `${arNum(i)} · ${pageNames(i)}` : u === "surah" ? `${arNum(i)}. ${surahs[i - 1]!.name}` : `الجزء ${arNum(i)}`);
const unitOf = (u: By, id: number) => (u === "page" ? pageOf(id) : u === "surah" ? ayahAt(id).s : juzOf(id));
/** the first ayah of unit x to the last ayah of unit y */
export function unitSpan(u: By, x: number, y: number): [number, number] {
  const first = (i: number) => (u === "page" ? pageRange(i)[0] : u === "surah" ? surahAt(i).first : juzFirstAyah(i));
  const last = (i: number) => (u === "page" ? pageRange(i)[1] : u === "surah" ? surahAt(i).first + surahAt(i).n - 1 : i < 30 ? juzFirstAyah(i + 1) - 1 : 6236);
  return [first(x), last(y)];
}

export function rangePicker(o: RangeOpts): RangePick {
  const id = o.id;
  let by = o.by, a = o.a, b = o.b;
  // page, surah, juz: from one to another, both where the reader is at first
  const here = (u: By) => unitOf(u, u === "page" ? pageRange(o.page)[0] : o.at);
  let uf = isBy(by) && by !== "range" ? unitOf(by, a) : here("page"), ut = isBy(by) && by !== "range" ? unitOf(by, b) : uf;
  const unitOpts = (u: By, sel: number) => Array.from({ length: unitN(u) }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${unitName(u, i + 1)}</option>`).join("");
  const surahOpts = (sel: number) => surahs.map((m, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${arNum(i + 1)}. ${m.name}</option>`).join("");
  const ayahOpts = (s: number, sel: number) => Array.from({ length: surahAt(s).n }, (_, i) => `<option value="${i + 1}" ${i + 1 === sel ? "selected" : ""}>${arNum(i + 1)}</option>`).join("");
  const pick = (k: "f" | "t", v: number) => { const y = ayahAt(v); return `<div class="ls-pick"><span>${k === "f" ? "من" : "إلى"}</span><select class="sel" id="${id}-${k}s" aria-label="سورة ${k === "f" ? "البداية" : "النهاية"}">${surahOpts(y.s)}</select><select class="sel ls-a" id="${id}-${k}a" aria-label="آية ${k === "f" ? "البداية" : "النهاية"}">${ayahOpts(y.s, y.a)}</select></div>`; };
  const upick = (k: "f" | "t") => `<div class="ls-pick u"><span>${k === "f" ? "من" : "إلى"}</span><select class="sel" id="${id}-u${k}" aria-label="${k === "f" ? "البداية" : "النهاية"}"></select></div>`;
  const html = `
    <div class="seg wide ls-by${o.tabs.length > 4 ? " many" : ""}" id="${id}-by">${o.tabs.map(([v, w]) => `<button data-v="${v}">${w}</button>`).join("")}</div>
    <div class="ls-range" id="${id}-unit">${upick("f")}${upick("t")}</div>
    <div class="ls-range" id="${id}-range">${pick("f", a)}${pick("t", b)}</div>
    <p class="ls-what" id="${id}-what"></p>`;
  const wire = (body: HTMLElement, changed: () => void = () => {}) => {
    const sel = (k: string) => $<HTMLSelectElement>(`${id}-${k}`);
    const setRange = (x: number, y: number) => {
      [a, b] = [x, y];
      for (const [k, v] of [["f", a], ["t", b]] as const) { const q = ayahAt(v); sel(`${k}s`).value = String(q.s); sel(`${k}a`).innerHTML = ayahOpts(q.s, q.a); }
    };
    const fillUnits = () => { if (!isBy(by) || by === "range") return; sel("uf").innerHTML = unitOpts(by, uf); sel("ut").innerHTML = unitOpts(by, ut); };
    const draw = () => {
      body.querySelectorAll<HTMLElement>(`#${id}-by button`).forEach((x) => x.classList.toggle("on", x.dataset.v === by));
      $(`${id}-range`).hidden = by !== "range";
      $(`${id}-unit`).hidden = !isBy(by) || by === "range";
      if (!isBy(by)) { $(`${id}-what`).textContent = o.own?.(by) ?? ""; return; }
      const fa = ayahAt(a), ta = ayahAt(b), n = b - a + 1;
      const nm: [string, string, string, string] = by === "page" ? ["صفحة واحدة", "صفحتان", "صفحات", "صفحة"] : by === "surah" ? ["سورة واحدة", "سورتان", "سور", "سورة"] : ["جزء واحد", "جزآن", "أجزاء", "جزءاً"];
      $(`${id}-what`).textContent = (by === "range"
        ? `${surahName(fa.s)} ${arNum(fa.a)}${fa.s !== ta.s ? ` إلى ${surahName(ta.s)} ${arNum(ta.a)}` : n > 1 ? ` إلى ${arNum(ta.a)}` : ""}`
        : plural(ut - uf + 1, ...nm))
        + ` · ${plural(n, "آية واحدة", "آيتان", "آيات", "آية")}`;
    };
    // (the end never before the start: moving one moves the other along)
    const read = (which: "f" | "t") => {
      const v = ayahId(+sel(`${which}s`).value, +sel(`${which}a`).value);
      if (which === "f") setRange(v, Math.max(v, b)); else setRange(Math.min(a, v), v);
      draw(); changed();
    };
    for (const w of ["f", "t"] as const) {
      sel(`${w}s`).onchange = () => { sel(`${w}a`).innerHTML = ayahOpts(+sel(`${w}s`).value, 1); read(w); };
      sel(`${w}a`).onchange = () => read(w);
    }
    const readUnit = (which: "f" | "t") => {
      if (!isBy(by) || by === "range") return;
      const v = +sel(`u${which}`).value;
      if (which === "f") { uf = v; ut = Math.max(ut, v); } else { ut = v; uf = Math.min(uf, v); }
      fillUnits(); setRange(...unitSpan(by, uf, ut)); draw(); changed();
    };
    sel("uf").onchange = () => readUnit("f");
    sel("ut").onchange = () => readUnit("t");
    body.querySelectorAll<HTMLElement>(`#${id}-by button`).forEach((x) => (x.onclick = () => {
      by = x.dataset.v ?? by;
      // (an ayah to an ayah keeps the stretch as it stands: what the tab before it held, to narrow or widen)
      if (isBy(by) && by !== "range") { uf = ut = here(by); fillUnits(); setRange(...unitSpan(by, uf, ut)); }
      draw(); changed();
    }));
    if (isBy(by) && by !== "range") { fillUnits(); setRange(...unitSpan(by, uf, ut)); }
    draw();
  };
  return { html, wire, by: () => by, span: () => [a, b] };
}
