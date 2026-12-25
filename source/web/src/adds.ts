// (7.51) What the app adds over the engine's own judgement of where the reading is and what is a mistake in it.
//
// The engine was changed for its 3.0.0 (Tilawa v6) in 7.50, and measured on our recordings it raised false stops and
// false mistakes where the old one raised none. The engine alone, as its own package gives it, raised none either:
// they came from what this app had put on top of the old engine over the months. The owner (12-25): «اضبطه كأنه جديد
// ثم اذكر لي إضافاتنا عليه وأنا أرى ماذا أفعل». So each addition has a switch here, all of them OFF as the app
// comes: the engine as it is. They are turned on one by one in الإعدادات ← إعدادات متقدمة ← «إضافات التطبيق على
// المحرك», and what he keeps becomes the app's own way again.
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
  const a = Object.fromEntries(ADDS.map(([k]) => [k, on || s[k] === true])) as Adds;
  if (!a.stopJump) a.stopOmit = false;
  return a;
}
export const addOn = (k: AddKey) => addsNow()[k];
export function setAdd(k: AddKey, on: boolean) {
  const a = addsNow();
  a[k] = on;
  if (k === "stopOmit" && on) a.stopJump = true;
  if (k === "stopJump" && !on) a.stopOmit = false;
  try { localStorage.setItem(KEY, JSON.stringify(a)); } catch { /* not kept */ }
}
