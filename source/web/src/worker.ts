/// <reference lib="webworker" />
// The recitation engine runs here, off the UI thread, so taps and scrolling stay responsive on slow phones.
import { createTilawa } from "@tilawa/core/web";
import type { Tilawa } from "@tilawa/core/web";
import type { TilawaSession } from "@tilawa/core";

let tilawa: Tilawa | null = null;
let session: TilawaSession | null = null;
let received = 0;
let sid = 0;
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

// One model at a time: a second request (the model was changed in the settings while the first was still loading)
// waits for the first, so two models are never in memory together; a request that was overtaken is not loaded at all.
let loads: Promise<void> = Promise.resolve();
let wanted = 0;
/** In the Android app the models and the reference are the app's own files (served from the phone itself): they are
 *  read from there each time, never copied into the browser's cache as well (that would hold every model twice). */
const noStore = { get: async () => null, put: async () => {}, delete: async () => {}, keys: async () => [] as string[] };
async function load(m: { sid: number; base: string; tier: "full" | "lite"; threads: number; local?: boolean; verifier?: boolean }) {
  if (m.sid !== wanted) return post({ t: "loaderr", sid: m.sid, msg: "superseded" });
  try {
    session?.dispose();
    session = null;
    const old = tilawa;
    tilawa = null;
    await old?.dispose();
    const done: Record<string, number> = { model: 0, reference: 0, warmup: 0 };
    const W: Record<string, number> = { model: 0.75, reference: 0.2, warmup: 0.05 };
    tilawa = await createTilawa({
      assetBase: m.base,
      tier: m.tier,
      providers: ["wasm"],
      telemetry: false, // nothing about the reader is sent anywhere
      threads: m.threads,
      ...(m.local ? { storage: noStore } : {}),
      ...(m.verifier ? {} : { wordVerifier: false as const }),
      onProgress: (p) => {
        done[p.stage] = p.fraction;
        post({ t: "progress", sid: m.sid, f: Object.entries(W).reduce((n, [k, w]) => n + (done[k] ?? 0) * w, 0) });
      },
    });
    post({ t: "ready", sid: m.sid, tier: tilawa.model.tier });
  } catch (e) {
    post({ t: "loaderr", sid: m.sid, msg: e instanceof Error ? e.message : String(e) });
  }
}

self.onmessage = async ({ data: m }) => {
  switch (m.t) {
    case "load": {
      wanted = m.sid;
      loads = loads.then(() => load(m));
      break;
    }
    case "start": {
      if (!tilawa) return post({ t: "starterr", sid: m.sid, msg: "engine not loaded" });
      try {
        session?.dispose();
        session = m.passage ? tilawa.startMemorization(m.passage, m.policy) : tilawa.startFreeRecitation(m.policy);
      } catch (e) {
        session = null;
        return post({ t: "starterr", sid: m.sid, msg: e instanceof Error ? e.message : String(e) });
      }
      received = 0;
      sid = m.sid;
      const s = session;
      s.subscribe((e) => post({ t: "ev", e }));
      post({ t: "started", sid: m.sid });
      break;
    }
    case "audio": {
      const s = session;
      if (!s || s.state !== "active") return;
      received += m.pcm.length;
      s.pushAudio(m.pcm, 16000).then(
        () => post({ t: "lag", ms: received / 16 - s.now() }),
        () => {},
      );
      break;
    }
    case "end": {
      const s = session;
      if (!s || m.sid !== sid) return post({ t: "ended", sid: m.sid, mistakes: [] });
      try { if (s.state === "active") await s.end(); } catch {}
      if (session !== s) return; // aborted meanwhile
      post({ t: "ended", sid: m.sid, mistakes: s.mistakes() });
      s.dispose();
      session = null;
      break;
    }
    case "abort": {
      if (m.sid !== sid) return post({ t: "ended", sid: m.sid, mistakes: [] }); // an older take: leave the current one alone
      const s = session;
      session = null;
      const mistakes = s ? s.mistakes() : [];
      s?.dispose();
      post({ t: "ended", sid: m.sid, mistakes });
      break;
    }
  }
};
