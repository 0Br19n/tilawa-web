// السجل والأخطاء: past takes, the weekly report, sharing a take, and the mistakes to review.
import { pageOf, ayahId, surahName, arNum, ayahAt, ayahOr, itemAt, few } from "../data";
import { state, stats, deleteSession, forgetAllMistakes, settings, type TakeKind, type SessionRec, saveSettings } from "../store";
import { todayKey, pagesN } from "../hifz";
import { rangeText, fmtDur, plural, timesN, wireGo, fmtWhen, todayMistakes } from "./shared";
import { esc, CLASS_AR, ICON, openSheet, snapshot, undoToast, $, toast, ask, S } from "./common";
import { hifzHub } from "./hub";
import { getRec, getRecWithTimes, delRec, dropRecLater, type RecTimes } from "../rec";
import { wirdLog } from "./wirdlog";
import { srcFor, reciterName } from "../audio";
import { mushaf, player } from "./app";
import { shell } from "./widget";
import { wkey, unkey } from "../mushaf";
import { loadSimilar, SIM_KEY, dismissMistake } from "./live";
import { syncHeat } from "./veil";
export const KIND_AR: Record<TakeKind, string> = { tasmee: "تسميع", read: "قراءة", hifz: "ورد الحفظ", thabit: "ورد التثبيت", quiz: "اختبرني", talqin: "تلقين" };
/** السجل: every take, newest first, by day: what was read, for how long, and its mistakes */
/** the two halves of السجل: the takes, and the days of the memorization wird */
export const logTabs = (on: "takes" | "wird") => `<div class="seg wide hs-tabs" id="hs-tabs"><button data-v="takes" class="${on === "takes" ? "on" : ""}">التلاوات</button><button data-v="wird" class="${on === "wird" ? "on" : ""}">الأوراد</button></div>`;
export function wireLogTabs(body: HTMLElement) {
  body.querySelector<HTMLElement>('#hs-tabs [data-v="takes"]')!.onclick = () => historyView();
  body.querySelector<HTMLElement>('#hs-tabs [data-v="wird"]')!.onclick = () => wirdLog(hifzHub);
}
export function historyView(shown = 40, open: string | null = null, back: () => void = hifzHub): HTMLElement {
  cmpStop(); freeRecUrls();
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
  const body = openSheet("السجل", `${back === hifzHub ? logTabs("takes") : ""}
    <div class="hero-stats">
      <div><b>${arNum(st.streak)}</b><small>${few(st.streak) ? "أيام متتالية" : st.streak === 2 ? "يومان متتاليان" : st.streak === 1 ? "يوم متتالٍ" : "يوماً متتالياً"}</small></div>
      <div><b>${arNum(Math.round(weekMin))}</b><small>دقيقة هذا الأسبوع</small></div>
      <div><b>${arNum(all.length)}</b><small>تلاوة</small></div>
    </div>
    ${all.length ? weekReport(all) : ""}
    ${all.length ? html : `<p class="empty">لا تلاوات بعد. كل تلاوة بالمايك تُحفظ هنا بمدتها وما قرأته وأخطائها.</p>`}
    ${all.length > shown ? `<div class="btns"><button class="btn wide" id="hs-more">عرض المزيد</button></div>` : ""}`, { tall: true, back });
  if (back === hifzHub) wireLogTabs(body);
  wireGo(body);
  // (a comparison playing, or a take's recording, stops with the sheet: it read on with nothing on the screen to stop it)
  S.sheetClose = () => { cmpStop(); body.querySelectorAll("audio").forEach((a) => a.pause()); freeRecUrls(); };
  body.querySelectorAll<HTMLElement>("[data-hs]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.hs!, y = body.scrollTop; // (the sheet's own scroll: kept, not back to the top)
    historyView(shown, open === id ? null : id, back).scrollTop = y;
  }));
  body.querySelectorAll<HTMLElement>("[data-del]").forEach((b) => (b.onclick = () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "اضغط مرة أخرى للحذف"; return; }
    const y = body.scrollTop, undo = snapshot(), at = state.sessions.find((x) => x.id === b.dataset.del)?.start;
    deleteSession(b.dataset.del!); historyView(shown, null, back).scrollTop = y;
    if (at) dropRecLater(at, () => !state.sessions.some((x) => x.start === at));
    undoToast("حُذفت من السجل", () => { undo(); if ($("sheet-title").textContent === "السجل") historyView(shown, open, back).scrollTop = y; });
  }));
  body.querySelectorAll<HTMLElement>("[data-share]").forEach((b) => (b.onclick = () => { const r = state.sessions.find((x) => x.id === b.dataset.share); if (r) shareTake(r); }));
  // the open take's recording, to listen to (it goes with «شارك» too)
  body.querySelectorAll<HTMLElement>("[data-rec]").forEach(async (el) => {
    const got = await getRecWithTimes(Number(el.dataset.rec));
    if (!got || !el.isConnected) return;
    const url = URL.createObjectURL(got.blob);
    recUrls.push(url);
    const ids = Object.keys(got.times).map(Number).filter((id) => ayahOr(id)).sort((a, b) => a - b); // (a key that is no ayah is left out, not thrown on)
    el.innerHTML = `<small>تسجيل التلاوة</small><audio controls preload="metadata" src="${url}"></audio>${ids.length ? compareHtml(ids) : ""}<button class="btn hs-delrec" type="button">${ICON.x} احذف التسجيل</button>`;
    // (one sound at a time: the reciter, or a comparison, stands still for it)
    el.querySelector("audio")!.addEventListener("play", () => { player.halt(); if (cmpAudio && !cmpAudio.paused) el.querySelector<HTMLElement>('[data-cmp="stop"]')?.click(); });
    if (ids.length) wireCompare(el, url, got.times, ids);
    // the recording alone goes (it takes room on the phone); the take stays in السجل with its mistakes
    el.querySelector<HTMLElement>(".hs-delrec")!.onclick = async () => {
      if (!(await ask("حذف التسجيل", "يُحذف صوت هذه التلاوة من الجوال، وتبقى التلاوة في السجل بأخطائها وتاريخها.", "احذف التسجيل", { danger: true }))) return;
      cmpStop(); await delRec(Number(el.dataset.rec)); URL.revokeObjectURL(url);
      const y = body.scrollTop; historyView(shown, open, back).scrollTop = y;
      toast("حُذف التسجيل، وبقيت التلاوة", "", 2400);
    };
    const sh = el.parentElement?.querySelector<HTMLElement>("[data-share]");
    if (sh) sh.innerHTML = `${ICON.up} شارك مع التسجيل`;
  });
  document.getElementById("hs-more")?.addEventListener("click", () => { const y = body.scrollTop; historyView(shown + 40, open, back).scrollTop = y; });
  return body;
}
// ---------- قارن بصوت القارئ: each ayah of the take in his voice and then the reciter's ----------
/** the recordings opened in the log are held in memory by their links: let go when the log is drawn again or closed
 *  (until 7.33 each one opened stayed in memory until the app was closed) */
const recUrls: string[] = [];
function freeRecUrls() { for (const u of recUrls.splice(0)) URL.revokeObjectURL(u); }
let cmpRun = 0; // (a newer play, or a stop, ends the one before)
let cmpAudio: HTMLAudioElement | null = null;
function cmpStop() { cmpRun++; cmpAudio?.pause(); }
/** one clip: the take's recording between two times, or the reciter's ayah whole; resolves when it ends or is stopped */
function clip(src: string, run: number, from = 0, to = 0): Promise<boolean> {
  return new Promise((res) => {
    const a = cmpAudio ?? (cmpAudio = new Audio());
    a.pause();
    const done = (ok: boolean) => { a.ontimeupdate = a.onended = a.onerror = null; res(ok && run === cmpRun); };
    a.src = src;
    a.onloadedmetadata = () => { if (from) a.currentTime = from / 1000; a.onloadedmetadata = null; };
    a.ontimeupdate = () => { if (run !== cmpRun) { a.pause(); done(false); } else if (to && a.currentTime * 1000 >= to) { a.pause(); done(true); } };
    a.onended = () => done(true);
    a.onerror = () => done(false);
    a.play().catch(() => done(false));
  });
}
function compareHtml(ids: number[]): string {
  return `<div class="cmp"><div class="cmp-head"><b>قارن بصوت القارئ</b><small>${reciterName(settings.reciter)}</small></div>
    <div class="btns"><button class="btn primary" data-cmp="all">${ICON.play} صوتي ثم القارئ، آية آية</button><button class="btn" data-cmp="stop" hidden>إيقاف</button></div>
    <ul class="list cmp-list">${ids.map((id) => { const y = ayahAt(id); return `<li><div class="row"><span class="main"><b>${surahName(y.s)} ${arNum(y.a)}</b></span><button class="btn sm" data-cmp="me:${id}">صوتي</button><button class="btn sm" data-cmp="qa:${id}">القارئ</button></div></li>`; }).join("")}</ul></div>`;
}
function wireCompare(el: HTMLElement, url: string, times: RecTimes, ids: number[]) {
  // (the engine tells of a word a moment after it is said: a little before the ayah's first word and after its last)
  const mine = (id: number, run: number) => { const t = times[id]!; return clip(url, run, Math.max(0, t[0] - 1500), t[1] + 1000); };
  const theirs = async (id: number, run: number) => { const s = await srcFor(id); if (run !== cmpRun) return false; const ok = await clip(s.src, run); if (s.src.startsWith("blob:")) URL.revokeObjectURL(s.src); return ok; };
  const stopB = el.querySelector<HTMLElement>('[data-cmp="stop"]')!;
  const busy = (on: boolean) => { stopB.hidden = !on; };
  const playing = (id: number | 0, who = "") => el.querySelectorAll<HTMLElement>(".cmp-list .row").forEach((r, i) => { r.classList.toggle("on", ids[i] === id); const b = r.querySelector("b"); if (b) b.dataset.who = ids[i] === id ? who : ""; });
  el.querySelectorAll<HTMLElement>("[data-cmp]").forEach((b) => (b.onclick = async () => {
    const v = b.dataset.cmp!;
    cmpStop();
    if (v === "stop") { busy(false); playing(0); return; }
    player.stop(); el.querySelector("audio")?.pause();
    const run = cmpRun;
    busy(true);
    if (v === "all") {
      for (const id of ids) {
        playing(id, "صوتي"); if (!(await mine(id, run))) break;
        playing(id, "القارئ"); if (!(await theirs(id, run))) break;
      }
    } else {
      const [w, n] = v.split(":"); const id = Number(n);
      playing(id, w === "me" ? "صوتي" : "القارئ");
      await (w === "me" ? mine(id, run) : theirs(id, run));
    }
    if (run === cmpRun) { busy(false); playing(0); }
  }));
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
    const mp3 = rec.type === "audio/mpeg", type = mp3 ? "audio/mpeg" : "audio/wav"; // (7.44: MP3 from now; older takes are WAV)
    const name = `tilawa-${new Date(s.start).toISOString().slice(0, 16).replace(/[:T]/g, "-")}.${mp3 ? "mp3" : "wav"}`;
    if (sh?.shareFile) {
      // the file goes to the app in pieces (the bridge carries text), and the app shares it with the summary
      const b64 = await new Promise<string>((res) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(",")[1] ?? ""); r.readAsDataURL(rec); });
      const CH = 1 << 20;
      sh.fileBegin!(name);
      for (let i = 0; i < b64.length; i += CH) sh.fileChunk!(b64.slice(i, i + CH));
      return sh.shareFile(text, type);
    }
    const file = new File([rec], name, { type });
    if (navigator.canShare?.({ files: [file] })) { navigator.share({ files: [file], text }).catch(() => {}); return; }
    const a = document.createElement("a"); a.href = URL.createObjectURL(file); a.download = name; a.click();
    toast("نُزّل التسجيل");
    return;
  }
  if (sh?.share) return sh.share(text);
  if (navigator.share) { navigator.share({ text }).catch(() => {}); return; }
  navigator.clipboard?.writeText(text).then(() => toast("نُسخ الملخص، الصقه حيث تريد")).catch(() => {});
}
export function reviewView(tab: "weak" | "today" | "similar" = "weak") {
  const st = stats();
  const today = todayMistakes();
  const sims = Object.values(loadSimilar()).sort((x, y) => y.n - x.n || y.t - x.t);
  const seg = `<div class="seg wide" id="rv-tab"><button data-v="weak" class="${tab === "weak" ? "on" : ""}">الأكثر تكراراً</button><button data-v="today" class="${tab === "today" ? "on" : ""}">اليوم${today.length ? ` (${arNum(today.length)})` : ""}</button><button data-v="similar" class="${tab === "similar" ? "on" : ""}">المتشابهات${sims.length ? ` (${arNum(sims.length)})` : ""}</button></div>`;
  const ayLine = (id: number) => { const a = ayahAt(id); return `<button class="main" style="text-align:start" data-go="${id}"><span class="qtxt">${esc(a.w.slice(0, 7).join(" "))}${a.w.length > 7 ? "…" : ""}</span><small>${surahName(a.s)} · آية ${arNum(a.a)}</small></button>`; };
  const rows = tab === "similar"
    ? (sims.length
      ? `<p class="note">انتقلت فيها من آية إلى شبيهتها. راجع الموضعين معاً.</p>
         ${sims.map((x) => `<div class="sim"><div class="sim-h"><small>${x.n > 1 ? `حصل ${timesN(x.n)}` : "حصل مرة"}</small><button class="dl-btn" data-unsim="${x.a}-${x.b}" aria-label="احذفه">${ICON.x}</button></div>
           <div class="sim-r"><span class="sim-l">الصواب</span>${ayLine(x.a)}</div><div class="sim-r"><span class="sim-l wrong">انتقلت إلى</span>${ayLine(x.b)}</div></div>`).join("")}`
      : `<p class="empty">لا متشابهات بعد. إذا انتقلت أثناء التسميع من آية إلى آية تشبهها، يُسجَّل الموضعان هنا.</p>`)
    : tab === "today"
    ? (today.length
      ? `<p class="note">أخطاء اليوم. اضغط الموضع لتذهب إليه.</p>
         <ul class="list">${today.map((m) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? ""}</small></button></div></li>`).join("")}</ul>`
      : `<p class="empty">لا أخطاء اليوم.</p>`)
    : st.weak.length
    ? `<p class="note">أكثر ما تخطئ فيه. اضغط الموضع لتذهب إليه، وامسحه إذا أتقنته.</p>
       <ul class="list">${st.weak.map(({ m, n }) => `<li><div class="row"><button class="main" style="text-align:start" data-go="${ayahId(m.s, m.a)}"><span class="qtxt">${esc(m.text)}</span><small>${surahName(m.s)} · آية ${arNum(m.a)} · ${CLASS_AR[m.cls] ?? ""} · ${timesN(n)}</small></button><button class="dl-btn" data-forget="${m.s}:${m.a}:${m.w}" aria-label="مسح هذا الخطأ">${ICON.x}</button></div></li>`).join("")}</ul>
       <div class="btns"><button class="btn wide" id="forget-all" style="color:var(--carmine)">مسح كل الأخطاء</button></div>`
    : `<p class="empty">لا أخطاء للمراجعة. تظهر هنا الكلمات التي تتكرر أخطاؤك فيها بعد جلسات التلاوة.</p>`;
  // the past mistakes coloured on the pages: off unless turned on here
  const heatRow = `<div class="set"><span>إظهار الأخطاء السابقة على المصحف<small>تتلوّن كلمات أخطائك، وتغمق مع التكرار</small></span><button class="sw ${settings.heat ? "on" : ""}" id="rv-heat" role="switch" aria-checked="${settings.heat}"></button></div>`;
  const body = openSheet("أخطائي", heatRow + seg + rows, { back: hifzHub });
  $("rv-heat").onclick = () => {
    settings.heat = !settings.heat; saveSettings(); syncHeat();
    $("rv-heat").classList.toggle("on", settings.heat); $("rv-heat").setAttribute("aria-checked", String(settings.heat));
  };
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

