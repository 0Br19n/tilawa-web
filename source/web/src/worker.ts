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

self.onmessage = async ({ data: m }) => {
  switch (m.t) {
    case "load": {
      try {
        session?.dispose();
        session = null;
        await tilawa?.dispose();
        tilawa = null;
        const done: Record<string, number> = { model: 0, reference: 0, warmup: 0 };
        const W: Record<string, number> = { model: 0.75, reference: 0.2, warmup: 0.05 };
        tilawa = await createTilawa({
          assetBase: m.base,
          tier: m.tier,
          providers: ["wasm"],
          threads: m.threads,
          onProgress: (p) => {
            done[p.stage] = p.fraction;
            post({ t: "progress", f: Object.keys(W).reduce((n, k) => n + done[k] * W[k], 0) });
          },
        });
        post({ t: "ready", tier: tilawa.model.tier });
      } catch (e) {
        post({ t: "loaderr", msg: e instanceof Error ? e.message : String(e) });
      }
      break;
    }
    case "start": {
      if (!tilawa) return post({ t: "starterr", msg: "engine not loaded" });
      session?.dispose();
      session = m.passage ? tilawa.startMemorization(m.passage, m.policy) : tilawa.startFreeRecitation(m.policy);
      received = 0;
      sid = m.sid;
      const s = session;
      s.subscribe((e) => post({ t: "ev", e }));
      post({ t: "started" });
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
