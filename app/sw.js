// تلاوة: يجعل التطبيق يعمل بلا إنترنت بعد أول فتح، ويسمح بتثبيته على الشاشة الرئيسية.
// الصفحة نفسها: من الشبكة أولاً (لتصل التحديثات)، وإلا من النسخة المحفوظة.
// الملفات ذات الأسماء الثابتة (assets بأسماء فيها بصمة، الخطوط، البيانات، مرجع Tilawa): من المحفوظ أولاً.
const SHELL = "tilawa-shell-v2";
const DATA = "tilawa-data-v1";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(["./", "./index.html", "./manifest.webmanifest", "./icon-192.png"])).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => ![SHELL, DATA].includes(k) && k.startsWith("tilawa-")).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  const same = url.origin === location.origin;
  // the engine caches its own models; only the reference and the app's files are handled here
  const cacheable = (same && /\/(assets|fonts|v1)\//.test(url.pathname)) || /tilawa\.dev\/v2\/reference\//.test(url.href);
  if (req.mode === "navigate") {
    e.respondWith(fetch(req).then((r) => { const c = r.clone(); caches.open(SHELL).then((s) => s.put("./index.html", c)); return r; })
      .catch(() => caches.match("./index.html")));
    return;
  }
  if (!cacheable) return;
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const c = r.clone(); caches.open(DATA).then((s) => s.put(req, c)); }
    return r;
  })));
});
