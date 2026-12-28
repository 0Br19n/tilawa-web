// 7.64: the line at the top while reciting never covers a button, whatever the surah and the count, on narrow phones too
import { chromium } from "playwright-core";
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
for (const w of [320, 360, 390]) {
  const ctx = await b.newContext({ viewport: { width: w, height: 780 }, deviceScaleFactor: 2 }), p = await ctx.newPage(); p.setDefaultTimeout(9000);
  await p.addInitScript(() => { localStorage.clear(); for (const [k, v] of Object.entries({ "tasmee.page": "562", "tasmee.settings": '{"showSummary":false}', "tasmee.v4": "true", "tasmee.tour": "1", "tasmee.modeV": "1", "tasmee.stopTip": "1" })) localStorage.setItem(k, v); });
  await p.goto("http://127.0.0.1:8766/"); await p.waitForTimeout(2500); await p.click("#mic"); await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(400);
  for (const [nm, bare, held, line] of [["following", 0, 0, "@"], ["stopped", 0, 1, "خطأ · أكمل من @"], ["out of the wird", 0, 1, "خارج الورد · اقرأ من @"], ["stopped, full screen", 1, 1, "خطأ · أكمل من @"]]) {
    const r = await p.evaluate(async ([bare, held, line]) => {
      const chip = document.getElementById("live-chip"), t = document.getElementById("live-txt"), n = document.getElementById("live-count"), B = (e) => e.getBoundingClientRect();
      document.body.classList.toggle("bare", !!bare); chip.classList.toggle("held", !!held); chip.hidden = false; n.textContent = "١٢ خطأ";
      const names = (await (await fetch("v1/words-v3.json")).json()), last = {}; for (const x of names.a) { const [s, a] = x.split("|"); last[s] = +a; }
      const S = names.s ?? names.surahs ?? null, out = { over: [], cut: [], n: 0 };
      const nameOf = (i) => (S ? (S[i - 1].n ?? S[i - 1].name ?? S[i - 1]) : ["آل عمران", "المنافقون", "المرسلات", "الممتحنة", "المجادلة", "المطففين", "الذاريات"][i % 7]);
      for (let i = 1; i <= 114; i++) {
        t.textContent = line.replace("@", `${nameOf(i)}${line === "@" ? " ·" : ""} آية ${String(last[i]).replace(/\d/g, (d) => "٠١٢٣٤٥٦٧٨٩"[d])}`); const c = B(chip); out.n++;
        const hit = bare ? [] : ["bm", "search-top", "set-top"].map((id) => document.getElementById(id)).filter((e) => getComputedStyle(e).visibility !== "hidden").map((e) => B(e.querySelector("svg"))).filter((q) => c.left < q.right && c.right > q.left);
        if (hit.length || c.left < 4 || c.right > innerWidth - 4) out.over.push(t.textContent);
        if (t.scrollWidth > t.clientWidth + 1) out.cut.push(t.textContent);
      }
      return out;
    }, [bare, held, line]);
    ok(!r.over.length && r.cut.length <= (w === 320 ? 40 : 0), `${w}px, ${nm}: over a button ${r.over.length}, cut short ${r.cut.length} of ${r.n}: ${r.cut.slice(0, 3).join(" ‖ ")}`);
    await p.screenshot({ path: `/tmp/chip${w}-${nm.replace(/\W+/g, "_")}.png`, clip: { x: 0, y: 0, width: w, height: 70 } });
  }
  await ctx.close();
}
await b.close(); console.log(fails ? fails + " FAILED" : "all passed"); process.exit(fails ? 1 : 0);
