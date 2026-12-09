// inside the Android app (its own host), with the page-font site unreachable: the Madina glyphs must still show
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--ignore-certificate-errors"] });
const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
let remote = 0, local = 0;
await ctx.route("https://verses.quran.foundation/**", (r) => { remote++; r.abort(); });
await ctx.route("https://appassets.androidplatform.net/**", async (r) => {
  const u = new URL(r.request().url()); if (u.pathname.startsWith("/qpc/")) local++;
  const res = await fetch("http://127.0.0.1:8769" + u.pathname);
  await r.fulfill({ status: res.status, body: Buffer.from(await res.arrayBuffer()), headers: Object.fromEntries(res.headers) });
});
await p.addInitScript(() => { localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", "300"); });
await p.goto("https://appassets.androidplatform.net/"); await p.waitForTimeout(4000);
const st = await p.evaluate(() => { const t = [...document.querySelectorAll("#pager .page")].find((x) => x.querySelector(".w") && x.closest(".slide")?.getBoundingClientRect().left === 0) ?? document.querySelector("#pager .page.gl"); return { gl: !!document.querySelector("#pager .page.gl.ready"), qe: document.querySelectorAll("#pager .page.gl .qe").length }; });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
ok(st.gl && st.qe > 0, `app mushaf drawn in the Madina glyphs with no internet: ${JSON.stringify(st)}`);
ok(local > 0 && remote === 0, `fonts from inside the app: ${local} local, ${remote} from the internet`);
await p.click('[data-open="settings"]'); await p.waitForTimeout(400);
await p.selectOption("#ms", "madina"); await p.waitForTimeout(3000);
await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(800);
ok(await p.evaluate(() => !!document.querySelector("#pager .page.qpc.ready")), "the printed Madina mushaf opens offline too");
ok(!/تُحمَّل الصفحات|يحتاج تحميل/.test(await p.evaluate(() => document.getElementById("toast").innerText)), "no download prompt: " + await p.evaluate(() => document.getElementById("toast").innerText.replace(/\s+/g, " ")));
await p.screenshot({ path: "/tmp/bund.png" });
console.log(errs.length ? "ERRORS: " + errs.join(" ; ") : "no page errors", fails ? `· ${fails} FAILED` : "· all passed");
await b.close();
