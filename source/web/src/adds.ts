// (7.51) What the app adds over the engine's own judgement of where the reading is and what is a mistake in it.
//
// The engine was changed for its 3.0.0 (Tilawa v6) in 7.50, and measured on our recordings it raised false stops and
// false mistakes where the old one raised none. The engine alone, as its own package gives it, raised none either:
// they came from what this app had put on top of the old engine over the months. The owner (12-25): «اضبطه كأنه جديد
// ثم اذكر لي إضافاتنا عليه وأنا أرى ماذا أفعل». So each addition has a switch here, all of them OFF as the app
// comes: the engine as it is. They are turned on one by one in الإعدادات ← إعدادات متقدمة ← «إضافات التطبيق على
// المحرك», and what he keeps becomes the app's own way again.
//
// (7.52) The sheet of switches is gone: he left the rest to me («القرارات عندك… اللي يخرب اسحب عليه»), and measured
// again `settle` and `confirmOmit` changed nothing for the better on the recordings, so they stay off with the ones
// that did harm. What is kept in `tasmee.adds` is still read (the tests set it; nothing in the app writes it).
// He chose (12-25, on 7.51 and its measurements): the stop at a reading from elsewhere, the page's last word
// and «متى يُحسب الخطأ» are ON as the app comes (`ON`); the stop at a word left out, the basmala, the ignoring and the
// classes of the word itself stay off; `settle` and `confirmOmit` wait for his word (off). A switch he turns himself
// is kept either way. And `seam` is on with the stop: measured, the engine's 3.0.0 never took a basmala between surahs
// for الفاتحة (six recordings, three wirds), but if it ever does, the stop would make a false «خطأ · أكمل من…» of it.
//
// What is NOT here, because it is the app's own features and not a judgement laid over the engine's: the wirds (a
// take stays in its wird, the page's repetitions and what they do to the engine's «jump» at a page begun again), the
// quiz (its place is its question; every word of it passed over is a mistake), التلقين, «الأخطاء» off, a mistake the
// reader removes or marks himself, and showing as read the word or two the engine passes without reporting.
export const ADDS = [
  ["stopJump", "الوقوف عند القراءة من غير الموضع", "يقف حتى تُقرأ الكلمة المنتظَرة ويحسبه خطأ. مطفأ: يتبعك أينما قرأت"],
  ["stopOmit", "الوقوف عند الكلمة المتروكة", "يقف عند اشتباه المحرك قبل تأكّده، ويخفي ما قُرئ بعدها"],
  ["settle", "التثبّت قبل تغيير الموضع", "كلمتان لموضع بعيد وثلاث للرجوع، وعبارة مشابهة تُحسب كلمة خاطئة"],
  ["seam", "البسملة بين السور", "لا ينتقل بها إلى الفاتحة، ويُهمل ما يُبلَّغ بين السورتين"],
  ["ignore", "إهمال أخطاء في غير موضع القراءة", "خطأ على كلمة لم تبلغها أو بعيدة عنها، و«ترك شدّة» بلا شدّة"],
  ["pageEnd", "آخر كلمة في الصفحة", "إن لم يبلّغها المحرك وسُمع صوت ثم سكوت تُحسب مقروءة"],
  ["lahn", "الحركات والمخارج دائماً", "تُكشف والتجويد مطفأ. المحرك لا يكشفها إلا إن طُلبت"],
  ["confirm", "حساب الخطأ عند الكلمة التالية", "يعيد خيار «متى يُحسب الخطأ». المحرك: بعد ثانيتين ونصف"],
  ["confirmOmit", "تأكيد المتروك بعد كلمتين", "في الورد والتلقين والاختبار. المحرك: بعد آيتين"],
] as const;
export type AddKey = (typeof ADDS)[number][0];
export type Adds = Record<AddKey, boolean>;
/** on as the app comes (the owner's choice, 7.52) */
const ON: readonly AddKey[] = ["stopJump", "pageEnd", "confirm", "seam"];
const KEY = "tasmee.adds";
/** (the tests of what each addition does run with them all on: tests/preload.mjs) */
const all = () => (globalThis as { __tilawaAdds?: unknown }).__tilawaAdds === "all";
function stored(): Partial<Adds> {
  try { const v: unknown = JSON.parse(localStorage.getItem(KEY) ?? "{}"); return v && typeof v === "object" && !Array.isArray(v) ? (v as Partial<Adds>) : {}; }
  catch { return {}; }
}
/** the additions as they stand now. Stopping at a word left out is a stop like the other: it needs it. */
export function addsNow(): Adds {
  const s = stored(), on = all();
  const a = Object.fromEntries(ADDS.map(([k]) => [k, on || (typeof s[k] === "boolean" ? s[k] : ON.includes(k))])) as Adds;
  if (!a.stopJump) a.stopOmit = false;
  return a;
}
export const addOn = (k: AddKey) => addsNow()[k];
