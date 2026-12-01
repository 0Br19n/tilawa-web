// تلاوة: يجعل التطبيق يعمل بلا إنترنت بعد أول فتح، ويسمح بتثبيته على الشاشة الرئيسية.
// الصفحة نفسها: من الشبكة أولاً (لتصل التحديثات)، وإلا من النسخة المحفوظة.
// الملفات ذات الأسماء الثابتة (assets بأسماء فيها بصمة، الخطوط، البيانات، مرجع Tilawa): من المحفوظ أولاً.
// قائمة كل ملفات التطبيق ومحرك التلاوة، يملؤها precache.mjs بعد البناء، حتى يعمل التطبيق بلا إنترنت من أول فتحة
const BUILD = "86192d6991";
const PRECACHE = ["./assets/index-DTNJp780.css","./assets/index-Dv0SX0FJ.js","./assets/worker-CmggecoY.js","./emblem.svg","./fonts/amiri-quran.woff2","./fonts/ibm-plex-sans-arabic-400.ttf","./fonts/ibm-plex-sans-arabic-600.ttf","./fonts/readex-pro-arabic-400-normal.woff2","./fonts/readex-pro-arabic-600-normal.woff2","./icon-192.png","./icon-512.png","./icon-maskable-512.png","./icon.svg","./manifest.webmanifest","./v1/mushaf-v2.json","./v1/tafsir/muyassar.json","https://tilawa.dev/v2/reference/ref-v3.json","https://tilawa.dev/v2/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.mjs","https://tilawa.dev/v2/runtime/ort/1.30.0/ort-wasm-simd-threaded.jsep.wasm"];
const SHELL = "tilawa-shell-" + BUILD;
const DATA = "tilawa-data-v1";
self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(SHELL);
    await c.addAll(["./", "./manifest.webmanifest"]);
    // the rest one by one, so one failed file doesn't stop the others
    await Promise.all(PRECACHE.map(async (u) => {
      if (await caches.match(u)) return;
      try { const r = await fetch(u, { mode: "cors" }); if (r.ok) await c.put(u, r); } catch {}
    }));
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("tilawa-shell-") && k !== SHELL).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  // the engine caches its own models; only the reference and the app's files are handled here
  const cacheable = (same && /\/(assets|fonts|v1)\/|\.(png|svg)$/.test(url.pathname)) || /tilawa\.dev\/v2\/(reference|runtime)\//.test(url.href);
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(SHELL).then((s) => s.put("./", c)); return r; })
      .catch(async () => (await caches.match("./")) || caches.match("./index.html")));
    return;
  }
  if (!cacheable) return;
  e.respondWith(caches.match(req, { ignoreSearch: same }).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(DATA).then((s) => s.put(req, c)); }
    return r;
  })));
});
