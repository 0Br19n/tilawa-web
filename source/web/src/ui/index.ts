// The index (surahs, juz, bookmarks) and search.
import { surahOfPage, pageNames, surahs, surahFirstPage, arNum, juzFirstPage, ayahAt, pageRange, surahName, skeleton, normalize, ayahId, pageOf, TOTAL_PAGES, searchAyahs, ayahsN } from "../data";
import { mushaf } from "./app";
import { openSheet, $, esc } from "./common";
import { bookmarksHtml } from "./listen";
import { wireGo } from "./shared";

// ---------- index ----------
export function indexSheet(tab: "surah" | "juz" | "bm" = "surah") {
  const here = surahOfPage(mushaf.page);
  const body = openSheet("الفهرس", `
    <div class="tabs" id="tabs"><button data-t="surah" class="on">السور</button><button data-t="juz">الأجزاء</button><button data-t="bm">العلامات</button></div>
    <div id="ix"></div>`, { tall: true });
  const ix = $("ix");
  const draw = (t: string) => {
    body.querySelectorAll<HTMLElement>("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.t === t));
    ix.innerHTML = t === "bm" ? bookmarksHtml() : t === "surah"
      ? `<ul class="list">${surahs.map((s, i) => `<li><button class="row${i + 1 === here ? " here" : ""}" data-page="${surahFirstPage(i + 1)}"><span class="num"><span>${arNum(i + 1)}</span></span><span class="main"><b>${s.name}</b><small>${s.mk ? "مكية" : "مدنية"} · ${ayahsN(s.n)}</small></span><span class="aside">ص ${arNum(surahFirstPage(i + 1))}</span></button></li>`).join("")}</ul>`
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
export function getRecent(): string[] { try { const v: unknown = JSON.parse(localStorage.getItem("tasmee.recent") ?? "[]"); return Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.slice(0, 60)).slice(0, 8) : []; } catch { return []; } }
export function addRecent(q: string) {
  const r = [q, ...getRecent().filter((x) => x !== q)].slice(0, 8);
  try { localStorage.setItem("tasmee.recent", JSON.stringify(r)); } catch {}
}
export function searchSheet(initial = "") {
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
    const one = sm.length === 1 ? sm[0] : undefined;
    if (num && one && words && words !== "سوره" && !wantsJuz && num <= one.s.n) {
      const id = ayahId(one.i + 1, num);
      nav.push(`<li><button class="row" data-go="${id}"><span class="num"><span>${arNum(num)}</span></span><span class="main"><b>سورة ${one.s.name} · آية ${arNum(num)}</b><small>صفحة ${arNum(pageOf(id))}</small></span></button></li>`);
    }
    if (num && !wantsJuz && (!words || /^(صفح|ص$|الصفح)/.test(words)) && num <= TOTAL_PAGES)
      nav.push(`<li><button class="row" data-page="${num}"><span class="num"><span>${arNum(num)}</span></span><span class="main"><b>صفحة ${arNum(num)}</b><small>${pageNames(num)}</small></span></button></li>`);
    if (num && num <= 30 && (wantsJuz || !words))
      nav.push(`<li><button class="row" data-page="${juzFirstPage(num)}"><span class="num"><span>${arNum(num)}</span></span><span class="main"><b>الجزء ${arNum(num)}</b><small>يبدأ من صفحة ${arNum(juzFirstPage(num))}</small></span></button></li>`);
    const ay = n.length >= 2 && !num ? searchAyahs(term, 200) : [];
    sr.innerHTML = `
      ${nav.length ? `<ul class="list">${nav.join("")}</ul>` : ""}
      ${sm.length ? `<h3>السور</h3><ul class="list">${sm.map(({ s, i }) => `<li><button class="row" data-page="${surahFirstPage(i + 1)}"><span class="num"><span>${arNum(i + 1)}</span></span><span class="main"><b>سورة ${s.name}</b><small>${ayahsN(s.n)}</small></span></button></li>`).join("")}</ul>` : ""}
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
