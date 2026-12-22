import { chromium } from "playwright-core"; import fs from "node:fs";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] });
const p = await b.newPage({ viewport: { width: 360, height: 740 } });
await p.route("https://verses.quran.foundation/**", async (r) => { const u = r.request().url(), f = "/tmp/qpcfonts/" + u.replace(/[^a-z0-9.]+/gi, "_"); if (!fs.existsSync(f)) return r.abort(); await r.fulfill({ body: fs.readFileSync(f), contentType: "font/woff2", headers: { "access-control-allow-origin": "*" } }); });
await p.addInitScript(() => {
  window.__sh = []; const d = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight");
  Object.defineProperty(Element.prototype, "scrollHeight", { get() { if (this.classList?.contains("pg-body")) window.__sh.push(this.closest(".slide")?.dataset.p + "@" + this.clientHeight + "/" + this.style.fontSize.slice(0, 5)); return d.get.call(this); } });
  if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1"); localStorage.clear(); localStorage.setItem("tasmee.page", "464"); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.askedMadina", "1"); localStorage.setItem("tasmee.modeV", "1"); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); });
await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(5000);
const take = async (name, f) => { await p.evaluate(() => { window.__sh.length = 0; }); await f(); await p.waitForTimeout(2500); const a = await p.evaluate(() => window.__sh.slice()); console.log("== " + name + ": " + a.length + " measurements\n   " + a.join(" ").slice(0, 900)); };
await take("boot", async () => { await p.reload(); await p.waitForTimeout(4000); });
await take("mic on", () => p.click("#mic").then(() => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 })));
await take("mic off", () => p.click("#mic"));
await take("tap page", () => p.mouse.click(180, 300));
await take("tap page back", () => p.mouse.click(180, 300));
await take("turn", () => p.evaluate(() => { const el = document.getElementById("pager"); el.scrollBy({ left: -el.clientWidth, behavior: "smooth" }); }));
await take("mic on again", () => p.click("#mic").then(() => p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 })));
await b.close();
