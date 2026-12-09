// The web version: works offline, installs to the home screen, and checks for a new version.
import { toast } from "./common";
import { freeModelCache } from "../engine";
import { shell } from "./widget";

/**
 * A newer version: the site publishes version.json beside the web app. Looked at twice a day at most; a new
 * version is pointed out once a day until it is installed. The Android app gets the APK, the web app a reload.
 */
export async function checkVersion() {
  if (!__APP_VERSION__ || navigator.onLine === false) return;
  try {
    const last = Number(localStorage.getItem("tasmee.verCheck") || 0);
    if (Date.now() - last < 12 * 3600000) return;
    localStorage.setItem("tasmee.verCheck", String(Date.now()));
    const android = !!shell();
    const url = android ? "https://0br19n.github.io/tilawa-web/app/version.json" : new URL("version.json", location.href).href;
    const r = await fetch(url, { cache: "no-store" });
    if (!r.ok) return;
    const v = (await r.json()) as { version?: string; apk?: string };
    if (!v.version || !(parseFloat(v.version) > parseFloat(__APP_VERSION__))) return;
    const ar = (x: string) => x.replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩".charAt(+d));
    toast(`<b>نسخة جديدة متاحة (${ar(v.version)})</b><br><button class="linkbtn" id="ver-go">${android ? "حمّلها الآن" : "حدّث الصفحة"}</button>`, "act", 12000);
    const b = document.getElementById("ver-go");
    if (b) b.onclick = () => { if (android) location.href = v.apk || "https://github.com/0Br19n/tilawa-web/raw/downloads/tilawa.apk"; else location.reload(); };
  } catch {}
}

/** what this part did when main.ts was one file and ran from top to bottom (main.ts calls it in that order) */
export function init() {
  // ---------- the web version: works offline and installs to the home screen ----------
  if ("serviceWorker" in navigator && location.hostname !== "appassets.androidplatform.net" && (location.protocol === "https:" || location.hostname === "localhost")) {
    addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {}));
    // tell the user once when everything needed offline is saved on the device
    const offlineReady = async () => {
      if (localStorage.getItem("tasmee.offlineReady")) return true;
      try {
        const reg = await navigator.serviceWorker.ready;
        if (!reg.active) return false;
        // the engine's runtime (whatever its version) and at least one model are saved
        let runtime = false;
        for (const n of await caches.keys()) if (!runtime && n.startsWith("tilawa-") && n !== "tilawa-models") runtime = (await (await caches.open(n)).keys()).some((r) => /\/runtime\/ort\/.+\.wasm$/.test(r.url));
        const models = await (await caches.open("tilawa-models")).keys();
        if (!runtime || !models.length) return false;
        localStorage.setItem("tasmee.offlineReady", "1");
        toast("صار التطبيق يعمل بلا إنترنت على هذا الجهاز", "", 4000);
        return true;
      } catch { return false; }
    };
    let tries = 0;
    const poll = async () => { if (!(await offlineReady()) && ++tries < 40) setTimeout(poll, 3000); };
    setTimeout(poll, 4000);
    // keep the screen on while the mushaf is open, as the Android app does (the phone would dim it mid-recitation)
    type Lock = { release(): Promise<void>; addEventListener(t: "release", f: () => void): void };
    let lock: Lock | null = null;
    const awake = async () => {
      const wl = (navigator as Navigator & { wakeLock?: { request(t: "screen"): Promise<Lock> } }).wakeLock;
      if (!wl || lock || document.visibilityState !== "visible") return;
      try { const l = await wl.request("screen"); lock = l; l.addEventListener("release", () => { if (lock === l) lock = null; }); } catch {}
    };
    document.addEventListener("visibilitychange", awake);
    awake();
  }
  // (the Android app too, which has no service worker)
  setTimeout(checkVersion, 8000);
  setTimeout(freeModelCache, 5000);
}
