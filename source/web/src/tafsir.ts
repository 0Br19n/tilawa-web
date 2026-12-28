import { ASSET_BASE, surahs } from "./data";
import { isFull, FULL_MSG } from "./full";

export const TAFSIRS: { id: string; name: string; slug?: string }[] = [
  { id: "muyassar", name: "الميسر" }, // bundled
  { id: "saadi", name: "السعدي", slug: "ar-tafseer-al-saddi" },
  { id: "ibnkathir", name: "ابن كثير", slug: "ar-tafsir-ibn-kathir" },
  { id: "tabari", name: "الطبري", slug: "ar-tafsir-al-tabari" },
];
const CACHE = "tafsir-v1";
// (7.44, the review) `url` is the name a surah's tafsir is kept under on the phone, as it always was (so what is
// downloaded stays). It is asked for from `src`: the same files at one fixed state of that project (12-24), where
// `@main` gave whatever it holds on the day, changed or broken.
const url = (slug: string, s: number) => `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@main/tafsir/${slug}/${s}.json`;
const src = (slug: string, s: number) => `https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@311a038bf532fa84566ca1bb2cdbeb210da3d5ed/tafsir/${slug}/${s}.json`;

let muyassar: string[] | null = null;
const mem = new Map<string, { ayah: number; text: string }[]>();

async function surahFile(slug: string, s: number) {
  const k = `${slug}/${s}`;
  const hit = mem.get(k);
  if (hit) return hit;
  const cache = await caches.open(CACHE);
  let r = await cache.match(url(slug, s));
  if (!r) {
    const res = await fetch(src(slug, s), { mode: "cors" });
    if (!res.ok) throw new Error(String(res.status));
    await cache.put(url(slug, s), res.clone());
    r = res;
  }
  let rows: { ayah: number; text: string }[];
  try { rows = ((await r.json()) as typeof rows).sort((a, b) => a.ayah - b.ayah); } catch (e) { await cache.delete(url(slug, s)); throw e; }
  mem.clear(); // keep one surah in memory: these files are large
  mem.set(k, rows);
  return rows;
}

/** Tafsir text for one ayah. Some works explain several ayahs together; then the group's entry is returned with its first ayah. */
export async function tafsirOf(id: string, ayahId: number, s: number, a: number): Promise<{ text: string; from?: number }> {
  if (id === "muyassar") {
    if (!muyassar) muyassar = await (await fetch(ASSET_BASE + "tafsir/muyassar.json")).json();
    return { text: muyassar![ayahId - 1] ?? "" };
  }
  const t = TAFSIRS.find((x) => x.id === id)!;
  const rows = await surahFile(t.slug!, s);
  let best: { ayah: number; text: string } | undefined;
  for (const r of rows) if (r.ayah <= a) best = r; else break;
  if (!best) return { text: "" };
  return { text: best.text, from: best.ayah !== a ? best.ayah : undefined };
}

// ---------- full download for offline use ----------
export const tafsirDownloaded = (id: string): number[] => { try { const v = JSON.parse(localStorage.getItem("tasmee.tf." + id) ?? "[]"); return Array.isArray(v) ? v : []; } catch { return []; } };
export async function downloadTafsir(id: string, onProgress: (done: number) => void, signal: { cancelled: boolean }) {
  const t = TAFSIRS.find((x) => x.id === id)!;
  if (!t.slug) return;
  navigator.storage?.persist?.().catch(() => {});
  const have = new Set(tafsirDownloaded(id));
  const cache = await caches.open(CACHE);
  for (let s = 1; s <= surahs.length && !signal.cancelled; s++) {
    if (!have.has(s)) {
      if (!(await cache.match(url(t.slug, s)))) {
        let ok = false;
        for (let tries = 0; tries < 3 && !ok; tries++) {
          try {
            const res = await fetch(src(t.slug, s), { mode: "cors" });
            // (a page of a hotel's network answers 200 too: only what reads as the tafsir is kept)
            if (res.ok && Array.isArray(await res.clone().json())) { await cache.put(url(t.slug, s), res); ok = true; }
          } catch (e) { if (isFull(e)) throw new Error(FULL_MSG); await new Promise((z) => setTimeout(z, 1000 * (tries + 1))); }
        }
        if (!ok) throw new Error("انقطع الاتصال أثناء تحميل التفسير. أكمل التحميل عند توفر الإنترنت.");
      }
      have.add(s);
      try { localStorage.setItem("tasmee.tf." + id, JSON.stringify([...have])); } catch {}
    }
    onProgress(s);
  }
}
export async function removeTafsir(id: string) {
  const t = TAFSIRS.find((x) => x.id === id)!;
  if (!t.slug) return;
  const cache = await caches.open(CACHE);
  for (let s = 1; s <= surahs.length; s++) await cache.delete(url(t.slug, s));
  localStorage.removeItem("tasmee.tf." + id);
}
