/**
 * Where اختبرني asks from. Not evenly: a page with mistakes marked on it, and a page not recited for long, come up
 * more often, and on such a page the ayah that held the mistake more often than the others. An ayah asked a moment
 * ago is not asked again while there are others.
 */
export interface QuizPick { id: number; page: number; /** why this one: a weak ayah, a page with a weak ayah, a page left for long, or nothing in particular */ why: "ayah" | "page" | "old" | ""; days: number }

/** how much more often a page is asked than a page with no mistake that was recited today (which weighs 1) */
export function quizWeight(weakAyahs: number, daysSince: number): number {
  return 1 + Math.min(4, weakAyahs * 2) + Math.min(3, Math.max(0, daysSince) / 7);
}

export function pickQuiz(o: {
  pages: number[];
  /** page → the ayahs on it that hold a weak word */
  weak: Map<number, number[]>;
  /** page → when it was last recited or ticked as reviewed (ms); absent: never */
  last: Map<number, number>;
  /** the first and last ayah of a page */
  range: (page: number) => [number, number];
  /** the ayahs asked lately, oldest first */
  asked: number[];
  now: number;
  rnd?: () => number;
}): QuizPick {
  const rnd = o.rnd ?? Math.random;
  // a page never recited counts as left for a month
  const days = (pg: number) => (o.last.has(pg) ? Math.max(0, (o.now - o.last.get(pg)!) / 86400000) : 30);
  const weights = o.pages.map((pg) => quizWeight(o.weak.get(pg)?.length ?? 0, days(pg)));
  let r = rnd() * weights.reduce((x, y) => x + y, 0), pi = 0;
  while (pi < o.pages.length - 1 && (r -= weights[pi]!) > 0) pi++; // (weights: one per page)
  const page = o.pages[pi];
  if (page === undefined) throw new RangeError("pickQuiz: no pages to ask from");
  const [from, to] = o.range(page);
  let all: number[] = [];
  for (let i = from; i <= to; i++) all.push(i);
  const fresh = all.filter((i) => !o.asked.includes(i));
  if (fresh.length) all = fresh;
  const hard = all.filter((i) => o.weak.get(page)?.includes(i));
  const anyOf = (a: number[]) => a[Math.floor(rnd() * a.length)];
  const id = hard.length && rnd() < 0.7 ? anyOf(hard) : anyOf(all);
  if (id === undefined) throw new RangeError(`pickQuiz: page ${page} has no ayahs`);
  const d = Math.floor(days(page));
  const why = o.weak.get(page)?.includes(id) ? "ayah" : o.weak.has(page) ? "page" : d >= 14 && o.last.has(page) ? "old" : "";
  return { id, page, why, days: d };
}
