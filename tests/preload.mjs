// (7.51) The app's additions over the engine (src/adds.ts) are all off as the app comes. The tests written for what
// each of them does run with them all on: this file, loaded before a test by scripts/runtests.sh
// (NODE_OPTIONS=--import=…/preload.mjs), sets the app's test hook `window.__tilawaAdds = "all"` in every page a test
// opens. A test of the app as it comes (adds751.mjs) takes the hook away again in its own init script, which runs
// after this one.
import { chromium } from "playwright-core";
globalThis.__tilawaAdds = "all"; // (the unit tests' bundle, in Node)
const hook = () => { window.__tilawaAdds = "all"; };
const wrapCtx = (ctx) => ctx.addInitScript(hook).then(() => ctx);
const launch = chromium.launch.bind(chromium);
chromium.launch = async (...a) => {
  const b = await launch(...a);
  const newContext = b.newContext.bind(b);
  b.newContext = async (...o) => wrapCtx(await newContext(...o));
  // (a page opened straight from the browser has a context of its own, made inside the browser: the hook goes on the page)
  const newPage = b.newPage.bind(b);
  b.newPage = async (...o) => { const p = await newPage(...o); await p.addInitScript(hook); return p; };
  return b;
};
const persistent = chromium.launchPersistentContext.bind(chromium);
chromium.launchPersistentContext = async (...a) => wrapCtx(await persistent(...a));
