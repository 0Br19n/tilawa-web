import { chromium } from "playwright-core";
const [wav, page, secs, how] = [process.argv[2], +process.argv[3], +process.argv[4], process.argv[5]];
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream","--use-fake-device-for-media-stream",`--use-file-for-fake-audio-capture=${process.cwd()}/jump/${wav}.wav%noloop`] });
const p = await b.newPage({ viewport: { width: 390, height: 844 } });
p.on("pageerror", e => console.log("pageerror:", e.message));
await p.addInitScript(([page]) => {
  localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false }));
  const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  if (!localStorage.getItem("tasmee.hifz")) localStorage.setItem("tasmee.hifz", JSON.stringify({ enabled: true, start: page, dir: 1, perDay: 1, reps: 2, near: 0, far: 0, memorized: [], cursor: page + 1, lastRev: {}, farPtr: 0, day: { key, newPages: [page], reps: {}, nearDone: [], farPages: [], farDone: [] } }));
}, [page]);
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500);
const t0 = Date.now(); let firstLock = null; const chips = [];
if (how === "wird") { await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(500); await p.locator("#sheet button", { hasText: "ورد" }).first().click(); await p.waitForTimeout(500); await p.click("#hz-go"); }
else { await p.evaluate((pg) => {}, page); await p.click("#mic"); }
while (Date.now() - t0 < secs * 1000) {
  const t = await p.textContent("#live-txt").catch(() => "");
  if (!firstLock && /آية/.test(t)) firstLock = ((Date.now() - t0) / 1000).toFixed(1) + "s " + t;
  if (t && chips[chips.length - 1] !== t) chips.push(t);
  await p.waitForTimeout(500);
}
const pl = await p.evaluate(() => JSON.parse(localStorage.getItem("tasmee.hifz")));
const marks = await p.evaluate(() => [...document.querySelectorAll("#pager .m")].map(e => e.dataset.k + ":" + [...e.classList].filter(c => !["w","m","said","cur"].includes(c)).join(",")));
console.log(`${wav} ${how}: first lock ${firstLock} | reps`, JSON.stringify(pl.day.reps), "| marks", marks.join(" "), "\n chips:", chips.slice(0, 6).join(" / "));
await b.close();
