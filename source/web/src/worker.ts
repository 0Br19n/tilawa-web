/// <reference lib="webworker" />
// The recitation engine runs here, off the UI thread, so taps and scrolling stay responsive on slow phones.
import { createTilawa } from "@tilawa/core/web";
import type { Tilawa } from "@tilawa/core/web";
import type { EngineEvent, TilawaSession } from "@tilawa/core";
import { Gate, type Vet } from "./gate";
import { Ear } from "./ear";

let tilawa: Tilawa | null = null;
let session: TilawaSession | null = null;
/** what the app is told of this session's mistakes (src/gate.ts) */
let gate: Gate | null = null;
/** the app's own ear for this session (src/ear.ts) */
let ear: Ear | null = null;
type Policy = { confirm?: { after?: string } } | undefined;
/** the session's events to the app, its mistakes through the gate, and what the app's own ear makes of the reading (src/ear.ts) */
const listen = (s: TilawaSession, policy: Policy, to: (e: unknown) => void) => {
  const g = (gate = new Gate(policy?.confirm?.after === "next-word", to));
  const own = (ear = new Ear(to));
  s.subscribe((e) => { own.on(e); if ((e.type as string) !== "heard") g.on(e as EngineEvent | Vet); });
};
const mistakesOf = (s: TilawaSession, g: Gate | null) => (g ? g.list(s.mistakes()) : s.mistakes());
let received = 0;
let sid = 0;
/** when each piece of sound the engine has not finished with was sent (the phone's clock): how far behind the voice it is.
 *  Harakat are asked about only while it is not behind (scripts/early.mjs) */
let waiting: number[] = [];
(globalThis as unknown as { tilawaBehind: () => number }).tilawaBehind = () => Date.now() - (waiting[0] ?? Date.now());
// (التلقين) a take whose engine session is begun again for each stretch repeated after the reciter: the sessions before
// the current one left their mistakes here, the sound given to them is counted in `base`, and `gen` tells them apart
let carried: unknown[] = [];
let base = 0;
let gen = 0;
type Ev = { id?: unknown; timeMs?: unknown };
/** one clock and one set of names for the whole take, whichever of its sessions an event came from */
const stamp = <T,>(e: T, g: number, baseMs: number): T => {
  if (!g) return e;
  const x = { ...(e as object) } as Ev;
  if (typeof x.timeMs === "number") x.timeMs += baseMs;
  if (typeof x.id === "string") x.id = `${g}:${x.id}`;
  return x as T;
};
const post = (m: unknown) => (self as unknown as Worker).postMessage(m);

// One model at a time: a second request (the model was changed in the settings while the first was still loading)
// waits for the first, so two models are never in memory together; a request that was overtaken is not loaded at all.
let loads: Promise<void> = Promise.resolve();
let wanted = 0;
/** In the Android app the models and the reference are the app's own files (served from the phone itself): they are
 *  read from there each time, never copied into the browser's cache as well (that would hold every model twice). */
const noStore = { get: async () => null, put: async () => {}, delete: async () => {}, keys: async () => [] as string[] };
async function load(m: { sid: number; base: string; threads: number; local?: boolean }) {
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
      providers: ["wasm"],
      telemetry: false, // nothing about the reader is sent anywhere
      threads: m.threads,
      ...(m.local ? { storage: noStore } : {}),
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
      received = 0; base = 0; gen = 0; carried = []; waiting = [];
      sid = m.sid;
      const s = session;
      listen(s, m.policy, (e) => post({ t: "ev", sid: m.sid, e })); // (each take hears its own session only)
      post({ t: "started", sid: m.sid });
      break;
    }
    // (التلقين) the reader goes back to the start of a stretch: the engine does not follow a reading that goes back
    // (heard with a real voice, 7.31: the ayah read again was taken for the ayah after it), so it begins again there
    case "restart": {
      const old = session;
      if (!tilawa || !old || m.sid !== sid) return post({ t: "restarted", sid: m.sid });
      const g0 = gen, b0 = base / 16, gate0 = gate;
      try { if (old.state === "active") await old.end(); } catch {}
      if (session !== old || m.sid !== sid) return post({ t: "restarted", sid: m.sid }); // the take ended meanwhile
      carried.push(...mistakesOf(old, gate0).map((e) => stamp(e, g0, b0)));
      old.dispose();
      try { session = m.passage ? tilawa.startMemorization(m.passage, m.policy) : tilawa.startFreeRecitation(m.policy); }
      catch (e) { session = null; return post({ t: "loaderr", sid: m.sid, msg: e instanceof Error ? e.message : String(e) }); }
      const g = ++gen, b = (base = received) / 16;
      listen(session, m.policy, (e) => post({ t: "ev", sid: m.sid, e: stamp(e, g, b) }));
      post({ t: "restarted", sid: m.sid });
      break;
    }
    case "fresh": { if (m.sid === sid) ear?.fresh(); break; }
    case "audio": {
      const s = session;
      if (!s || s.state !== "active") return;
      received += m.pcm.length;
      const mine = waiting;
      mine.push(m.at ?? Date.now());
      s.pushAudio(m.pcm, 16000).finally(() => mine.shift()).then(
        // (what the engine has been given; how far that is behind the voice only the screen's side can tell: sound waiting
        // while the engine is at work has not even reached this thread)
        () => post({ t: "lag", heard: base / 16 + s.now() }),
        () => {},
      );
      break;
    }
    case "end": {
      const s = session;
      if (!s || m.sid !== sid) return post({ t: "ended", sid: m.sid, mistakes: [] });
      try { if (s.state === "active") await s.end(); } catch {}
      if (session !== s) return; // aborted meanwhile
      post({ t: "ended", sid: m.sid, mistakes: [...carried, ...mistakesOf(s, gate).map((e) => stamp(e, gen, base / 16))] });
      s.dispose();
      session = null;
      break;
    }
    case "abort": {
      if (m.sid !== sid) return post({ t: "ended", sid: m.sid, mistakes: [] }); // an older take: leave the current one alone
      const s = session;
      session = null;
      const mistakes = [...carried, ...(s ? mistakesOf(s, gate).map((e) => stamp(e, gen, base / 16)) : [])];
      s?.dispose();
      post({ t: "ended", sid: m.sid, mistakes });
      break;
    }
  }
};
