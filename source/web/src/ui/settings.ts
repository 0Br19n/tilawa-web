// الإعدادات, and choosing a mushaf.
import { lookSheet, ACCENTS } from "./look";
import { KEEP_DAYS, keepName, staleTakes, pruneLogs, KEEP_OK } from "../prune";
import { plural } from "./shared";
import { downloadsView, drawMushafList, tourSheet } from "./lazy";
import { settings, saveSettings, clearAll } from "../store";
import { fullShell, loadEngine, autoTier } from "../engine";
import { toast, openSheet, esc, ICON, errCount, secs, ask, applyTheme, $, errList, S, closeSheet } from "./common";
import { live, starting } from "./live";
import { modeSheet } from "./mode";
import { arNum, pageRange, setPageStarts, pageOf } from "../data";
import { mushafInfo, MUSHAFS, TAJWEED, TJ_SCHEMES, tjColors, setTjScheme, loadLayout, downloadedPages, type MushafKind } from "../qpc";
import { Recorder, clearRecs } from "../rec";
import { shell, syncReminder } from "./widget";
import { autoBackupNote, autoBackup, saveBackup, openBackup } from "./backup";
import { bootMs, engineMs, mushaf } from "./app";
import { repLabel } from "./player";
import { onPage } from "./scrub";
import { syncHeat } from "./veil";

// ---------- settings ----------
/** what the chosen listening model means on this device */
/** the full model in the app: downloaded on request, its progress shown in the note */
export let fullPoll = 0;
export function watchFull() {
  clearInterval(fullPoll);
  fullPoll = window.setInterval(() => {
    const st = fullShell()?.fullState() ?? "ready", el = document.getElementById("tier-note");
    if (el) el.textContent = tierNote();
    if (st.startsWith("dl:")) return;
    clearInterval(fullPoll);
    if (st === "ready") { toast("اكتمل تحميل النموذج الكامل"); if (!live && !starting) loadEngine().catch(() => {}); }
    else if (st.startsWith("err:")) toast("تعذّر تحميل النموذج الكامل. تأكد من الإنترنت ثم أعد المحاولة");
  }, 700);
}
export const tierNote = () => {
  const sh = fullShell(), st = sh?.fullState() ?? "ready";
  if (sh && st.startsWith("dl:")) return `جارٍ تحميل النموذج الكامل… ${arNum(Number(st.slice(3)))}٪`;
  if (sh && settings.tier === "full" && st !== "ready") return "النموذج الكامل غير محمّل: يُستعمل الخفيف حتى تحمّله (قرابة ٦٨ ميجا)";
  return tierNoteBase();
};
export const tierNoteBase = () => settings.tier === "auto"
  ? `يختار لجهازك: ${autoTier() === "full" ? "الكامل" : "الخفيف، وهو الأسرع والأسلس على الجوال ودقته قريبة من الكامل"}`
  : settings.tier === "full" ? "أدق قليلاً وأثقل: قد يتأخر عن تلاوتك على الجوال" : "أسرع وأخف، ودقته قريبة من الكامل";
export function settingsSheet() {
  const seg = (name: string, opts: [string, string][], val: string) =>
    `<div class="seg" data-seg="${name}">${opts.map(([v, l]) => `<button data-v="${v}" class="${v === val ? "on" : ""}">${l}</button>`).join("")}</div>`;
  const sw = (name: string, on: boolean) => `<button class="sw ${on ? "on" : ""}" data-sw="${name}" role="switch" aria-checked="${on}"></button>`;
  const body = openSheet("الإعدادات", `
    <button class="lk-open" id="look-open" type="button"><span class="lk-dots">${ACCENTS.slice(0, 4).map(([, , n, d]) => `<i style="background:${document.documentElement.dataset.theme === "dark" ? n : d}"></i>`).join("")}</span><span class="main"><b>المظهر</b><small>الألوان والخلفية وترتيب الشريط السفلي</small></span><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg></button>
    <h3>المصحف</h3>
    <div class="set"><span>الوضع الليلي<small>تلقائي: يتبع إعداد الجوال</small></span>${seg("theme", [["auto", "تلقائي"], ["light", "نهاري"], ["dark", "ليلي"]], settings.theme)}</div>
    <div class="set"><span>الأرقام<small>في القوائم والعدّادات. أرقام الآيات في المصحف تبقى كما هي</small></span>${seg("digits", [["ar", "&#1633;&#1634;&#1635;"], ["en", "123"]], settings.digits)}</div>
    <div class="set"><span>شكل المصحف<small id="ms-sub">${settings.mushaf === "app" ? "مصحف التطبيق: تقدر تكبّر خطه" : esc(mushafInfo(settings.mushaf)!.sub) + "، وحجمه ثابت"}</small></span>
      <select class="sel" id="ms">${[["app", "مصحف التطبيق"], ...MUSHAFS.map((m) => [m.id, m.name])].map(([v, l]) => `<option value="${v}" ${v === settings.mushaf ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <div class="set"><span>حجم الخط<small>${settings.mushaf === "app" ? "الحجم الأصلي يملأ الصفحة كالمصحف الورقي" : "للمصحف المطبوع حجم ثابت كصفحته الورقية"}</small></span>
      <div class="stepper${settings.mushaf === "app" ? "" : " off"}" id="fs-st"><button data-fs="-1" aria-label="تصغير">−</button><output id="fs">${arNum(Math.round(settings.fontScale * 100))}٪</output><button data-fs="1" aria-label="تكبير">+</button></div></div>

    ${settings.mushaf === "tajweed" ? `<div class="set col"><span>ألوان التجويد<small><button class="linkbtn" id="tjk-open">مفتاح الألوان</button></small></span>${seg("tjScheme", TJ_SCHEMES.map((x) => [x.id, x.name]), settings.tjScheme)}</div>` : ""}
    <div class="btns"><button class="btn wide" id="dl-open">${ICON.down} التحميلات</button></div>

    <h3>التلاوة</h3>
    <div class="set"><span>وضع القراءة<small>الأخطاء والتجويد والتنقّل. وهو زر «وضع القراءة» في الشريط السفلي</small></span><button class="linkbtn" id="mode-open" type="button">افتح</button></div>

    <h3>الفتح عليك</h3>
    <div class="set"><span>إذا سكتّ<small>يفتح عليك كلمة وحده بعد هذه المدة</small></span>${seg("autoHint", [["0", "لا"], ["3", "٣ ث"], ["5", "٥ ث"], ["8", "٨ ث"]], String(settings.autoHint))}</div>

    <h3>السماع</h3>
    <div class="set"><span>إذا قلّبت أثناء السماع<small>متى يرجعك المصحف إلى الآية التي يقرؤها القارئ</small></span>
      <select class="sel" id="lback" aria-label="الرجوع لموضع القراءة أثناء السماع">${([["now", "فوراً"], ["wait", "بعد ٥ ثوانٍ"], ["never", "لا يرجع"]] as const).map(([v, l]) => `<option value="${v}" ${v === settings.listenBack ? "selected" : ""}>${l}</option>`).join("")}</select></div>
    <h3>بياناتك</h3>
    <div class="set"><span>احفظ تسجيل تلاواتي<small>يُسجَّل صوتك في كل تلاوة لتسمعه أو ترسله لشيخك من «السجل». يبقى في جهازك فقط: آخر ${arNum(30)} تسجيلاً، ومن التلاوة الطويلة أول ${arNum(Recorder.MAX_MIN)} دقيقة</small></span>${sw("recordTakes", settings.recordTakes)}</div>
    <div class="set"><span>مدة حفظ السجل<small>التلاوات وتسجيلاتها وسجل الأوراد الأقدم من هذه المدة تُحذف وحدها. محفوظك وألوان أخطائك لا تتأثر</small></span>
      <select class="sel" id="keep" aria-label="مدة حفظ السجل">${KEEP_DAYS.map((d) => `<option value="${d}" ${d === settings.keepDays ? "selected" : ""}>${keepName(d)}</option>`).join("")}</select></div>
    ${shell()?.autoBackup ? `<div class="set"><span>نسخة احتياطية كل أسبوع<small id="ab-note">${autoBackupNote()}</small></span>${sw("autoBackup", settings.autoBackup)}</div>` : ""}
    <div class="btns" style="margin-top:4px">
      <button class="btn" id="bk-save">${ICON.down} حفظ نسخة الآن</button>
      <button class="btn" id="bk-load">${ICON.up} استرجاع نسخة</button>
    </div>
    <p class="note">النسخة ملف فيه إعداداتك وأورادك ومحفوظك وسجلك، تنقله لجوال آخر وتسترجعه منه.</p>


    <details class="more"><summary>إعدادات متقدمة</summary>
    <div class="set"><span>تقليب الصفحات مع التلاوة</span>${sw("follow", settings.follow)}</div>
    <div class="set"><span>نتيجة التلاوة بعد الانتهاء<small>الأخطاء والمدة بعد كل تلاوة</small></span>${sw("showSummary", settings.showSummary)}</div>
    <div class="set"><span>اهتزاز عند الخطأ</span>${sw("vibrate", settings.vibrate)}</div>
    <div class="set"><span>متى يُحسب الخطأ<small>«بمهلة» تسمح لك بتصحيح نفسك قبل أن يُحسب</small></span>${seg("confirm", [["next-word", "فوراً"], ["delay", "بمهلة"]], settings.confirm)}</div>
    <div class="set"><span>نموذج الاستماع<small id="tier-note">${tierNote()}</small></span>${seg("tier", [["auto", "تلقائي"], ["full", "كامل"], ["lite", "خفيف"]], settings.tier)}</div>
    ${fullShell()?.fullState() === "ready" ? `<div class="btns"><button class="btn wide" id="full-rm">حذف النموذج الكامل من الجوال (٦٨ ميجا)</button></div>` : ""}
    <div class="btns"><button class="btn wide" id="wipe">مسح السجل والعلامات</button></div>
    <div class="btns"><button class="btn wide" id="errlog">نسخ تقرير الأعطال (${arNum(errCount())})</button></div>
    <p class="note">للدعم الفني: فتح التطبيق ${secs(bootMs)}${engineMs ? ` · تحميل نموذج الاستماع ${secs(engineMs)}` : ""}</p>
    </details>

    ${shell()?.setReminders ? `<details class="more"><summary>ودجت الشاشة الرئيسية</summary>
    <p class="note">شكل الودجت وألوانه. كل اختيار يظهر عليه فوراً.</p>
    <div class="set col"><span>المظهر</span><div class="seg wide" data-wl="theme">${[["app", "يتبع التطبيق"], ["dark", "ليلي"], ["light", "نهاري"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set col"><span>اللون</span><div class="seg wide wl-acc" data-wl="accent">${[["g", "ذهبي", "#D6B36A"], ["e", "أخضر", "#5FB58A"], ["b", "أزرق", "#6C9FE6"], ["r", "وردي", "#D9788C"], ["s", "فضي", "#AEB8BB"]].map(([v, l, c]) => `<button data-v="${v}"><i style="background:${c}"></i>${l}</button>`).join("")}</div></div>
    <div class="set col"><span>الخلفية</span><div class="seg wide" data-wl="alpha">${[["100", "معتمة"], ["70", "نصف شفافة"], ["40", "شفافة"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set"><span>الزوايا</span><div class="seg" data-wl="round">${[["1", "دائرية"], ["0", "خفيفة"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set col"><span>الأزرار<small>تلقائي: كلمات إذا اتسع الودجت، ورموز إذا ضاق</small></span><div class="seg wide" data-wl="btn">${[["auto", "تلقائي"], ["icons", "رموز دائماً"], ["words", "كلمات دائماً"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div>
    <div class="set"><span>زر «أتممت» في الودجت<small>يحسب القسم منتهياً بلا قراءة، بعد تأكيد</small></span><div class="seg" data-wl="done">${[["1", "يظهر"], ["0", "مخفي"]].map(([v, l]) => `<button data-v="${v}">${l}</button>`).join("")}</div></div></details>` : ""}

    <div class="btns" style="margin-top:14px"><button class="btn wide" id="tour">التعليمات الكاملة</button></div>
    <p class="note" style="margin-top:18px">يتعرّف «تلاوة» على قراءتك على جهازك دون إنترنت، ولا يخرج صوتك من الجوال. يكشف أخطاء الحفظ والحركات والشدّة والمخارج برواية حفص، وأحكام التجويد إن فعّلت «التجويد» من «وضع القراءة». محرك الاستماع من مشروع Tilawa مفتوح المصدر، والنص القرآني من Tanzil، والتلاوات من EveryAyah، وصفحات مصحف المدينة بخطوط مجمع الملك فهد (QPC) عبر Quran Foundation، والتفاسير من مشروع tafsir_api.</p>
    <p class="note ver">${__APP_VERSION__ ? `الإصدار ${__APP_VERSION__.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩".charAt(+d))}` : ""}</p>
  `, { tall: true });
  body.querySelectorAll<HTMLElement>("[data-seg]").forEach((g) => g.querySelectorAll<HTMLElement>("button").forEach((b) => (b.onclick = () => {
    g.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    const k = g.dataset.seg!, v = b.dataset.v!;
    if (k === "tier" && v === "full" && fullShell() && fullShell()!.fullState() !== "ready") {
      const sh = fullShell()!;
      if (!sh.fullState().startsWith("dl:")) ask("النموذج الكامل", "أدق قليلاً من الخفيف وأثقل على الجوال. يحتاج تحميله مرة واحدة: <strong>قرابة ٦٨ ميجا</strong>. وحتى يكتمل يُستعمل الخفيف.", "حمّله الآن", { no: "لاحقاً" })
        .then((yes) => { if (yes) { sh.fullDownload(); watchFull(); } const el = document.getElementById("tier-note"); if (el) el.textContent = tierNote(); });
    }
    if (k === "repeat" || k === "autoHint") (settings as unknown as Record<string, number>)[k] = +v; else (settings as unknown as Record<string, string>)[k] = v;
    saveSettings();
    if (k === "digits") return location.reload(); // (every screen is drawn again in the chosen numerals)
    if (k === "theme" || k === "accent") applyTheme();
    if (k === "tjScheme") setTjScheme(settings.tjScheme);
    if (k === "repeat") repLabel();
    if (k === "tier") { $("tier-note").textContent = tierNote(); if (!live && !starting) loadEngine().catch(() => {}); }
  })));
  body.querySelectorAll<HTMLElement>("[data-sw]").forEach((b) => (b.onclick = async () => {
    const k = b.dataset.sw as "follow" | "vibrate" | "showSummary" | "autoBackup" | "recordTakes";
    if (k === "recordTakes" && !settings.recordTakes) {
      // turned on: the microphone's permission is asked now, not in the middle of a take
      try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }); st.getTracks().forEach((t) => t.stop()); }
      catch { toast("لم يُسمح باستعمال المايك، فلا يمكن التسجيل"); return; }
    }
    if (k === "recordTakes" && settings.recordTakes && !(await ask("إيقاف تسجيل التلاوات", "لا تُسجَّل التلاوات القادمة. والتسجيلات المحفوظة: تبقى، أو تحذفها الآن.", "أوقف واحذف المحفوظة", { no: "أوقف فقط" }))) {
      settings.recordTakes = false; saveSettings(); b.classList.remove("on"); b.setAttribute("aria-checked", "false"); return;
    } else if (k === "recordTakes" && settings.recordTakes) { clearRecs(); }
    settings[k] = !settings[k]; saveSettings();
    if (k === "autoBackup") { autoBackup(true); $("ab-note").textContent = autoBackupNote(); }
    b.classList.toggle("on", settings[k]); b.setAttribute("aria-checked", String(settings[k]));
  }));
  body.querySelectorAll<HTMLElement>("[data-fs]").forEach((b) => (b.onclick = () => {
    settings.fontScale = Math.round(Math.max(0.8, Math.min(2.5, settings.fontScale + 0.1 * +b.dataset.fs!)) * 10) / 10;
    saveSettings();
    $("fs").textContent = `${arNum(Math.round(settings.fontScale * 100))}٪`;
    mushaf.rerenderAll();
  }));
  document.getElementById("tjk-open")?.addEventListener("click", () => tajweedKey(settingsSheet));
  $("dl-open").onclick = () => downloadsView(settingsSheet);
  $("look-open").onclick = () => lookSheet(settingsSheet);
  $("mode-open").onclick = () => modeSheet();
  $<HTMLSelectElement>("lback").onchange = (e) => { const v = (e.target as HTMLSelectElement).value; settings.listenBack = v === "now" || v === "never" ? v : "wait"; saveSettings(); };
  $<HTMLSelectElement>("keep").onchange = async (e) => {
    const el = e.target as HTMLSelectElement, d = Number(el.value) as (typeof KEEP_DAYS)[number];
    if (d) {
      // (deleting cannot be taken back: said first, with how much goes now)
      const n = staleTakes(d);
      const yes = await ask("مدة حفظ السجل", `ما هو أقدم من <strong>${keepName(d)}</strong> من التلاوات وتسجيلاتها وسجل الأوراد يُحذف، الآن ثم يوماً بيوم. ${n ? `يُحذف الآن <strong>${plural(n, "تلاوة واحدة", "تلاوتان", "تلاوات", "تلاوة")}</strong>.` : "لا شيء أقدم منها الآن."} المحذوف لا يُسترجع.`, "احذف الأقدم", { danger: true });
      if (!yes) { el.value = String(settings.keepDays); return; }
      localStorage.setItem(KEEP_OK, "1"); // (a time chosen here: deleting by itself is agreed to)
    }
    settings.keepDays = d; saveSettings();
    const n = pruneLogs();
    if (n) toast(`حُذفت ${plural(n, "تلاوة واحدة", "تلاوتان", "تلاوات", "تلاوة")} قديمة`, "", 2600);
  };
  $<HTMLSelectElement>("ms").onchange = async (e) => {
    const k = (e.target as HTMLSelectElement).value as MushafKind;
    await useMushaf(k);
    if (k === "tajweed" && settings.mushaf === "tajweed" && !localStorage.getItem("tasmee.tjKey")) { localStorage.setItem("tasmee.tjKey", "1"); return tajweedKey(settingsSheet); }
    settingsSheet();
  };
  document.getElementById("full-rm")?.addEventListener("click", async () => {
    if (live || starting) return void toast("أوقف التلاوة أولاً");
    if (!(await ask("حذف النموذج الكامل", "يُحذف من الجوال ويُستعمل النموذج الخفيف. وتقدر تحمّله من جديد متى شئت.", "احذفه", { danger: true }))) return;
    fullShell()?.fullRemove();
    if (settings.tier === "full") { settings.tier = "auto"; saveSettings(); }
    loadEngine().catch(() => {});
    settingsSheet();
  });
  // the widget's look: each choice is saved and the widget drawn again at once
  const wlDraw = () => body.querySelectorAll<HTMLElement>("[data-wl]").forEach((g) => { const k = g.dataset.wl as keyof typeof settings.widget, cur = settings.widget[k]; g.querySelectorAll<HTMLElement>("button").forEach((x) => x.classList.toggle("on", x.dataset.v === (typeof cur === "boolean" ? (cur ? "1" : "0") : String(cur)))); });
  body.querySelectorAll<HTMLElement>("[data-wl] button").forEach((b) => (b.onclick = () => {
    const k = b.parentElement!.dataset.wl!, v = b.dataset.v!;
    (settings.widget as unknown as Record<string, unknown>)[k] = k === "round" || k === "done" ? v === "1" : k === "alpha" ? Number(v) : v;
    saveSettings(); syncReminder(); wlDraw();
  }));
  wlDraw();
  $("bk-save").onclick = () => saveBackup();
  $("tour").onclick = () => tourSheet(settingsSheet);
  $("errlog").onclick = async () => {
    const text = `تلاوة ${__APP_VERSION__} · ${navigator.userAgent}\nفتح ${Math.round(bootMs)}ms · نموذج ${Math.round(engineMs)}ms\n` + (errList().join("\n") || "لا أعطال مسجلة");
    try { await navigator.clipboard.writeText(text); toast("نُسخ التقرير، ألصقه في رسالة"); } catch { const sh = shell() as { share?(t: string): void } | undefined; if (sh?.share) sh.share(text); else toast("تعذّر النسخ", "err"); }
  };
  $("bk-load").onclick = () => openBackup();
  $("wipe").onclick = async () => {
    if (!(await ask("مسح السجل والعلامات", "يُمسح السجل والأخطاء والعلامات المرجعية. <strong>أورادك ومحفوظك وإعداداتك تبقى</strong>. لا يمكن التراجع.", "امسح", { danger: true }))) return;
    clearAll(); S.pending = null; [...mushaf.marks.keys()].forEach((k) => mushaf.setMark(k, null)); closeSheet(); onPage(mushaf.page); syncHeat();
  };
}
/** a mushaf just downloaded whole: used now, if the reciter wants (else it only sits in the downloads) */
export async function offerMushaf(id: MushafKind) {
  if (settings.mushaf === id || live || starting) return;
  if (!(await ask(`اكتمل تحميل ${mushafInfo(id)?.name ?? "المصحف"}`, "تجعله المصحف الذي تقرأ منه الآن؟ وتقدر تغيّره متى شئت من الإعدادات: «شكل المصحف».", "استعمله الآن", { no: "ليس الآن" }))) return;
  await useMushaf(id);
  if (id === "tajweed" && settings.mushaf === "tajweed" && !localStorage.getItem("tasmee.tjKey")) { localStorage.setItem("tasmee.tjKey", "1"); return tajweedKey(() => downloadsView()); }
  if (document.getElementById("ms-list")) drawMushafList();
}
/** مفتاح ألوان التجويد: what each colour of the tajweed mushaf means */
export function tajweedKey(back?: () => void) {
  const dark = document.documentElement.dataset.theme !== "light", cs = tjColors(settings.tjScheme);
  openSheet("ألوان التجويد", `
    <ul class="tjk sm">${TAJWEED.map((t, k) => `<li><i style="background:${cs[k]?.[dark ? 1 : 0] ?? (dark ? t.dark : t.light)}"></i><span><b>${t.rule}</b><small>${t.note}</small></span></li>`).join("")}</ul>
    <p class="note">كلما اغمقّ الأحمر طال المد. والألوان لا تغني عن التلقي من شيخ متقن.</p>
    ${settings.mushaf === "tajweed" ? "" : `<div class="btns"><button class="btn primary wide" id="tjk-use">اقرأ من مصحف التجويد</button></div>`}`, { back });
  document.getElementById("tjk-use")?.addEventListener("click", async () => { await useMushaf("tajweed"); if (settings.mushaf === "tajweed") closeSheet(); });
}
// ---------- which mushaf ----------
export async function useMushaf(k: MushafKind) {
  if (live || starting) { toast("أوقف التلاوة أولاً ثم غيّر المصحف"); return; }
  const page = mushaf.page;
  const keepAyah = pageRange(page)[0]; // stay on the same place: pages break slightly differently
  try {
    const lay = await loadLayout().catch((e) => { if (k !== "app") throw e; return null; });
    setPageStarts(lay?.pageStart ?? null);
    settings.mushaf = k; saveSettings();
    mushaf.setKind(k, lay);
    mushaf.go(pageOf(keepAyah), false);
    onPage(mushaf.page);
  } catch { toast("تعذّر فتح المصحف", "err"); return; }
  if (k !== "app") {
    const have = await downloadedPages(k);
    if (have < 604) toast(navigator.onLine ? "تُحمَّل الصفحات أثناء تصفّحك. حمّل المصحف كاملاً من التحميلات لتقرأه بلا إنترنت" : "هذا المصحف يحتاج تحميلاً. حمّله من التحميلات", "", 4500);
  }
}
