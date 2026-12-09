import { chromium } from "playwright-core";
import fs from "fs"; import { execFileSync } from "child_process";
const b = await chromium.launch({ executablePath: process.env.CH });
const cache = "/tmp/qpcfonts"; fs.mkdirSync(cache, { recursive: true });
const shot = async (mushaf, page, theme, name) => {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, colorScheme: theme });
  const p = await ctx.newPage();
  await p.route("https://verses.quran.foundation/**", async (r) => { const u = r.request().url(), f = cache + "/" + u.replace(/[^a-z0-9.]+/gi, "_"); if (!fs.existsSync(f)) execFileSync("curl", ["-s", "--max-time", "30", "-o", f, u]); await r.fulfill({ body: fs.readFileSync(f), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); });
  await p.addInitScript(([m, pg, th]) => { localStorage.clear(); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.page", String(pg)); localStorage.setItem("tasmee.settings", JSON.stringify({ mushaf: m, theme: th })); }, [mushaf, page, theme]);
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(3500);
  await p.screenshot({ path: `/tmp/f-${name}.png` }); await ctx.close();
};
for (const a of process.argv.slice(2)) { const [m, pg, th] = a.split(","); await shot(m, +pg, th, `${m}${pg}${th[0]}`); }
await b.close();
