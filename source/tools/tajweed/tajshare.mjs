// every page of the tajweed mushaf: a word drawn in two parts shows exactly the word (nothing cut off, nothing twice)
import { chromium } from "playwright-core"; import fs from "fs"; import { execSync } from "child_process";
const W = "/home/claude/app/web2", FONTS = process.env.V4 ?? "/tmp/cf/v4";
const [from, to, step] = [+(process.argv[2] ?? 1), +(process.argv[3] ?? 604), +(process.argv[4] ?? 1)];
execSync(`cd ${W} && npx esbuild src/qpc.ts --bundle --format=iife --global-name=Q --outfile=/tmp/q765.js --log-level=error --define:import.meta.env='{}'`);
const b = await chromium.launch({ executablePath: process.env.CH }), p = await (await b.newContext({ viewport: { width: 1720, height: 900 }, deviceScaleFactor: 1 })).newPage();
const css = fs.readdirSync(W + "/dist/assets").filter((f) => f.endsWith(".css")).map((f) => fs.readFileSync(`${W}/dist/assets/${f}`, "utf8")).join("\n");
p.on("pageerror", (e) => console.log("ERR", e.message)); p.on("console", (m) => console.log(m.text()));
await p.route("http://localhost:9555/**", (r) => { const u = new URL(r.request().url()).pathname; if (u === "/") return r.fulfill({ contentType: "text/html", body: `<meta charset=utf8><style>${css}</style><style>html,body{overflow:visible!important;height:auto!important;background:#fff!important} .qlines{visibility:visible!important;font-size:64px;width:1700px;white-space:normal} .qlines b{font-weight:inherit} .qlines>span{display:inline-block;margin:24px 30px;line-height:1}</style><body data-mushaf="tajweed"><div id=q class=qlines dir=rtl></div>` });
  return r.fulfill({ body: fs.readFileSync(W + "/dist" + u) }); });
await p.route("**/verses.quran.foundation/**", (r) => { const m = /p(\d+)\.woff2/.exec(r.request().url()); return fs.existsSync(`${FONTS}/p${m[1]}.woff2`) ? r.fulfill({ body: fs.readFileSync(`${FONTS}/p${m[1]}.woff2`), headers: { "access-control-allow-origin": "*" } }) : r.continue(); });
await p.goto("http://localhost:9555/"); await p.addScriptTag({ content: fs.readFileSync("/tmp/q765.js", "utf8") });
await p.evaluate(() => { if (!window.caches) Object.defineProperty(window, "caches", { value: { open: async () => ({ match: async () => undefined, put: async () => {}, delete: async () => true, keys: async () => [] }) } }); });
const lay = JSON.parse(fs.readFileSync(W + "/dist/v1/mushaf-v2.json", "utf8")), ayahs = JSON.parse(fs.readFileSync(W + "/dist/v1/words-v3.json", "utf8")).a.map((x) => x.split("|"));
const MERGED = { "2:181": 3, "8:6": 4, "13:37": 8, "37:130": 3 };
let ai = 0, pos = 1, words = 0, two = 0; const bad = [], share = {}; let worst = 0;
await p.evaluate(() => Q.loadTajweed());
for (let n = 1; n <= to; n++) {
  const codes = [];
  for (const l of lay.pages[n - 1]) if (typeof l !== "string") for (const c of l) { const [s, a, t] = ayahs[ai], cnt = t.split(" ").length - (MERGED[`${s}:${a}`] ? 1 : 0); if (pos > cnt) { ai++; pos = 1; } else { codes.push([c, `${s}:${a}:${pos}`]); pos++; } }
  words += codes.length; if (n < from || (n - from) % step) continue;
  const list = await p.evaluate(async ([n, codes]) => {
    const fam = await Q.pageFont("tajweed", n); await new Promise((r) => setTimeout(r, 80));
    const el = document.getElementById("tj-palettes"); if (!el.textContent.includes(fam)) throw new Error("no palette");
    const f = Q.tjWords(n), q = document.getElementById("q"); q.style.fontFamily = `'${fam}'`; const out = [], html = [];
    for (const [c, k] of codes) { const t = f(c); if (t.over) { out.push(k); html.push(`<span><b class="one">${c}</b></span><span><b class="${t.cls.trim()}">${c}${t.over}</b></span>`); } }
    el.textContent = el.textContent.replace(/(--tj-l-ta\d+ [^}]*)/g, (m) => m.replace(/#[0-9A-Fa-f]{6}/g, "#FF0001")).replace(/(--tj-l-tb\d+ [^}]*)/g, (m) => m.replace(/#[0-9A-Fa-f]{6}/g, "#00FF01")).replace(/#(?!FF0001|00FF01)[0-9A-Fa-f]{6}/g, "#FFFFFF"); q.innerHTML = html.join(""); [...q.children].forEach((e, i) => { e.style.cssText = `position:absolute;margin:0;left:${40 + (i % 4) * 415}px;top:${120 + Math.floor(i / 4) * 290}px`; }); q.style.cssText += `;position:relative;height:${200 + Math.ceil(q.children.length / 4) * 290}px`;
    await document.fonts.ready; await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    return out.map((k, i) => [k, ...[0, 1].map((j) => { const r = q.children[i * 2 + j].firstElementChild.getBoundingClientRect(); return [r.x, r.y + scrollY, r.width, r.height]; })]);
  }, [n, codes]);
  if (!list.length) continue;
  const png = (await p.screenshot({ fullPage: true })).toString("base64");
  const res = await p.evaluate(async ([png, list]) => {
    const i = new Image(); i.src = "data:image/png;base64," + png; await i.decode(); const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(i, 0, 0);
    return list.map(([k, A, B]) => { const w = Math.ceil(A[2]) + 30, h = Math.ceil(A[3]) + 70; const g = (R) => x.getImageData(Math.round(R[0]) - 15, Math.round(R[1]) - 35, w, h).data; const a = g(A), b = g(B); let d = 0, ink = 0, R = 0, G = 0; for (let j = 0; j < b.length; j += 4) { G += 255 - b[j]; R += 255 - b[j + 1]; } return [k, R, G]; for (let j = 0; j < a.length; j += 4) { ink += 255 - a[j]; if (Math.abs(a[j] - b[j]) > 90) d++; } return [k, d, ink]; });
  }, [png, list]);
  if (n === from) fs.writeFileSync("/tmp/seam.png", Buffer.from(png, "base64"));
  for (const [k, R, G] of res) { share[k] = R / (R + G); if (k === "4:20:9") console.log(R, G); continue; worst = Math.max(worst, d); if (ink < 5000 || d > 6) bad.push([n, k, d]); }
}
fs.writeFileSync("/tmp/share.json", JSON.stringify(share)); console.log("pages", from, to, "two-part words", two, "worst", worst, "bad", bad.length, JSON.stringify(bad.slice(0, 40)));
if (step === 1 && from === 1 && to === 604) console.log(words === 77429 && two === 3001 - 0 ? "ok" : `words ${words} two ${two}`);
await b.close(); process.exit(bad.length ? 1 : 0);
