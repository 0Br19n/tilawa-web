// «وضع القراءة»: how a recitation is followed, in three switches that are kept (the owner, 12-17: four ways of
// reading are too many to name; three switches say them). It took the place of «قراءة فقط» (a long press on the
// microphone), of «إذا نسيت آية أو انتقلت» in the settings, and of the bar's «التجويد» button, which opens it now.
//   الأخطاء (on):  mistakes are counted and pointed out. Off: the reading is only followed.
//   التجويد (off): the engine also judges the rules of tajweed.
//   التنقّل (off): off, the follow keeps to where the reciter is, half a page either way, and a reading from
//                  elsewhere stops it until the word waited for is read; on, it goes wherever the reading goes.
//   مدقّق الكلمات (off): the engine's word verifier (2.5), with the note of what it did in the measurement
//                  (the owner, 12-21: «خليه خيار في إعدادات القراءة، وحط الملحوظة هناك»).
// Kept in the settings under their older names: `plain` (الأخطاء off), `pron`, `jump: "follow"` (التنقّل on), `verifier`.
import { settings, saveSettings } from "../store";
import { $, openSheet, ask, toast } from "./common";
import { live, starting } from "./live";

const roamNote = () => settings.jump === "follow"
  ? "يتابعك أينما قرأت، ولا يحسب ما بين الموضعين"
  : settings.plain ? "مطفأ: يتابعك حول موضعك فقط، نصف صفحة قبله وبعده" : "مطفأ: يتابعك حول موضعك فقط (نصف صفحة قبله وبعده)، وإن قرأت من غيره وقف حتى تقرأ الكلمة المنتظَرة";
/** the bar's button lit and a word on the microphone, when the mode is not the usual one */
export function syncMode() {
  // (a word or two that fit on the microphone: with الأخطاء off, التجويد has nothing to show)
  const roam = settings.jump === "follow";
  const all = settings.plain ? [roam ? "قراءة حرّة" : "بلا أخطاء"] : [roam ? "تنقّل" : "", settings.pron ? "تجويد" : "", settings.verifier ? "مدقّق" : ""].filter(Boolean);
  const tags = all.length > 2 ? [all[0], all[1] + " +"] : all;
  document.body.classList.toggle("plain", settings.plain);
  const t = $("mode-tag");
  t.textContent = tags.join(" · "); t.hidden = !tags.length;
  $("pron").setAttribute("aria-pressed", String(tags.length > 0));
  if (!live && !starting) $("mic").setAttribute("aria-label", settings.plain ? "ابدأ القراءة (بلا أخطاء)" : "ابدأ التلاوة");
}
export function modeSheet() {
  const sw = (name: string, on: boolean) => `<button class="sw ${on ? "on" : ""}" data-md="${name}" role="switch" aria-checked="${on}"></button>`;
  const body = openSheet("وضع القراءة", `
    <div class="set"><span>الأخطاء<small>يحسب أخطاءك وينبّهك عليها. بإطفائه يتابع قراءتك فقط</small></span>${sw("mistakes", !settings.plain)}</div>
    <div class="set"><span>التجويد<small>يكشف أخطاء أحكام التجويد: المدّ والغنّة والقلقلة والتفخيم (تجريبي)</small></span>${sw("pron", settings.pron)}</div>
    <div class="set"><span>التنقّل<small id="md-roam">${roamNote()}</small></span>${sw("roam", settings.jump === "follow")}</div>
    <div class="set"><span>مدقّق الكلمات<small>فحص ثانٍ لكل كلمة، جاء مع المحرك الجديد (تجريبي). مطفأ في الأصل: في القياس على تلاوات صحيحة للمشايخ أخرج ٣ إلى ٧ أخطاء كاذبة في المقطع (غنّة، تفخيم، ترك شدّة)</small></span>${sw("verifier", settings.verifier)}</div>
    <p class="md-note" id="md-live"${live ? "" : " hidden"}>الأخطاء والتجويد والمدقّق تسري من التلاوة التالية، والتنقّل من الآن.</p>`);
  const set = (b: HTMLElement, on: boolean) => { b.classList.toggle("on", on); b.setAttribute("aria-checked", String(on)); };
  body.querySelectorAll<HTMLElement>("[data-md]").forEach((b) => (b.onclick = async () => {
    const k = b.dataset.md;
    if (k === "mistakes") settings.plain = !settings.plain;
    else if (k === "roam") settings.jump = settings.jump === "follow" ? "hold" : "follow";
    else if (k === "verifier") settings.verifier = !settings.verifier;
    else {
      // the first time: what it checks, and that it is still being tuned
      if (!settings.pron && !localStorage.getItem("tasmee.pronAsked")) {
        if (!(await ask("كشف أخطاء التجويد (تجريبي)", "يكشف أخطاء أحكام التجويد: المدّ الواجب والغنّة والقلقلة والتفخيم. أخطاء الحركات والمخارج تُكشف دائماً بدونه. قد يخطئ أحياناً لأنه ما زال يُضبط.", "شغّله", { no: "لاحقاً" }))) return;
        localStorage.setItem("tasmee.pronAsked", "1");
      }
      settings.pron = !settings.pron;
    }
    saveSettings(); syncMode();
    set(b, k === "mistakes" ? !settings.plain : k === "roam" ? settings.jump === "follow" : k === "verifier" ? settings.verifier : settings.pron);
    const note = document.getElementById("md-roam");
    if (note) note.textContent = roamNote();
  }));
}
/** «قراءة فقط» of the versions before went along wherever the reading went: whoever had it on keeps that (الأخطاء
 *  off, التنقّل on) and is shown, once, where it lives now. */
export function init() {
  let tell = false;
  try {
    if (!localStorage.getItem("tasmee.modeV")) {
      localStorage.setItem("tasmee.modeV", "1");
      if (settings.plain && settings.jump !== "follow") { settings.jump = "follow"; saveSettings(); }
      tell = settings.plain;
    }
  } catch {}
  syncMode();
  $("pron").onclick = modeSheet;
  if (tell) setTimeout(() => {
    toast(`«قراءة فقط» صارت في <b>وضع القراءة</b>: الأخطاء مطفأة والتنقّل مفعّل<br><button class="linkbtn" data-mode>افتح وضع القراءة</button>`, "act", 9000);
    document.querySelectorAll<HTMLElement>("#toast [data-mode]").forEach((x) => (x.onclick = () => { x.closest(".t")?.remove(); modeSheet(); }));
  }, 2500);
}
