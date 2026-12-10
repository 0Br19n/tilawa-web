// تلاوة: يجعل التطبيق يعمل بلا إنترنت بعد أول فتح، ويسمح بتثبيته على الشاشة الرئيسية.
// الصفحة نفسها: من الشبكة أولاً (لتصل التحديثات)، وإلا من النسخة المحفوظة.
// باقي الملفات: من المحفوظ أولاً.
// قائمة كل ملفات التطبيق ومحرك التلاوة، يملؤها precache.mjs بعد البناء، حتى يعمل التطبيق بلا إنترنت من أول فتحة
const BUILD = "d082b40430";
const PRECACHE = ["./assets/downloads-DtdZPgLT.js","./assets/history-CuZANOqU.js","./assets/index-B9_AAwGb.js","./assets/index-CKazPPYW.css","./assets/memmap-Bdn-pwbF.js","./assets/setup-CMnu3ahU.js","./assets/tour-BPQOMJ0p.js","./assets/worker-BXqnOfkG.js","./fonts/readex-pro-arabic-400-normal.woff2","./fonts/readex-pro-arabic-600-normal.woff2","./fonts/uthmanic-hafs.woff2","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./icon.svg","./manifest.webmanifest","./v1/mushaf-v2.json","./v1/tafsir/muyassar.json","https://tilawa.dev/v3/reference/ref-v3.json","https://tilawa.dev/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.mjs","https://tilawa.dev/v3/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.wasm"];
// ملفات هذه النسخة (تتغير مع كل تحديث)
const SHELL = "tilawa-shell-" + BUILD;
// ملفات لا تتغير (الخطوط، بيانات المصحف، مشغّل محرك التلاوة): تبقى بين التحديثات فلا تُنزَّل من جديد ولا تضيع
const DATA = "tilawa-data-v1";
const engine = (u) => /\/v2\/(reference|runtime)\//.test(u);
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
