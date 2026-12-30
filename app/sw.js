// تلاوة: يجعل التطبيق يعمل بلا إنترنت بعد أول فتح، ويسمح بتثبيته على الشاشة الرئيسية.
// الصفحة نفسها: من الشبكة أولاً (لتصل التحديثات)، وإلا من النسخة المحفوظة.
// باقي الملفات: من المحفوظ أولاً.
// قائمة كل ملفات التطبيق ومحرك التلاوة، يملؤها precache.mjs بعد البناء، حتى يعمل التطبيق بلا إنترنت من أول فتحة
const BUILD = "af00a3397f";
const PRECACHE = ["./assets/downloads-CqVnp2Vm.js","./assets/history-CaM05QHH.js","./assets/index-BJIPwrMy.js","./assets/index-BcD8-Cwr.css","./assets/memmap-DLg2astx.js","./assets/recworker-BPQPIggT.js","./assets/setup-BoXsmFuF.js","./assets/tour-CwcGyoN1.js","./assets/worker-C5Szn164.js","./fonts/readex-pro-arabic-400-normal.woff2","./fonts/readex-pro-arabic-600-normal.woff2","./fonts/uthmanic-hafs.woff2","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./icon.svg","./manifest.webmanifest","./v1/mushaf-v2.json","./v1/tafsir/muyassar.json","./v1/tajweed-v1.json","./v1/waqf/Abdul_Basit_Murattal_192kbps.json","./v1/waqf/Abu_Bakr_Ash-Shaatree_128kbps.json","./v1/waqf/Alafasy_128kbps.json","./v1/waqf/Husary_128kbps.json","./v1/waqf/Minshawy_Murattal_128kbps.json","./v1/waqf/Saood_ash-Shuraym_128kbps.json","./v1/waqf/stops.json","./v1/words-v3.json","https://tilawa.dev/v3/reference/ref-v3.json","https://tilawa.dev/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.mjs","https://tilawa.dev/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.wasm"];
// ملفات هذه النسخة (تتغير مع كل تحديث)
const SHELL = "tilawa-shell-" + BUILD;
// ملفات لا تتغير (الخطوط، بيانات المصحف، مشغّل محرك التلاوة): تبقى بين التحديثات فلا تُنزَّل من جديد ولا تضيع
const DATA = "tilawa-data-v1";
const engine = (u) => /\/v\d+\/(reference|runtime)\//.test(u);
const keeps = (u) => /\/(fonts|v1)\//.test(u) || engine(u);

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const shell = await caches.open(SHELL), data = await caches.open(DATA);
    await shell.addAll(["./", "./manifest.webmanifest"]);
    // the rest one by one, so one failed file doesn't stop the others
    await Promise.all(PRECACHE.map(async (u) => {
      const c = keeps(u) ? data : shell;
      if (await c.match(u)) return;
      try {
        // an older version kept these beside its own files: move them over instead of downloading them again
        const had = keeps(u) ? await caches.match(u) : undefined;
        if (had) return void (await data.put(u, had));
        const r = await fetch(u, { mode: "cors" });
        if (r.ok) await c.put(u, r);
      } catch {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    // caches.keys() lists the caches oldest first
    const old = (await caches.keys()).filter((k) => k.startsWith("tilawa-shell-") && k !== SHELL);
    // a page that is still open may belong to the version before this one: its files stay until the next update
    await Promise.all(old.slice(0, -1).map((k) => caches.delete(k)));
    const data = await caches.open(DATA);
    const prev = old.length ? await caches.open(old[old.length - 1]) : null;
    if (prev) for (const req of await prev.keys()) if (keeps(req.url) && (await data.match(req))) await prev.delete(req);
    // files of older versions that were fetched before their own list was saved
    const mine = new Set(PRECACHE.map((u) => new URL(u, self.registration.scope).href));
    for (const req of await data.keys()) {
      const u = new URL(req.url);
      if (u.origin === location.origin && u.pathname.includes("/assets/") && !mine.has(u.origin + u.pathname)) await data.delete(req);
    }
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  // the engine caches its own models; only the reference and the app's files are handled here
  const cacheable = (same && /\/(assets|fonts|v1)\/|\.(png|svg)$/.test(url.pathname)) || engine(url.href);

  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { if (r.ok) { const c = r.clone(); caches.open(SHELL).then((s) => s.put("./", c)); } return r; })
      .catch(async () => (await (await caches.open(SHELL)).match("./")) || (await caches.match("./")) || Response.error()));

    return;
  }
  if (!cacheable) return;
  e.respondWith((async () => {
    const opts = { ignoreSearch: same };
    // this version's own copy first: an older cache can hold a file of the same name
    const hit = (await (await caches.open(SHELL)).match(req, opts)) || (await caches.match(req, opts));
    if (hit) return hit;
    const r = await fetch(req);
    if (r.ok) { const c = r.clone(); caches.open(DATA).then((s) => s.put(req, c)); }
    return r;
  })());
});
