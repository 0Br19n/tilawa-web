// Listening from an ayah, bookmarks, and التحميلات (mushafs, tafsirs, reciters).
import { live, starting } from "./live";
import { toast, openSheet, ICON, $, closeSheet, esc } from "./common";
import { RECITERS, downloaded, reciterBytes, onJob, job, cancelDownload, download, reciterName, removeDownloads } from "../audio";
import { settings, saveSettings, state } from "../store";
import { ayahSheet, fmtMB } from "./shared";
import { repLabel } from "./player";
import { player } from "./app";
import { pageRange, pageOf, ayahAt, surahName, arNum, surahs } from "../data";
import { indexSheet } from "./index";
import { settingsSheet, offerMushaf, tajweedKey } from "./settings";
import { MUSHAFS, isBundled, downloadedPages, downloadMushaf, removeMushaf, type MushafKind } from "../qpc";
import { TAFSIRS, tafsirDownloaded, downloadTafsir, removeTafsir } from "../tafsir";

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
export let unJob: (() => void) | null = null;
export let dlBack: () => void = () => settingsSheet();
export function downloadsView(back?: () => void) {
  if (back) dlBack = back;
  const body = openSheet("التحميلات", `
    <h3 style="margin-top:0">المصاحف</h3>
    <p class="note">المصاحف المطبوعة تُحمَّل صفحاتها عند فتحها، أو حمّلها كاملة لتقرأ بلا إنترنت.</p>
    <ul class="list" id="ms-list"></ul>
    <h3>التفاسير</h3>
    <p class="note">الميسر موجود في التطبيق. والبقية تُحمَّل سورةً سورة عند فتحها، أو حمّلها كاملة.</p>
    <ul class="list" id="tf-list"></ul>
    <h3>التلاوات</h3>
    <p class="note">حمّل تلاوة قارئ لتستمع إليها بلا إنترنت.</p>
    <div id="job"></div>
    <ul class="list">${RECITERS.map(([r, n]) => {
      const d = downloaded(r);
      return `<li><button class="row rec-row" data-rec="${r}"><span class="main"><b>${n}${r === settings.reciter ? ' <span class="pill ok">القارئ الحالي</span>' : ""}</b><small>${d.surahs.length >= 114 ? `محمّل كاملاً · ${fmtMB(d.bytes)}` : d.surahs.length ? `${arNum(d.surahs.length)} من ١١٤ سورة · ${fmtMB(d.bytes)} من ${fmtMB(reciterBytes(r))}` : `كاملاً قرابة ${fmtMB(reciterBytes(r))}`}</small></span>${ICON.down.replace("<svg", '<svg style="color:var(--frame)"')}</button></li>`;
    }).join("")}</ul>`, { back: dlBack, tall: true, onClose: () => { unJob?.(); unJob = null; } });
  drawJob();
  unJob?.(); unJob = onJob(drawJob);
  body.querySelectorAll<HTMLElement>("[data-rec]").forEach((b) => (b.onclick = () => reciterDownloads(b.dataset.rec!)));
  drawTafsirList();
  drawMushafList();
}
export type DlJob = { done: number; sig: { cancelled: boolean }; err?: string };
export const msJobs = new Map<string, DlJob>();
export let msSeq = 0;
export const loadingText = (done: number, total: number) => `جارٍ التحميل… ${arNum(Math.round((done / total) * 100))}٪`;
/** while something downloads only its line of text changes: rebuilding the list every moment would swallow a tap on «إيقاف» */
export const setSub = (list: string, id: string, text: string) => { const el = document.querySelector<HTMLElement>(`#${list} [data-row="${id}"] small`); if (el) el.textContent = text; };
export async function drawMushafList() {
  const my = ++msSeq;
  if (!document.getElementById("ms-list")) return;
  const rows = await Promise.all(MUSHAFS.filter((m) => !isBundled(m.id)).map(async (m) => {
    const have = await downloadedPages(m.id), j = msJobs.get(m.id);
    const sub = j ? (j.err ? esc(j.err) : loadingText(j.done, 604)) : have >= 604 ? "محمّل كاملاً" : have ? `${arNum(have)} من ٦٠٤ صفحة · ${m.size}` : m.size;
    const del = `<button class="linkbtn danger" data-msd="${m.id}">حذف</button>`;
    const get = `<button class="dl-btn" data-msg="${m.id}" aria-label="${have ? "أكمل تحميل" : "تحميل"} ${m.name}">${ICON.down}</button>`;
    // some pages only (downloaded while reading, or a download that was stopped): they can be removed, or the rest fetched
    const btn = j && !j.err ? `<button class="linkbtn danger" data-msx="${m.id}">إيقاف</button>` : have >= 604 ? del : have ? del + get : get;
    const use = settings.mushaf === m.id ? ' <span class="pill ok">المستخدم</span>' : "";
    return `<li><div class="row" data-row="${m.id}"><span class="main"><b>${m.name}${use}</b><small>${sub}</small></span>${m.id === "tajweed" ? `<button class="linkbtn" data-tjk>الألوان</button>` : ""}${btn}</div></li>`;
  }));
  const ul = document.getElementById("ms-list");
  if (!ul || my !== msSeq) return; // closed meanwhile, or a newer state is already being drawn
  ul.innerHTML = rows.join("");
  ul.querySelectorAll<HTMLElement>("[data-msg]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.msg as MushafKind;
    const j: DlJob = { done: 0, sig: { cancelled: false } };
    msJobs.set(id, j); drawMushafList();
    downloadMushaf(id, (n) => { j.done = n; if (msJobs.get(id) === j) setSub("ms-list", id, loadingText(n, 604)); }, j.sig)
      .then(() => { if (msJobs.get(id) === j) msJobs.delete(id); drawMushafList(); if (!j.sig.cancelled) { toast("اكتمل تحميل المصحف"); offerMushaf(id); } })
      .catch((e) => { if (j.sig.cancelled) return; j.err = String((e as Error).message ?? e); drawMushafList(); setTimeout(() => { if (msJobs.get(id) === j) { msJobs.delete(id); drawMushafList(); } }, 5000); });
  }));
  ul.querySelectorAll<HTMLElement>("[data-tjk]").forEach((b) => (b.onclick = () => tajweedKey(() => downloadsView())));
  ul.querySelectorAll<HTMLElement>("[data-msx]").forEach((b) => (b.onclick = () => { const j = msJobs.get(b.dataset.msx!); if (j) j.sig.cancelled = true; msJobs.delete(b.dataset.msx!); drawMushafList(); }));
  ul.querySelectorAll<HTMLElement>("[data-msd]").forEach((b) => (b.onclick = async () => {
    if (!b.dataset.sure) { b.dataset.sure = "1"; b.textContent = "تأكيد الحذف"; return; }
    await removeMushaf(b.dataset.msd as MushafKind); drawMushafList();
  }));
}
export const TF_SIZE: Record<string, string> = { saadi: "قرابة ٧ ميجا", ibnkathir: "قرابة ٨٠ ميجا", tabari: "قرابة ١٠٠ ميجا" };
export const tfJobs = new Map<string, DlJob>();
export function drawTafsirList() {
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
    await removeTafsir(b.dataset.tfd!); drawTafsirList();
  }));
}
/** the audio download in progress. Built once; while it runs only the numbers change, so «إيقاف» stays under the finger */
export function drawJob() {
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
export function reciterDownloads(rec: string, back?: () => void) {
  const render = () => {
    const have = new Set(downloaded(rec).surahs);
    const queued = new Set(job && job.rec === rec ? job.queue : []);
    const body = openSheet(reciterName(rec), `
      <div id="job"></div>
      <div class="btns" style="margin:0 0 12px">
        <button class="btn primary" id="d-all">${ICON.down} تحميل المصحف كاملاً</button>
        <button class="btn" id="d-use">${rec === settings.reciter ? `${ICON.check} القارئ الحالي` : "اجعله القارئ الحالي"}</button>
      </div>
      <p class="note">المصحف كاملاً قرابة ${fmtMB(reciterBytes(rec))}، فيُفضّل Wi‑Fi. أو حمّل السور التي تحتاجها فقط.</p>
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
    $("d-use").onclick = () => { settings.reciter = rec; saveSettings(); render(); };
    const del = document.getElementById("d-del");
    if (del) del.onclick = async () => {
      if (!del.dataset.sure) { del.dataset.sure = "1"; del.textContent = "اضغط مرة أخرى لتأكيد الحذف"; return; }
      await removeDownloads(rec); render();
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
