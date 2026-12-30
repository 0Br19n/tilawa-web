/**
 * The engine's second look at a suspected mistake, taken early (trial on @tilawa/core 3.1.0; measured in
 * tests/bench/v6). The engine has an acoustic verifier and asks it only when a mistake is about to be confirmed: for a
 * word left out, at the end of the ayah or two ayahs on. Here it is asked half a second after the suspicion, and its
 * answer is sent as an event of its own, `{ type: "vet", id, keep, p, llr }`, which `src/gate.ts` turns into what the app shows.
 *
 * Added to the library's file as the app is built (vite.config.ts), and by the bench in Node. Should the library
 * change the code around it, this throws and the build stops, rather than ship without it unnoticed.
 */
export const EARLY_FILE = /[\\/]@tilawa[\\/]core[\\/]dist[\\/]runtime[\\/]v6-session\.js$/;
const EDITS = [
  // what the engine heard goes to the app's own ear (src/ear.ts, in the same worker), which sees a word or an ayah left out
  // seconds before the engine does
  ["            pf.append(ch.evidence.posteriors);\n", "            { pf.append(ch.evidence.posteriors); for (const f of subscribers) f({ type: \"heard\", post: ch.evidence.posteriors, vad: ch.vadProbs20ms, n20: ch.nFrames20ms, index, ids: tokenToId }); }\n"],
  // how sure the verifier is goes with its answer
  ["return { keep: match.gate.state === \"confirmed\" && match.features.verifierLlr > 0, vetted: true };", "return { keep: match.gate.state === \"confirmed\" && match.features.verifierLlr > 0, vetted: true, p: match.gate.probability, llr: match.features.verifierLlr };"],
  ["return { keep: match.gate.state === \"confirmed\" && verifierAgrees, vetted: true };", "return { keep: match.gate.state === \"confirmed\" && verifierAgrees, vetted: true, p: match.gate.probability, llr: match.features.verifierLlr };"],
  ["    const pendingVet = [];\n", "    const pendingVet = [];\n    const earlyVet = [], earlySeen = new Set();\n"],
  // a suspicion waits its half second; one the engine takes back meanwhile is asked nothing of
  [`                else {
                    if (e.type === "checker" && e.state === "resolved" && pendingVet.length) {`,
   `                else {
                    if (e.type === "checker" && e.state === "suspected" && !earlySeen.has(e.id) && (e.errorClass === "wrong_word" || e.errorClass === "omitted_word" || e.errorClass === "added_word" || e.errorClass === "skipped_passage")) { earlySeen.add(e.id); earlyVet.push({ ev: e, at: total20 * 2 }); }
                    if (e.type === "checker" && e.state === "resolved") { const q = earlyVet.findIndex((x) => x.ev.id === e.id); if (q >= 0) earlyVet.splice(q, 1); }
                    if (e.type === "checker" && e.state === "resolved" && pendingVet.length) {`],
  ["    const flushPendingVet = async (forceAll) => {", `    const flushEarlyVet = async (forceAll) => {
        let tl = null, spans = null;
        for (let i = 0; i < earlyVet.length;) {
            const q = earlyVet[i];
            if (!forceAll && total20 * 2 < q.at + LIVE_VET_LOOKAHEAD_10MS) { i++; continue; }
            earlyVet.splice(i, 1);
            tl ??= getAlignedTimeline(false); spans ??= buildV6WordSpanIndex(tl);
            const res = await vetSingleV6MemorizationEvent({ ev: q.ev, timeline: tl, wordSpanByWi: spans, vad20: vad20Buf, total20, cmvn: listener.cmvn, verifier, index, wordMap, gateCfg, declaredMode: mode === "memorization", pf, tokenToId, shift10ms, minWi: pMinWi, maxWi: effectiveMaxWi() });
            for (const f of subscribers) f({ type: "vet", id: q.ev.id, keep: !!res.keep, p: res.p ?? 0, llr: res.llr ?? 0 });
        }
    };
    const flushPendingVet = async (forceAll) => {`],
  ["            if (verifier && pendingVet.length) {\n                emitted.push", "            if (verifier && earlyVet.length) await flushEarlyVet(false);\n            if (verifier && pendingVet.length) {\n                emitted.push"],
  // what the verifier measured of a vowel or a letter goes with its event: `llr`, how much better the other sound fits,
  // and `edit`, how much of the word was heard otherwise (the app tells only the clear ones: `clearLahn` in gate.ts)
  ["                confidence: f.gate.probability,\n                expected: index.phonemes.slice(w.start, w.end),\n                observed: f.observedTokens,\n", "                confidence: f.gate.probability,\n                expected: index.phonemes.slice(w.start, w.end),\n                observed: f.observedTokens,\n                llr: f.features.verifierLlr, edit: f.features.verifierEditRatio,\n"],
  // The verifier hears a word at several times the listener's cost, and was asked about the harakat of every word read:
  // half of the engine's work on a phone. A word in which the listener itself heard nothing but one of its lawful forms is
  // not asked about (measured in tests/bench/v6: none of the true ones is lost); with tajweed on, every word still is.
  ["    const streamSeqNll = makeStreamWordSeqNll(pf, sp.start10, sp.end10, shift10ms);\n    const findings = await verifier.verifyCandidate({\n        kind: \"aligned_word\",", "    if (allowedClasses && streamLlr < 0.001) return { findings: [], events: [] };\n    const streamSeqNll = makeStreamWordSeqNll(pf, sp.start10, sp.end10, shift10ms);\n    const findings = await verifier.verifyCandidate({\n        kind: \"aligned_word\","],
  // Following the reader comes before his harakat: while the engine is behind his voice (`globalThis.tilawaBehind`, ms,
  // set by the app's worker) none is asked about; a word left waiting for ten seconds is let go, and at the take's end
  // they are given two seconds in all.
  ["        lastPronRawLen = rawTimeline.length;\n        const audioEnd10 = total20 * 2;\n", "        const behind = globalThis.tilawaBehind, tEnd = Date.now() + 2000;\n        if (!forceAll && behind && behind() > 350) return [];\n        lastPronRawLen = rawTimeline.length;\n        const audioEnd10 = total20 * 2;\n"],
  ["            markPronVerified(sp.wi, sp.start10);\n            const res = await verifyV6PronunciationNode({", "            if (behind) {\n                if (forceAll ? Date.now() > tEnd : behind() > 350) { lastPronRawLen = -1; break; }\n                if (!forceAll && audioEnd10 - sp.end10 > 1000) { markPronVerified(sp.wi, sp.start10); continue; }\n            }\n            markPronVerified(sp.wi, sp.start10);\n            const res = await verifyV6PronunciationNode({"],
  // (the take's end: what was suspected in its last half second is asked now)
  ["            const teEnd = tracker.end();\n            const ceEnd = checker.end(teEnd);\n            for (const e of teEnd) {", "            if (verifier && earlyVet.length) await flushEarlyVet(true);\n            const teEnd = tracker.end();\n            const ceEnd = checker.end(teEnd);\n            for (const e of teEnd) {"],
];
export function early(code) {
  for (const [a, b] of EDITS) {
    if (code.split(a).length !== 2) throw new Error("early.mjs: the engine's v6-session.js is not as expected at: " + a.trim().slice(0, 80));
    code = code.replace(a, () => b);
  }
  return code;
}
