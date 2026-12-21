// التعليمات: the first-run cards, also opened from the settings.
import { $, closeSheet, ICON } from "./common";
import { askMadina } from "./app";
import { dg, itemAt } from "../data";

// ---------- التعليمات: shown the first time, and from the settings ----------
export function tourSheet(back?: () => void) {
  if (!localStorage.getItem("tasmee.tour")) setTimeout(function wait() { if ($("sheet").hidden && !document.getElementById("tour-ov")) askMadina(); else setTimeout(wait, 1500); }, 3000);
  localStorage.setItem("tasmee.tour", "1");
  if (back) closeSheet();
  const all: [string, string, string][] = [
    [ICON.book, "أهلاً بك في تلاوة", "مصحف يسمعك وأنت تقرأ من حفظك، ويتابعك كلمة كلمة، وينبّهك إذا أخطأت. يعمل بلا إنترنت، وصوتك لا يخرج من جوالك."],
    [ICON.mic, "اضغط المايك واقرأ", "من أي موضع، يعرف مكانك من أول كلمات. والكلمة الخاطئة أو الناقصة تتلوّن مكانها."],
    [ICON.target, "إذا قرأت من غير موضعك", "يقف التتبّع عند الكلمة المنتظَرة حتى تقرأها، ويُحسب خطأً واحداً، ولا يكشف ما تجاوزته. والكلمة والكلمتان والثلاث ينبّهك عليها فقط. وإن علقت والآيات مخفية فاضغط «افتح عليّ»: كلمة أو آية."],
    [ICON.sliders, "وضع القراءة", "زر في الشريط السفلي فيه ثلاثة مفاتيح: «الأخطاء» (أطفئه لقراءة بلا تنبيه)، و«التجويد» لكشف أخطاء أحكامه، و«التنقّل» ليتابعك أينما قرأت بدل أن يبقى عند موضعك."],
    [ICON.grid, "ضغطة على الصفحة", "تخفي الأشرطة فوق وتحت لتأخذ الصفحة الشاشة كلها. والجزء والربع ورقم الصفحة في زوايا الصفحة تحت: اضغط أحدها يظهر شريط تنتقل به بين الأجزاء أو الأرباع أو الصفحات."],
    [ICON.check, "اضغط مطوّلاً على كلمة", "تفتح آيتها: التفسير والاستماع والنسخ. وأثناء التلاوة يسجّل الضغط المطوّل خطأً بنفسك، وإذا حذفت شيئاً بالخطأ فاضغط «تراجع» في الشريط الذي يظهر."],
    [ICON.eye, "زر العين", "يخفي الآيات فتظهر كلماتها مع قراءتك. وحين تختفي يظهر أعلى الشاشة اختيار «بلا مصحف»: يختفي شكل الصفحة كله للتسميع. وإن توقفت يفتح عليك كلمة أو آية."],
    [ICON.repeat, "أورادك", "من «الأوراد» تضيف ما تريد: ورد الحفظ (جديد وجوار ومراجعة)، وورد التثبيت لتكرار المحفوظ، وورد الختمة تختمها في المدة التي تختارها. ولكل قسم زر يبدأه بالمايك، ويعدّ التطبيق ما قرأته."],
    [ICON.book, "الورد قراءة، والتسميع غيباً", "الورد تقرؤه من المصحف. وإن أردت أشدّ من ذلك ففي «القيود» تسميع الجديد واختبار الجوار والمراجعة: يختفي المصحف كله، وتُعطى أول الآية بلا اسم السورة، وعند نهاية السؤال يقال لك «حسبك». وما أنهيته من الأسئلة محفوظ لو توقفت."],
    [ICON.check, "أتممت بضغطة", "قرأت وردك بلا التطبيق؟ زر «أتممت» يحسب القسم منتهياً بعد تأكيد، ومعه «تراجع». و«+» و«−» لتعديل العدّ بيدك."],
    [ICON.layers, "المحفوظ والسجل والأخطاء", "في «المحفوظ» تضيف سورة أو جزءاً أو صفحات، والجديد لا يأتيك من محفوظك أبداً. وفي «السجل» كل جلسة بمدتها وأخطائها وتقرير أسبوعك، وتشاركها مع شيخك. وفي «أخطائي» ما يتكرر خطؤك فيه والمتشابهات."],
    [ICON.headph, "الاستماع والتحميلات", "اضغط مطوّلاً على كلمة ثم «استمع من هنا»: تختار القارئ والتكرار ثم يبدأ. و«التحميلات» في الإعدادات: التلاوات لتسمع بلا إنترنت، ومصحف المدينة ومصحف التجويد الملوّن ومفتاح ألوانه، والتفاسير. وعلاماتك في الفهرس مع السور والأجزاء، وفي «أخطائي» خيار يُظهر مواضع أخطائك السابقة على المصحف."],
    [ICON.target, "ودجت الشاشة الرئيسية", "اضغط مطوّلاً على شاشة جوالك ← الودجت ← تلاوة. يعرض أقسام ورد اليوم، وتبدأ أي قسم بضغطة منه، ويتكيّف مع أي حجم تختاره."],
    [ICON.sliders, "الإعدادات", "المصحف وحجم خطه، والتلاوة، والفتح عليك، والقارئ، وبياناتك ونسختها الاحتياطية، وشكل ودجت الشاشة الرئيسية. وهذه التعليمات متى أردتها."],
  ];
  // the first opening shows the five that matter; the rest waits in the settings («التعليمات الكاملة»)
  const cards = back ? all : [...[0, 1, 2, 6, 7].map((i) => itemAt(all, i)), [ICON.sliders, "والباقي في الإعدادات", "كل ما في التطبيق مشروح في «التعليمات الكاملة» آخر الإعدادات، متى أردته."] as [string, string, string]];
  document.getElementById("tour-ov")?.remove();
  const ov = document.createElement("div");
  ov.id = "tour-ov";
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  let i = 0;
  const done = () => { ov.remove(); back?.(); };
  const draw = (dir = 0) => {
    const [icon, t0, d0] = itemAt(cards, i), t = dg(t0), d = dg(d0), last = i === cards.length - 1;
    ov.innerHTML = `<div class="tour-card${dir ? (dir > 0 ? " in-next" : " in-prev") : ""}">
      <button class="tour-skip" id="tour-skip">${last ? "" : "تخطَّ"}</button>
      <div class="ti">${icon}</div><h2>${t}</h2><p>${d}</p>
      <div class="tour-dots">${cards.map((_, k) => `<i class="${k === i ? "on" : ""}"></i>`).join("")}</div>
      <div class="tour-nav"><button class="btn" id="tour-prev" ${i ? "" : "disabled"}>السابق</button><button class="btn primary" id="tour-next">${last ? "ابدأ" : "التالي"}</button></div></div>`;
    $("tour-skip").onclick = done;
    $("tour-prev").onclick = () => { if (i) { i--; draw(-1); } };
    $("tour-next").onclick = () => { if (last) done(); else { i++; draw(1); } };
    $("tour-next").focus();
  };
  // a swipe moves between the cards too (right to left script: swiping right goes on)
  let sx = 0;
  ov.addEventListener("pointerdown", (e) => (sx = e.clientX));
  ov.addEventListener("pointerup", (e) => { const dx = e.clientX - sx; if (Math.abs(dx) < 50) return; if (dx > 0 && i < cards.length - 1) { i++; draw(1); } else if (dx < 0 && i) { i--; draw(-1); } });
  document.body.appendChild(ov);
  draw();
}
