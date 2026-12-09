// السجل والأخطاء: past takes, the weekly report, sharing a take, and the mistakes to review.
import { usesLatinDigits, pageOf, ayahId, surahName, arNum, ayahAt, itemAt } from "../data";
import { state, stats, deleteSession, forgetAllMistakes, settings, type TakeKind, type SessionRec, type Mistake } from "../store";
import { todayKey, pagesN } from "../hifz";
import { rangeText, fmtDur, plural, timesN, wireGo } from "./shared";
import { esc, CLASS_AR, ICON, openSheet, snapshot, undoToast, $, toast, ask } from "./common";
import { hifzHub } from "./hub";
import { getRec } from "../rec";
import { shell } from "./widget";
import { wkey, unkey } from "../mushaf";
import { loadSimilar, SIM_KEY, dismissMistake } from "./live";
import { mushaf } from "./app";

/** a date or time in Arabic. The formatters are kept: making one for every line was what made «السجل» slow to open */
export const whenFmt = new Map<string, Intl.DateTimeFormat>();
export function fmtWhen(t: number, o: Intl.DateTimeFormatOptions): string {
  const k = (usesLatinDigits() ? "l" : "a") + JSON.stringify(o);
  let f = whenFmt.get(k);
  if (!f) whenFmt.set(k, (f = new Intl.DateTimeFormat(usesLatinDigits() ? "ar-AE-u-nu-latn" : "ar-AE-u-nu-arab", o)));
  return f.format(t);
}
export const KIND_AR: Record<TakeKind, string> = { tasmee: "تسميع", read: "قراءة", hifz: "ورد الحفظ", thabit: "ورد التثبيت", quiz: "اختبرني" };
/** السجل: every take, newest first, by day: what was read, for how long, and its mistakes */
export function historyView(shown = 40, open: string | null = null): HTMLElement {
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
export function weekReport(all: SessionRec[]): string {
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
  const first = itemAt(days, 0), today = itemAt(days, 6);
  const now = wk(first, today + D), before = wk(first - 7 * D, first);
  const trend = !now.pages || !before.pages ? "" : now.rate < before.rate * 0.85 ? `<em class="up">أقل من الأسبوع الماضي</em>` : now.rate > before.rate * 1.15 ? `<em class="down">أكثر من الأسبوع الماضي</em>` : "مثل الأسبوع الماضي";
  const byPage = new Map<number, number>();
  for (const s of now.ss) for (const m of s.mistakes) { const pg = pageOf(ayahId(m.s, m.a)); byPage.set(pg, (byPage.get(pg) ?? 0) + 1); }
  const top = [...byPage.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
  const dn = (t: number) => fmtWhen(t, { weekday: "short" });
  return `<div class="wk">
    <div class="wk-bars">${mins.map((m, i) => `<div class="wk-d"><i style="height:${Math.round((m / max) * 100)}%"></i><small>${i === 6 ? "اليوم" : dn(itemAt(days, i))}</small></div>`).join("")}</div>
    ${now.pages ? `<p class="wk-l">أخطاؤك هذا الأسبوع: ${now.errs ? `${arNum(Math.round(now.rate * 10) / 10)} لكل صفحة` : "لا أخطاء"}${trend ? ` · ${trend}` : ""}</p>` : ""}
    ${top.length ? `<p class="wk-l">أكثر الصفحات أخطاءً: ${top.map(([pg, n]) => `<button class="linkbtn" data-page="${pg}">صفحة ${arNum(pg)} (${arNum(n)})</button>`).join(" ")}</p>` : ""}
  </div>`;
}
/** a take's summary sent on (to a teacher, say): what was read, for how long, and its mistakes */
export async function shareTake(s: SessionRec) {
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
export function todayMistakes(): Mistake[] {
  const key = todayKey(), by = new Map<string, Mistake>();
  for (const se of state.sessions) if (todayKey(se.start) === key) for (const m of se.mistakes) by.set(wkey(m.s, m.a, m.w), m);
  return [...by.values()].sort((x, y) => ayahId(x.s, x.a) - ayahId(y.s, y.a) || x.w - y.w);
}
export function reviewView(tab: "weak" | "today" | "similar" = "weak") {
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
    undoToast("حُذف", () => { const a2 = loadSimilar(); if (was) a2[k] = was; localStorage.setItem(SIM_KEY, JSON.stringify(a2)); if ($("sheet-title").textContent === "أخطائي") reviewView("similar"); });
  }));
  wireGo(body);
  body.querySelectorAll<HTMLElement>("[data-forget]").forEach((b) => (b.onclick = () => {
    const [s0, a, w] = unkey(b.dataset.forget!);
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

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  // the first formatter of each kind is the slow one (the Arabic date tables are loaded): made while the app is idle, not when «السجل» opens
  (window.requestIdleCallback ?? ((f: () => void) => setTimeout(f, 3000)))(() => {
    for (const o of [{ weekday: "long", day: "numeric", month: "long" }, { hour: "numeric", minute: "2-digit" }, { weekday: "short" }] as Intl.DateTimeFormatOptions[]) fmtWhen(0, o);
  });
}
