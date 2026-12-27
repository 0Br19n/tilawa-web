// (7.55) Where «قصير» of التلقين parts an ayah.
//
// The owner: «القراءة القصيرة خليها قصير جداً… لكن أهم شيء ما يصير في معنى مشكل». Until 7.54 an ayah was parted evenly
// with a short list of words not to stop after; read over the whole mushaf that gave «وقالت اليهود يد الله» alone, and
// «إن الله فقير ونحن أغنياء» without who said it. Now every place is weighed: the mushaf's own stop marks first, then
// where the reciter pauses, then before a word that opens something new; never at a place in `never`; and in the
// ayahs of `QUOTED` (what the deniers said of Allah, His messengers and the Last Day) what they said is kept with
// who said it, to the mushaf's next mark. (7.62: shorter still, two or three words, for children and those who do not
// know Arabic, «حتى لو اخترب شوي معنى»: a stop may leave a sentence unfinished; one that would say something wrong of
// Allah, or leave a denial without its «إلّا», is still not made.)
// (Rules, not a scholar's word on each place: one the reader finds is put in QUOTED or in the lists below.)

const bare = (w: string) => w.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, "").replace(/\u0671/g, "ا").replace(/\u0622/g, "ا").replace(/\u0649/g, "ي");
export const plain = (w: string) => bare(w).replace(/[\u0623\u0625]/g, "ا");

/** words that hang on what follows them */
const HANG = new Set(("لا ما لم لن لما ان من في علي الي عن حتي ثم او ام بل قد لقد ولقد يا اذا اذ لو لولا كل غير الذي الذين التي الا ليس كان لكن ولا وما ولم ولن وان فلا فما فلم فلن فان ومن وفي وعلي والي يايها يا بين عند دون مع هل كي لعل ولكن والذين والذي والتي "
  + "هو هي هم وهو وهي وهم فهو فهم انا نحن ونحن انت وانت فانت انتم انما وانما فانما كانما انه انهم انهم وانه وانهم فانه فانهم فانما اني انا واني وانا فاني انك وانك فانك انكم وانكم ذلك هذا هذه تلك اولئك هؤلاء ولئن لئن فلما ولما واذا فاذا واذ فاذ فمن بمن ممن مما بما فيما عما كما لكم لهم لك له "
  + "اما فاما واما كانوا كنتم كنا كانت وكان فكان وكانوا يكون تكون ليكون بعض كلا كيف اين اني متي ايها وراء تحت فوق قبل بعد من بعد ابن ابنا يوم رب ربنا بني يبني اهل ياهل ال الي سوف فسوف اي ذو ذا ذي ذات اولوا اولي بريء احد نفس مثل ولو افلا اولم الم افلم اليس افليس عسي عساه عسيتم بغير لغير سبيل عبد عباد وانتم انتما لكل كلما وكلما افكلما ءال وءال يكن تكن يكونوا تكونوا اكثر رسول رسل ايات قوم اصحاب يقوم يموسي").split(" "));
/** «لكم»، «له»… hang only where they open a sentence; they are common ends too: allowed after a verb or a noun */
["لكم", "لهم", "لك", "له", "من بعد", "كلا", "بعد", "قبل", "احد", "نفس", "قوم", "رسل", "سبيل", "ايات", "عباد", "ذلك", "انا", "هم", "يموسي", "يقوم"].forEach((x) => HANG.delete(x));
/** Allah's name opening what is said of Him: the saying is not left at the name */
const NAME = /^(و|ف|ل|ول|ب|وب|ت)?(الله|لله)$/;
const NEG = new Set(["فليس", "افليس", "لا", "ما", "لم", "لن", "ليس", "ولا", "وما", "ولم", "ولن", "فلا", "فما", "فلم", "فلن", "وليس", "الا", "اولم", "افلا", "هل", "فهل", "وهل"]);
/** إن النافية, and not إنّ or أن */
const isNeg = (w: string) => { const p = plain(w), b = bare(w); if (b === "الا" || b === "إلا" || b === "والا" || b === "وإلا") return false; if (p === "الا") return b.startsWith("أ"); return NEG.has(p) || (/^[وف]?إن$/.test(b) && !w.includes("\u0651")); };
/** «إلّا» (its hamza is under the alif: «ألّا» is another word) */
const isIlla = (w: string) => /^[وف]?إلا$/.test(bare(w));
/** «قالوا»، «يقولون»…: those of whom a saying is told */
const SAID = /^(و|ف|ا|وا)?(ل)?(قالوا|قالت|قال|يقولون|يقولوا|تقولوا|تقولون|يقولن|يقول|تقول|قل|قلتم|قلت|سيقول|سيقولون|قيل|قولوا|قولهم|قول|قلنا|نقول)$/;
const TANWEEN = /[\u064B-\u064D\u0657\u0656\u065E\u08F0-\u08F2]/;
const AL = (w: string) => /^[وفبك]?[ٱا]ل/.test(w.replace(/[\u064B-\u065F\u0670]/g, "")) || /^لل/.test(bare(w));

/** the word `w` tells of a saying that comes after it («ما قالوا», «عمّا يقولون» do not) */
const told = (words: string[], w: number) => SAID.test(plain(words[w - 1] ?? "")) && !/^[وبفعك]?ما$|^مما$/.test(plain(words[w - 2] ?? ""));
/** never after the word `w` (from 1) */
export function never(words: string[], w: number): boolean {
  const n = words.length, cur = words[w - 1]!, next = words[w]!, p = plain(cur);
  if (told(words, w) || isIlla(next) || isNeg(cur)) return true;
  // before Allah's name («ابن | الله», «يدُ | الله»), and right after it where it opens a saying of Him
  if (NAME.test(plain(next)) && /^(ا?لله|الله)$/.test(plain(next))) return true;
  const before = w > 1 ? plain(words[w - 2]!) : "";
  if (NAME.test(p) && (w === 1 || /^(و|ف|ول)/.test(p) || /^(و|ف|ا)?ان$|^[وف]?لكن$/.test(before) || SAID.test(before))) return true;
  // «إن كان له | ولد», «من بعدِ | وصية»
  if (/^(ل|عل|ف|من|ب|عند)(ي|ها?|هم|كم|ك|نا|ه|يه|يها|يهم|يكم|يك|ينا)$/.test(p) && /^(و|ف|ا)?(كان|كانت|يكن|تكن|يكون|تكون|ليس|ان|ما|لا|ما)$/.test(before)) return true;
  if (/^(بعد|قبل|دون|عند|تحت|فوق|بين|ورا)$/.test(p) && /[\u0650\u064E]$/.test(cur)) return true;
  // a word denied, and nothing after it yet («لا يهدي»، «لا يستحيي»), but for a saying that ends there
  if (w > 1 && isNeg(words[w - 2]!)) return true;
  // («وما كان الله | ليعذّبهم», «وما الله يريد | ظلماً»: the denied word is further on)
  for (let i = w - 2; i >= Math.max(1, w - 4); i--) {
    if (!isNeg(words[i - 1]!)) continue;
    let k = i + 1, was = false;
    while (k < n && /^(كان|يكن|يك|لله|الله|ربك|لنبي|لبشر|لنا|لهم|لكم|له|لي|لك)$/.test(plain(words[k - 1]!))) { if (/^(الله|ربك)$/.test(plain(words[k - 1]!)) && k === i + 1) was = true; k++; }
    if (k > i + 1 && w <= k - (was ? 0 : 1)) return true;
    break;
  }
  // what was said is not parted from who said it: three words of it at the least
  for (let k = 1; k <= 3 && w - k >= 1; k++) if (told(words, w - k)) return true;
  // between a denial and its «إلّا»
  for (let j = w + 1; j <= Math.min(n, w + 6); j++) {
    if (!isIlla(words[j - 1]!)) continue;
    // («إن» is a denial only when its «إلّا» is near: elsewhere it is «if»)
    for (let i = w; i >= Math.max(1, j - 9); i--) if (isNeg(words[i - 1]!) && (j - i <= 5 || !/^[وف]?إن$/.test(bare(words[i - 1]!)))) return true;
  }
  return false;
}
/** after a word that hangs on what follows it: not wrong, but nothing is said yet */
export const hangs = (w: string) => { const p = plain(w); return HANG.has(p) || (/^[وف]/.test(p) && HANG.has(p.slice(1))); };
/** what a part of so many words costs: two or three are the aim (7.62, the owner: «نقصر التلقين القصير، أحسه طويل… للأطفال أو
 *  للأعاجم… حتى لو اخترب شوي معنى»; until then some four, and a tenth of them over five) */
const LEN = [0, 8, 0.4, 0, 1.6, 5, 11, 18];
/** what a stop costs that would turn the meaning: taken only where the part would be some seven words without it */
const TURNS = 16;
/** a saying of theirs longer than this may be parted */
const LONG_SAID = 6;
/** of those, what was said of Allah Himself, or in His name: whole with who said it, however long */
const GRAVE = new Set("2:80 2:116 3:181 5:17 5:18 5:64 5:72 5:73 6:91 6:100 6:136 7:28 9:30 10:68 16:38 18:4 19:88 21:26 21:29 23:38 37:152 42:24 43:15 43:19 43:20 43:81 72:4".split(" "));
/** no stop before this word in these ayahs (its letters as `plain` writes them): the stop would turn the meaning
 *  («لا تقربوا الصلاة» without «وأنتم سكارى», «إني كفرت» without «بما أشركتمون») */
const KEEP: Record<string, RegExp> = { "5:116": /^(قلت|اتخذوني|وامي|الهين|من)$/, "4:144": /^اولياء$/, "21:5": /^بل$/, "23:38": /^(افتري|علي|كذبا)$/, "41:22": /^مما$/, "6:19": /^(ان|مع|ءالهة)$/, "9:3": /^(من|المشركين)$/, "14:35": /^ان$/, "19:35": /^(ان|يتخذ|من|ولد)$/, "21:22": /^ءالهة$/, "39:4": /^(ان|يتخذ|ولدا)$/, "52:29": /^(ربك|بكاهن|ولا)$/, "54:25": /^بل$/, "60:1": /^(وعدوكم|اولياء|واياكم|ان|تءمنوا|تومنوا)$/, "2:26": /^(فما|بعوضة|ما|مثلا)$/, "2:102": /^(السحر|فلا)$/, "4:11": /^لكل$/, "4:43": /^(وانتم|لا)$/, "4:150": /^ونكفر$/, "6:36": /^(والموتي|يبعثهم)$/, "12:24": /^(لولا|بها)$/, "14:22": /^(بما|اشركتمون)$/ };
/** a stop after this word all the same (42:6: «أولياء ۝ الله حفيظ عليهم» read on would say something else) */
const MAKE: Record<string, number> = { "42:6": 5, "3:181": 11 };
/** ayahs with such a saying */
export const QUOTED = new Set(("2:80 2:111 2:113 2:116 2:118 2:135 2:170 2:258 2:275 3:24 3:73 3:154 3:181 3:183 4:46 4:78 4:157 4:171 5:17 5:18 5:24 5:41 5:64 5:72 5:73 5:104 5:110 5:116 "
  + "6:3 6:7 6:8 6:23 6:25 6:29 6:37 6:91 6:93 6:100 6:124 6:136 6:138 6:139 6:148 7:28 7:66 7:70 7:75 7:76 7:77 7:88 7:90 7:127 7:132 7:134 8:31 8:32 8:49 9:30 9:49 9:61 9:74 9:81 9:86 10:2 10:15 10:18 10:20 10:38 10:48 10:68 10:76 10:78 "
  + "11:7 11:8 11:12 11:13 11:27 11:32 11:35 11:53 11:54 11:62 11:87 11:91 12:17 12:51 13:5 13:7 13:27 13:31 13:43 14:9 14:10 14:13 14:38 15:6 16:24 16:35 16:38 16:51 16:86 16:101 16:103 16:116 "
  + "17:40 17:42 17:47 17:49 17:90 17:92 17:93 17:94 17:98 17:101 18:4 18:36 18:55 19:66 19:73 19:77 20:63 20:70 20:71 20:88 20:133 20:134 21:3 21:5 21:26 21:29 21:36 21:38 21:59 22:11 23:24 23:33 23:35 23:37 23:38 23:91 "
  + "25:4 25:5 25:7 25:8 25:21 25:32 25:41 25:42 25:60 26:49 27:13 27:47 27:49 27:67 28:9 28:36 28:38 28:48 28:57 28:78 29:12 29:24 29:29 29:50 30:58 31:21 32:3 32:10 33:12 33:13 34:3 34:7 34:8 34:29 34:31 34:33 34:43 36:14 36:15 36:18 36:47 36:52 36:78 "
  + "37:36 37:152 37:158 38:4 38:5 38:7 38:8 38:16 38:76 39:3 40:24 40:26 40:29 40:34 40:36 40:37 41:5 41:14 41:15 41:26 41:44 41:50 42:24 43:15 43:19 43:20 43:22 43:23 43:24 43:31 43:49 43:51 43:81 43:88 44:14 45:24 45:25 45:32 46:7 46:8 46:11 46:17 46:22 46:34 "
  + "48:11 48:12 48:15 49:14 49:17 50:2 51:52 52:30 52:33 52:38 53:27 54:9 54:24 54:25 56:47 57:14 58:8 59:11 59:16 61:5 61:6 62:6 63:1 63:5 63:7 63:8 64:6 64:7 67:9 68:51 69:42 71:23 72:4 72:7 73:20 74:31 83:13").split(" "));

/** a word joined on by its «و» or «ف», and not one that has the letter as its own («واحد», «فيها»…) */
const OWN = /^(وحد\S*|واحد\S*|وكيل\S*|ولي|وليا|وليهم|وليكم|وليه|ولينا|ولد|ولدا|ولده|ولدها|والد|والده|وعد|وعدا|وعده|وعدنا|وعدهم|وعدكم|وعدني|وجه|وجهه|وجهك|وجهة|وجوه|وجوههم|وجوهكم|وجدنا|وجد|وجدوا|وجدتم\S*|وجدها|وجدهم|وزير\S*|وزر|وزرا|ورا|وراء\S*|ورايه|وسط\S*|وسع\S*|وطرا|وصية|وصيكم|وحي\S*|وقود\S*|وقع|وقت\S*|واق|واد|واسع\S*|واسعة|وابل|وضع\S*|وهن\S*|وفد|وقر\S*|وردا|وفاقا|وبال|وثاق\S*|في|فيه|فيها|فيهم|فيهن|فيكم|فينا|فيك|فيهما|فوق\S*|فضل|فضلا|فضله|فضلنا|فضلهم|فريق\S*|فتنة|فتنتهم|فتنتكم|فتنا|فتنوا|فاحش\S*|فحش\S*|فساد\S*|فاسق\S*|فسق\S*|فسوق|فرعون|فوز\S*|فلك|فرض\S*|فضة|فرقان\S*|فريضة|فقير\S*|فقراء|فواكه|فكهة|فكهين|فاكهة|فرد\S*|فتح|فتحا|فتحنا|فتحوا|فعل|فعلوا|فعلتم|فعله|فعلنا|فعلت|فعلته|فجاجا|فاطر|فتيان|فتية|فخور\S*|فرات|فرش\S*|فراش\S*|فرح\S*|فسدت\S*|فازوا|فاز|فصلت|فصلنا\S*|فداء|فدية|فطر\S*|فوج\S*|فروجهم|فروجهن|فيل|فتيلا|فظا|فضيل|فنظرة)$/;
const joins = (q: string) => /^[وف]/.test(q) && !OWN.test(q);
/** after which words (from 1) the ayah `ref` is parted. `stops`: the mushaf's stop marks in it; `pauses`: where this
 *  reciter pauses. */
export function shortCuts(ref: string, words: string[], stops: number[], pauses: number[]): number[] {
  const n = words.length, mark = new Set(MAKE[ref] ? [...stops, MAKE[ref]!] : stops), rests = new Set(pauses);
  // what was said: from a few words before «قالوا» (or its like) to the mushaf's next mark
  const said = new Map<number, number>(); // word → how many words its saying has
  if (QUOTED.has(ref)) for (let w = 1; w <= n; w++) {
    if (!told(words, w) || said.has(w) || /^(و|ف)?(قل|قلنا|قولوا|نقول)$/.test(plain(words[w - 1]!))) continue; // («قل»: what is said there is the truth)
    let end = w; while (end < n && !mark.has(end)) end++;
    // (and who said it: some words before)
    let who = w - 1; while (who > 0 && w - who < 4 && !mark.has(who)) who--;
    for (let k = who; k < end; k++) if (!mark.has(k)) said.set(k, end - w + 1);
  }
  /** the cost of a stop after word w */
  const at = (w: number): number => {
    if (mark.has(w)) return 0;
    const cur = words[w - 1]!, next = words[w]!, q = plain(next), p = plain(cur);
    if (isNeg(cur) || isIlla(cur) || KEEP[ref]?.test(q)) return Infinity; // («لا | …», «لا إله إلا | …»)
    if (w > 1 && isIlla(words[w - 2]!) && p === "هو") return 0.8; // («لا إله إلا هو»)
    const hang = hangs(cur) ? 9 : 0;
    if (p === "اله" && isIlla(next)) return Infinity; // («لا إله | إلا …»)
    const sl = told(words, w + 1) ? 0 : said.get(w); // («لقد كفر الذين | قالوا إن الله ثالث ثلاثة»)
    if (sl && (GRAVE.has(ref) || sl <= LONG_SAID)) return Infinity;
    if (never(words, w)) return TURNS + hang;
    if (sl) return TURNS / 2 + hang; // (a long saying: a sentence of it, after some words of it at the least)
    let c = 1.6 + hang;
    if (/^(ثم|او|ام|بل|لعل|لعلكم|لعلهم|ان|انما|انه|انهم|اذ|اذا|حتي|الذين|الذي|التي|كي|لكي|كما|كذلك|سبحنه|قل|قال|قالوا|لقد|يا\S*)$/.test(q) || joins(q)) c -= 0.8;
    if (rests.has(w)) c -= 0.6;
    // «ملك | السموت»، «قال | الشيطن»، «القوم | الظلمين»: a noun and what completes it
    if (!rests.has(w) && AL(next) && !/^(الذين|الذي|التي)$/.test(q)) c += AL(cur) ? 1.5 : TANWEEN.test(cur) ? 0 : 3;
    // («بنعمة | ربّك», «خيرٌ | من»)
    if (!rests.has(w) && /^رب(ك|ه|هم|ها|ي|نا|كم|كما)?$/.test(q) && /بِّ/.test(next) && !AL(cur) && !TANWEEN.test(cur)) c += 6;
    if (/^(خير|احسن|اشد|اقرب|اكبر|اول|اظلم)$/.test(p) && !joins(q)) c += 6;
    // («إله | واحد»: a word and its describing)
    if (!rests.has(w) && TANWEEN.test(cur) && TANWEEN.test(next) && !joins(q)) c += 8;
    return c;
  };
  const len = (l: number) => LEN[l] ?? LEN[7]! + (l - 7) * 8;
  const best: number[] = [0], from: number[] = [0];
  for (let w = 1; w <= n; w++) {
    const c = w === n ? 0 : at(w);
    best[w] = Infinity; from[w] = 0;
    if (c === Infinity) continue;
    for (let s = 0; s < w; s++) { const v = best[s]! + len(w - s) + c; if (v < best[w]!) { best[w] = v; from[w] = s; } }
  }
  const out: number[] = [];
  for (let w = from[n]!; w > 0; w = from[w]!) out.unshift(w);
  return out;
}
