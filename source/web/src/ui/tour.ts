// The first opening: five short cards, each a small moving picture of the screen itself and one sentence (the owner,
// 12-22: «صمم لي بطاقات من الصفر… المستخدم يوم يشوفها يفهم الأشياء المهمة وكيف يستعملها، ويكون بسيط عليه»). All the
// rest is a plain list, «التعليمات» in the settings, read when wanted.
import { $, closeSheet, openSheet, ICON, esc } from "./common";
import { askMadina } from "./app";
import { ayahAt, dg, itemAt } from "../data";

/** the words the pictures recite: the Fatiha's second to fourth ayahs, as the mushaf writes them */
const words = (from: number, to: number) => { const out: string[] = []; for (let id = from; id <= to; id++) out.push(...(ayahAt(id)?.w ?? [])); return out; };
/** a line of words, each with its turn (`--i`) in the picture's movement */
const line = (ws: string[], cls: (i: number) => string = () => "") => `<div class="tv-line">${ws.map((w, i) => `<span class="tv-w ${cls(i)}" style="--i:${i}">${esc(w)}</span>`).join(" ")}</div>`;
const mic = `<div class="tv-mic"><i></i><i></i>${ICON.mic}</div>`;

/** the lamp between «كلمة» and «آية», as on the button itself (index.html, #hint) */
const BULB = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/></svg>`;

/** the five pictures */
const PICS: (() => string)[] = [
  // the mushaf follows the reading, word by word
  () => `<div class="tv tv-follow">${line(words(2, 4))}${mic}</div>`,
  // a mistake is coloured in its place
  () => `<div class="tv tv-wrong">${line(words(2, 3), (i) => (i === 3 ? "bad" : ""))}${mic}</div>`,
  // the ayahs hidden: the words appear as they are recited
  () => `<div class="tv tv-veil">${line(words(2, 4))}<div class="tv-foot"><span class="tv-open">${ICON.eye} إخفاء</span><span class="tv-open">كلمة ${BULB} آية</span></div></div>`,
  // the day's wirds, counted
  () => `<div class="tv tv-wird">${[["الجديد", "صفحة"], ["المراجعة", "جزء"], ["الختمة", "٥ صفحات"]].map(([n, q], i) => `<div class="tv-row" style="--i:${i}"><b>${n}</b><small>${q}</small><span class="tv-bar"><i></i></span><span class="tv-ok">${ICON.check}</span></div>`).join("")}</div>`,
  // a long press while reciting: a word becomes a mistake, and a mistake is taken off (the owner, 12-27)
  () => `<div class="tv tv-hold">${line(words(2, 2), (i) => (i === 2 ? "held" : ""))}<div class="tv-pop"><span class="on">حُسب خطأً</span><span class="off">حُذف الخطأ</span></div></div>`,
];
const CARDS: [string, string][] = [
  ["مصحف يسمعك", "اقرأ من حفظك، فيتابعك كلمة كلمة وينبّهك إذا أخطأت. بلا إنترنت، وصوتك لا يخرج من جوالك."],
  ["اضغط المايك واقرأ", "من أي موضع في المصحف. والكلمة الخاطئة أو المنسية تتلوّن في مكانها."],
  ["أخفِ الآيات وسمّع", "زر «إخفاء» يخفي الآيات، فتظهر كلماتها مع قراءتك. وإن علقت فاضغط «كلمة» أو «آية» ليفتح عليك."],
  ["وردك كل يوم", "من «الأوراد» تضيف حفظاً جديداً ومراجعة وختمة، والتطبيق يعدّ ما قرأته."],
  ["صحّح بضغطة مطوّلة", "أثناء التسميع اضغط مطوّلاً على كلمة لتُحسب خطأً، أو على خطأ لتحذفه. وبقية الشرح في آخر الإعدادات."],
];

/** everything else, for whoever wants it: a title and a few lines each, closed until tapped */
const GUIDE: [string, string][] = [
  ["التسميع", "اضغط المايك واقرأ من أي موضع، فيعرف مكانك من أول كلمات. الكلمة الخاطئة أو الناقصة تتلوّن مكانها. واضغط المايك مرة أخرى لتنهي التلاوة وترى أخطاءها."],
  ["إذا قرأت من غير موضعك", "يقف التتبّع عند الكلمة المنتظَرة حتى تقرأها، ويُحسب خطأً واحداً، ولا يكشف ما تجاوزته. والكلمة المتروكة كذلك، وإن واصلت بعدها مشى معك وبقيت خطأً."],
  ["وضع القراءة", "زر في الشريط السفلي فيه مفاتيح: «الأخطاء» (أطفئه لقراءة بلا تنبيه)، و«التجويد» لكشف أخطاء أحكامه، و«التنقّل» ليتابعك أينما قرأت بدل أن يبقى عند موضعك."],
  ["إخفاء الآيات وبلا مصحف", "زر «إخفاء» يخفي الآيات فتظهر كلماتها مع قراءتك. وحين تختفي يظهر اختيار «بلا مصحف»: يختفي شكل الصفحة كله للتسميع. وإن علقت فاضغط «كلمة» أو «آية» ليفتح عليك."],
  ["الصفحة", "ضغطة عليها تخفي الأشرطة فوق وتحت. والجزء والربع ورقم الصفحة في زواياها تحت: اضغط أحدها يظهر شريط تنتقل به."],
  ["الضغط المطوّل على كلمة", "يفتح آيتها: التفسير والاستماع والنسخ. وأثناء التسميع يحسب الكلمة خطأً، وعلى الخطأ يحذفه، و«تراجع» يعيده."],
  ["الأوراد", "من «الأوراد» تضيف ما تريد: ورد الحفظ (جديد وجوار ومراجعة)، وورد التثبيت لتكرار المحفوظ، وورد الختمة. ولكل قسم زر يبدأه بالمايك، ويعدّ التطبيق ما قرأته."],
  ["الورد قراءة، والتسميع غيباً", "الورد تقرؤه من المصحف. وإن أردت أشدّ ففي «القيود» تسميع الجديد واختبار الجوار والمراجعة: يختفي المصحف، وتُعطى أول الآية بلا اسم السورة."],
  ["أتممت بضغطة", "قرأت وردك بلا التطبيق؟ زر «أتممت» يحسب القسم منتهياً بعد تأكيد، ومعه «تراجع». و«+» و«−» لتعديل العدّ بيدك."],
  ["المحفوظ والسجل والأخطاء", "في «المحفوظ» تضيف سورة أو جزءاً أو صفحات. وفي «السجل» كل جلسة بمدتها وأخطائها، وتشاركها مع شيخك. وفي «أخطائي» ما يتكرر خطؤك فيه."],
  ["الاستماع والتحميلات", "اضغط مطوّلاً على كلمة ثم «استمع من هنا»: تختار القارئ والتكرار. و«التحميلات» في الإعدادات: التلاوات لتسمع بلا إنترنت، والمصاحف والتفاسير."],
  ["ودجت الشاشة الرئيسية", "اضغط مطوّلاً على شاشة جوالك ← الودجت ← تلاوة. يعرض أقسام ورد اليوم، وتبدأ أي قسم بضغطة منه."],
];

/** `back`: opened from the settings, so the list; without it the first opening's cards */
export function tourSheet(back?: () => void) {
  if (!back) return cards();
  const body = openSheet("التعليمات", `
    <div class="btns" style="margin:0 0 14px"><button class="btn wide" id="tour-again">${ICON.repeat} شاهد بطاقات البداية</button></div>
    ${GUIDE.map(([t, d]) => `<details class="guide"><summary>${t}</summary><p>${d}</p></details>`).join("")}`, { back, tall: true });
  // (one open at a time: the list stays short)
  body.querySelectorAll<HTMLDetailsElement>("details.guide").forEach((d) => d.addEventListener("toggle", () => { if (d.open) body.querySelectorAll<HTMLDetailsElement>("details.guide[open]").forEach((o) => { if (o !== d) o.open = false; }); }));
  $("tour-again").onclick = () => { closeSheet(); cards(() => tourSheet(back)); };
}

function cards(after?: () => void) {
  if (!localStorage.getItem("tasmee.tour")) setTimeout(function wait() { if ($("sheet").hidden && !document.getElementById("tour-ov")) askMadina(); else setTimeout(wait, 1500); }, 3000);
  localStorage.setItem("tasmee.tour", "1");
  document.getElementById("tour-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "tour-ov";
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  let i = 0;
  const done = () => { ov.remove(); after?.(); };
  const draw = (dir = 0) => {
    const [t0, d0] = itemAt(CARDS, i), last = i === CARDS.length - 1;
    ov.innerHTML = `<div class="tour-card${dir ? (dir > 0 ? " in-next" : " in-prev") : ""}">
      <button class="tour-skip" id="tour-skip">${last ? "" : "تخطَّ"}</button>
      ${itemAt(PICS, i)()}
      <h2>${dg(t0)}</h2><p>${dg(d0)}</p>
      <div class="tour-dots">${CARDS.map((_, k) => `<i class="${k === i ? "on" : ""}" data-k="${k}"></i>`).join("")}</div>
      <div class="tour-nav"><button class="btn primary" id="tour-next">${last ? "ابدأ" : "التالي"}</button></div></div>`;
    $("tour-skip").onclick = done;
    $("tour-next").onclick = () => { if (last) done(); else { i++; draw(1); } };
    ov.querySelectorAll<HTMLElement>(".tour-dots i").forEach((d) => (d.onclick = () => { const k = Number(d.dataset.k); if (k !== i) { const dir2 = k > i ? 1 : -1; i = k; draw(dir2); } }));
    $("tour-next").focus();
  };
  // a swipe turns the card, either way
  let sx = 0;
  ov.addEventListener("pointerdown", (e) => (sx = e.clientX));
  ov.addEventListener("pointerup", (e) => { const dx = e.clientX - sx; if (Math.abs(dx) < 50) return; if (dx > 0 && i < CARDS.length - 1) { i++; draw(1); } else if (dx < 0 && i) { i--; draw(-1); } });
  document.body.appendChild(ov);
  draw();
}
