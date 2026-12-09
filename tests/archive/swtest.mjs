// the offline path: install, work offline, update (twice) and still work offline; coming from the old worker too
import { chromium } from "playwright-core";
import fs from "fs";
const PORT = 8771, URL0 = `http://localhost:${PORT}/`;
const use = (d) => { try { fs.unlinkSync("/tmp/site_cur"); } catch {} fs.symlinkSync(d, "/tmp/site_cur"); };
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/norm67.wav`] });
const c = await b.newContext({ viewport: { width: 390, height: 844 } });
const p = await c.newPage();
p.on("pageerror", (e) => console.log("  pageerror:", e.message));
// what the server really sent (the page's own requests are answered by the service worker and prove nothing)
const sent = () => { try { return fs.readFileSync("/tmp/site_access.log", "utf8").trim().split("\n").filter(Boolean); } catch { return []; } };
const clearSent = () => { try { fs.unlinkSync("/tmp/site_access.log"); } catch {} };
await p.addInitScript(() => { try { sessionStorage.length; } catch { return; } if (!sessionStorage.getItem("x")) { sessionStorage.setItem("x", "1"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); } });
const report = () => p.evaluate(async () => {
  const out = {};
  for (const n of await caches.keys()) {
    const ks = (await (await caches.open(n)).keys()).map((r) => new URL(r.url).pathname);
    out[n] = { n: ks.length, wasm: ks.some((k) => k.endsWith(".wasm")), ref: ks.some((k) => k.includes("ref-v3")), v1: ks.filter((k) => k.includes("/v1/")).length, fonts: ks.filter((k) => k.includes("/fonts/")).length, assets: ks.filter((k) => k.includes("/assets/")).length };
  }
  return out;
});
const waitSw = async (build, secs = 60) => { for (let i = 0; i < secs * 2; i++) { const ks = await p.evaluate(() => caches.keys()).catch(() => []); const r = await report().catch(() => ({})); if (ks.includes("tilawa-shell-" + build) && Object.values(r).some((x) => x.wasm) && (await p.evaluate(() => navigator.serviceWorker.controller?.state).catch(() => "")) === "activated") return true; await p.waitForTimeout(500); } return false; };
const recite = async (secs) => { await p.click("#mic"); await p.waitForTimeout(secs * 1000); const said = await p.evaluate(() => document.querySelectorAll("#pager .said").length); const chip = await p.textContent("#live-txt"); await p.click("#mic").catch(() => {}); await p.waitForTimeout(2500); return { said, chip }; };
const offlineCheck = async (label) => {
  await c.setOffline(true);
  await p.reload().catch((e) => console.log("  reload failed:", e.message.split("\n")[0])); await p.waitForTimeout(3500);
  const words = await p.locator("#pager [data-k]").count().catch(() => 0);
  const r = words ? await recite(22) : { said: 0, chip: "" };
  console.log(`${label}: OFFLINE page words=${words}, recited words marked=${r.said} (${r.chip})`);
  await c.setOffline(false);
};
const build = (d) => fs.readFileSync(d + "/sw.js", "utf8").match(/const BUILD = "(\w+)"/)[1];

for (const start of process.argv.slice(2).length ? process.argv.slice(2) : ["A"]) {
  console.log(`\n===== starting from build ${start} =====`);
  await c.clearCookies(); await p.goto("about:blank");
  use(start === "0" ? "/tmp/site0" : "/tmp/siteA");
  await p.goto(URL0); await p.evaluate(async () => { for (const r of await navigator.serviceWorker.getRegistrations()) await r.unregister(); for (const k of await caches.keys()) await caches.delete(k); localStorage.removeItem("tasmee.offlineReady"); });
  clearSent();
  await p.goto(URL0); console.log("installed:", await waitSw(build("/tmp/site_cur")), JSON.stringify(await report()));
  const r1 = await recite(22); console.log(`online: recited words marked=${r1.said}`);
  await offlineCheck("first build");
  const order = start === "0" ? ["A", "B"] : ["B", "C"];
  for (const nx of order) {
    use("/tmp/site" + nx); clearSent();
    await p.reload(); await p.waitForTimeout(1500); await p.reload(); // the update is found on a visit
    console.log(`update to ${nx}:`, await waitSw(build("/tmp/site" + nx)), JSON.stringify(await report()));
    console.log("  files the server sent during the update:", JSON.stringify(sent()));
    await offlineCheck(`after update to ${nx}`);
  }
}
await b.close();
