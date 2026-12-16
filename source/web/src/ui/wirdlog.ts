// سجل الأوراد: the days of the memorization wird, newest first; a day opened shows each part and what was done in it.
import { wlog, wdays, dayOrd, type WDay, type WEv } from "../wlog";
import { arNum, dayKey } from "../data";
import { settings, state } from "../store";
import { openSheet, ICON } from "./common";
import { pagesN } from "../hifz";
import { historyView, logTabs, wireLogTabs, KIND_AR } from "./history";
import { rangeText, plural } from "./shared";

const dateOf = (k: string) => { const [y, m, d] = k.split("-").map(Number); return new Date(y ?? 2000, (m ?? 1) - 1, d ?? 1); };
const loc = () => (settings.digits === "en" ? "ar-u-nu-latn" : "ar-u-nu-arab");
const dayName = (k: string) => dateOf(k).toLocaleDateString(loc(), { weekday: "long", day: "numeric", month: "long" });
const timeOf = (t: number) => new Date(t).toLocaleTimeString(loc(), { hour: "numeric", minute: "2-digit" });
/** how a part stood at the end of its day: «تمّ ✓», «٢ من ٥», «لم يُقرأ» */
const partState = (x: WDay["near"]) => (!x.pages.length ? "" : x.done.length >= x.pages.length ? "تمّ ✓" : x.done.length ? `${arNum(x.done.length)} من ${arNum(x.pages.length)}` : "لم يُقرأ");
const newState = (d: WDay) => (!d.nw.length ? "" : d.nw.every((n) => n.reps >= n.of && (!n.test || n.tested)) ? "تمّ ✓" : d.nw.some((n) => n.reps) ? "لم يكتمل" : "لم يُقرأ");
/** the whole day done (every part read, and its recitals and quizzes passed) */
const dayDone = (d: WDay) => newState(d) !== "لم يُقرأ" && newState(d) !== "لم يكتمل"
  && [d.near, d.far].every((x) => x.done.length >= x.pages.length && (x.test ?? []).every((p) => x.tested?.includes(p)))
  && Object.values(d.quiz).every(Boolean);

export function wirdLog(back?: () => void) {
  const days = wdays(), evs = wlog();
  const keys = [...new Set([...Object.keys(days), ...evs.map((e) => e.d)])].sort((a, b) => dayOrd(b) - dayOrd(a));
  const line = (k: string) => {
    const d = days[k];
    const bits: string[] = [];
    if (d) {
      if (d.nw.length) bits.push(`الجديد ${newState(d)}`);
      if (d.near.pages.length) bits.push(`الجوار ${partState(d.near)}`);
      if (d.far.pages.length) bits.push(`المراجعة ${partState(d.far)}`);
      if (Object.keys(d.quiz).length) bits.push(`الاختبار ${Object.values(d.quiz).every(Boolean) ? "✓" : "لم يُجتز"}`);
    }
    const sheikh = evs.some((e) => e.d === k && e.by === "sheikh");
    const done = d ? dayDone(d) : false;
    return `<li><button class="row wl-day" data-day="${k}"><span class="wl-dot ${done ? "ok" : d && bits.length ? "part" : ""}"></span><span class="main"><b>${dayName(k)}</b><small>${bits.join(" · ") || "قراءات"}${sheikh ? " · عند شيخ" : ""}</small></span></button></li>`;
  };
  const body = openSheet("السجل", logTabs("wird") + (keys.length
    ? `<p class="note">كل يوم وما تمّ فيه من ورد الحفظ. اضغط اليوم لتفاصيله.</p><ul class="list wl">${keys.map(line).join("")}</ul>`
    : `<p class="empty">لا شيء في السجل بعد. ما تقرؤه وتسمّعه من ورد الحفظ يُكتب هنا يوماً بيوم.</p>`), { tall: true, ...(back ? { back } : {}) });
  wireLogTabs(body);
  document.querySelectorAll<HTMLElement>("#sheet-body [data-day]").forEach((b) => (b.onclick = () => wirdDay(b.dataset.day!, () => wirdLog(back))));
}

function wirdDay(k: string, back: () => void) {
  const d = wdays()[k], evs = wlog().filter((e) => e.d === k);
  const ok = (v: boolean | undefined) => (v ? `<span class="wl-ok">${ICON.check}</span>` : `<span class="wl-no">${ICON.x}</span>`);
  const pageList = (ps: number[]) => ps.map(arNum).join("، ");
  const sec: string[] = [];
  if (d?.nw.length) sec.push(`<h3>الجديد</h3><ul class="wl-parts">${d.nw.map((n) => `<li>${ok(n.reps >= n.of)}<span>صفحة ${arNum(n.p)}${d.half ? (d.half === 1 ? " · النصف الأول" : " · النصف الثاني") : ""}<small>قُرئت ${arNum(Math.min(n.reps, n.of))} من ${arNum(n.of)}</small></span></li>${n.test ? `<li>${ok(n.tested)}<span>تسميعها غيباً<small>${n.tested ? "اجتزته" : "لم يُجتز"}</small></span></li>` : ""}`).join("")}</ul>`);
  for (const [r, nm] of [["near", "الجوار"], ["far", "المراجعة"]] as const) {
    const x = d?.[r];
    if (!x?.pages.length) continue;
    const left = x.pages.filter((p) => !x.done.includes(p));
    const items = [`<li>${ok(!left.length)}<span>القراءة · ${pagesN(x.pages.length)}<small>${!left.length ? "قُرئت كلها" : x.done.length ? `قُرئ ${pageList(x.done)} · بقي ${pageList(left)}` : `لم يُقرأ شيء (${pageList(x.pages)})`}</small></span></li>`];
    if (x.test?.length) { const nt = x.test.filter((p) => !x.tested?.includes(p)); items.push(`<li>${ok(!nt.length)}<span>التسميع غيباً<small>${!nt.length ? "اجتزته" : `بقي ${pageList(nt)}`}</small></span></li>`); }
    if (d!.quiz[r] !== undefined) items.push(`<li>${ok(d!.quiz[r])}<span>الاختبار<small>${d!.quiz[r] ? "اجتزته" : "لم يُجتز"}</small></span></li>`);
    sec.push(`<h3>${nm}</h3><ul class="wl-parts">${items.join("")}</ul>`);
  }
  const ev = (e: WEv) => `<li><time>${timeOf(e.t)}</time><span>${e.x}${e.by === "sheikh" ? ' <em class="wl-tag">عند شيخ</em>' : e.by === "hand" ? ' <em class="wl-tag">يدوياً</em>' : ""}</span>${e.ok === true ? `<span class="wl-ok">${ICON.check}</span>` : e.ok === false ? `<span class="wl-no">${ICON.x}</span>` : ""}</li>`;
  // the day's takes, as in السجل: each opens there, with its mistakes, its recording and «قارن بصوت القارئ»
  const all = state.sessions.filter((x) => x.ms > 0).sort((a, b) => b.start - a.start);
  const takes = all.filter((x) => dayKey(x.start) === k);
  const take = (x: (typeof all)[number]) => `<li><button class="row wl-take" data-take="${x.id}"><span class="main"><b>${rangeText(x.ayahs)}</b><small>${timeOf(x.start)} · ${x.kind ? KIND_AR[x.kind] : "تلاوة"} · ${x.kind === "read" ? "بلا تصحيح" : x.mistakes.length ? plural(x.mistakes.length, "خطأ واحد", "خطآن", "أخطاء", "خطأً") : "بلا أخطاء"}</small></span></button></li>`;
  const body = openSheet(dayName(k), `${sec.join("") || `<p class="note">لم يُحفظ شكل ورد هذا اليوم.</p>`}
    ${takes.length ? `<h3>تلاوات اليوم</h3><ul class="list">${takes.map(take).join("")}</ul>` : ""}
    ${evs.length ? `<h3>ما جرى</h3><ul class="wl-evs">${evs.slice().reverse().map(ev).join("")}</ul>` : ""}`, { tall: true, back });
  const self = () => wirdDay(k, back);
  body.querySelectorAll<HTMLElement>("[data-take]").forEach((b) => (b.onclick = () => {
    const id = b.dataset.take!, i = all.findIndex((x) => x.id === id);
    const h = historyView(Math.max(40, i + 1), id, self);
    h.querySelector<HTMLElement>(".hs.open")?.scrollIntoView({ block: "start" });
  }));
}
