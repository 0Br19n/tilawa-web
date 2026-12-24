// (7.44) A take's recording made an MP3 as it comes, off the page's own thread (see rec.ts).
import { Mp3Encoder } from "@breezystack/lamejs";
let enc: Mp3Encoder | null = null;
const out: Uint8Array[] = [];
const keep = (b: Uint8Array) => { if (b.length) out.push(new Uint8Array(b)); };
self.onmessage = (m: MessageEvent<{ rate?: number; pcm?: Int16Array; end?: boolean }>) => {
  const d = m.data;
  if (d.rate) { enc = new Mp3Encoder(1, d.rate, 32); (self as unknown as Worker).postMessage({ ready: true }); }
  else if (d.pcm && enc) keep(enc.encodeBuffer(d.pcm));
  else if (d.end && enc) { keep(enc.flush()); (self as unknown as Worker).postMessage({ mp3: new Blob(out as BlobPart[], { type: "audio/mpeg" }) }); }
};
