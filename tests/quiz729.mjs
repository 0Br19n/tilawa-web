// 7.29 (the owner): «اختبرني» asks from the whole of what is memorized unless a range is chosen: pages, surahs, juz, or
// from an ayah to an ayah, picked as in the listening options, each starting where the reader is.
import { chromium } from "playwright-core";
const PORT = process.env.PORT || 8766;
const b = await chromium.launch({ executablePath: process.env.CH, args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${process.cwd()}/jump/silence.wav`] });
const errs = [];
let fails = 0; const ok = (c, m) => { if (!c) fails++; console.log(c ? "ok  :" : "FAIL:", m); };
async function open(seed, page = 3) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage(); p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errs.push(e.message));
  await p.addInitScript(([seed, page]) => {
    if (sessionStorage.getItem("x")) return; sessionStorage.setItem("x", "1");
    localStorage.clear(); localStorage.setItem("tasmee.page", String(page)); localStorage.setItem("tasmee.settings", JSON.stringify({ showSummary: false })); localStorage.setItem("tasmee.v4", "true"); localStorage.setItem("tasmee.tour", "1"); localStorage.setItem("tasmee.modeV", "1");
    for (const [k, v] of Object.entries(seed)) localStorage.setItem(k, JSON.stringify(v));
  }, [seed, page]);
  await p.goto(`http://127.0.0.1:${PORT}/`); await p.waitForTimeout(2500);
  const txt = (sel) => p.textContent(sel).then((x) => (x ?? "").replace(/\s+/g, " ").trim());
  const h = {
    p, txt, close: () => ctx.close(),
    sheet: async () => { await p.evaluate(() => document.getElementById("sheet-x")?.click()); await p.waitForTimeout(300); await p.click('[data-open="hifzhub"]'); await p.waitForTimeout(400); await p.click('[data-f="quiz"]'); await p.waitForTimeout(450); },
    tab: async (v) => { await p.click(`#qz-by [data-v="${v}"]`); await p.waitForTimeout(150); },
    on: () => p.evaluate(() => document.querySelector("#qz-by button.on")?.dataset.v),
    pick: async (id, v) => { await p.selectOption("#" + id, String(v)); await p.waitForTimeout(120); },
    val: (id) => p.inputValue("#" + id),
    what: () => txt("#qz-what"),
    shown: (sel) => p.evaluate((sel) => { const e = document.querySelector(sel); return !!e && !e.hidden && e.getClientRects().length > 0; }, sel),
    // one question: where it was asked from (the first word shown), then the take is stopped
    ask: async () => {
      await p.click("#qz-go");
      await p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await p.waitForTimeout(500);
      const r = await p.evaluate(() => ({ k: document.querySelector("#bl-text [data-k]")?.dataset.k ?? "", blind: document.body.classList.contains("blind"), cue: document.getElementById("cue").textContent.replace(/\s+/g, " "), page: +[...document.querySelectorAll("#pager .slide")].find((x) => Math.abs(x.getBoundingClientRect().left) < 5)?.dataset.p }));
      await p.click("#mic"); await p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.getElementById("mic").classList.contains("loading"), null, { timeout: 20000 }); await p.waitForTimeout(500);
      const [s, a] = r.k.split(":").map(Number);
      return { ...r, s, a };
    },
  };
  return h;
}
const mem = Array.from({ length: 20 }, (_, i) => 562 + i);
const d = new Date(), key = `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
const hifz = { enabled: true, start: 582, dir: 1, perDay: 1, reps: 3, near: 2, far: 2, memorized: mem, cursor: 583, lastRev: {}, method: "page", day: { key, newPages: [582], reps: {}, nearDone: [], farPages: [562, 563], farDone: [] } };
{
  const h = await open({ "tasmee.hifz": hifz }, 590);
  await h.sheet();
  ok((await h.txt("#sheet-title")) === "اختبرني" && (await h.p.evaluate(() => [...document.querySelectorAll("#qz-by button")].map((x) => x.textContent).join("|"))) === "المحفوظ|مقطع|الصفحة|السورة|الجزء", "«اختبرني» opens its sheet: المحفوظ, then a passage, pages, surahs, juz");
  ok((await h.on()) === "mem" && /من محفوظك كله · ٢٠ صفحة/.test(await h.what()) && !(await h.shown("#qz-unit")) && !(await h.shown("#qz-range")), "as it opens: the whole of what is memorized, with nothing to pick: " + (await h.what()));
  await h.p.screenshot({ path: "/tmp/quiz729-mem.png" });
  let q = await h.ask();
  ok(q.blind && /اختبرني/.test(q.cue) && mem.includes(q.page), `asked from what is memorized (page ${q.page}), from memory with no mushaf`);
  // a tab starts where the reader is
  await h.sheet();
  ok((await h.on()) === "mem", "opened again: still on what was chosen last");
  await h.p.evaluate(() => document.getElementById("sheet-x")?.click()); await h.p.waitForTimeout(300);
  await h.p.evaluate(() => window.pageKeys && 0); // (no-op: the page in view stays the question's)
  await h.sheet();
  await h.tab("page");
  ok((await h.val("qz-uf")) === String(q.page) && (await h.val("qz-ut")) === String(q.page) && /صفحة واحدة/.test(await h.what()) && await h.shown("#qz-unit") && !(await h.shown("#qz-range")), `«الصفحة»: from and to are the page in view (${q.page}): ` + (await h.what()));
  // pages 600 to 601
  await h.pick("qz-uf", 600); await h.pick("qz-ut", 601);
  ok(/صفحتان/.test(await h.what()), "two pages chosen: " + (await h.what()));
  const seen = new Set();
  for (let i = 0; i < 4; i++) { q = await h.ask(); seen.add(q.page); if (i < 3) await h.sheet(); }
  ok([...seen].every((x) => x === 600 || x === 601), "four questions: each on page 600 or 601: " + [...seen].join(","));
  await h.sheet();
  ok((await h.on()) === "page" && (await h.val("qz-uf")) === "600" && (await h.val("qz-ut")) === "601", "opened again: the range chosen last is kept while the app is open");
  // a surah
  await h.tab("surah"); await h.pick("qz-uf", 78); await h.pick("qz-ut", 78);
  ok(/سورة واحدة · ٤٠ آية/.test(await h.what()), "«السورة» النبأ: " + (await h.what()));
  await h.p.screenshot({ path: "/tmp/quiz729-surah.png" });
  q = await h.ask();
  ok(q.s === 78, `asked from النبأ (ayah ${q.a})`);
  // a juz
  await h.sheet(); await h.tab("juz"); await h.pick("qz-uf", 29); await h.pick("qz-ut", 29);
  ok(/جزء واحد/.test(await h.what()), "«الجزء» 29: " + (await h.what()));
  q = await h.ask();
  ok(q.s >= 67 && q.s <= 77, `asked from juz 29 (surah ${q.s})`);
  // from an ayah to an ayah
  await h.sheet(); await h.tab("range");
  ok(await h.shown("#qz-range") && !(await h.shown("#qz-unit")), "«مقطع»: from an ayah to an ayah");
  await h.pick("qz-fs", 78); // (the end moves along with a start put after it: النبأ 1)
  ok((await h.val("qz-ts")) === "78", "a start after the end moves the end along");
  await h.pick("qz-ta", 8); await h.pick("qz-fa", 5);
  ok(/ ٥ إلى ٨ · ٤ آيات/.test(await h.what()), "النبأ 5 to 8: " + (await h.what()));
  const ay = new Set();
  for (let i = 0; i < 5; i++) { q = await h.ask(); ay.add(`${q.s}:${q.a}`); if (i < 4) await h.sheet(); }
  ok([...ay].every((x) => /^78:[5-8]$/.test(x)) && ay.size >= 3, "five questions: each from ayahs 5 to 8 of النبأ, not the same one over and over: " + [...ay].join(" "));
  await h.sheet();
  ok((await h.on()) === "range" && (await h.val("qz-fa")) === "5" && (await h.val("qz-ta")) === "8", "opened again: the passage chosen last is kept");
  await h.close();
}
// nothing memorized: the page in view, and «المحفوظ» says there is none
{
  const h = await open({}, 77);
  await h.sheet();
  ok((await h.txt("#sheet-title")) === "اختبرني" && (await h.on()) === "page" && (await h.val("qz-uf")) === "77", "nothing memorized: it opens on the page in view");
  await h.tab("mem");
  ok(/لا محفوظ عندك بعد/.test(await h.what()), "«المحفوظ» says there is none: " + (await h.what()));
  await h.p.click("#qz-go"); await h.p.waitForTimeout(400);
  ok(/لا محفوظ عندك بعد/.test(await h.txt("#toast")) && !(await h.p.evaluate(() => document.getElementById("mic").classList.contains("live") || document.getElementById("mic").classList.contains("loading"))), "and asks nothing from it");
  await h.tab("page");
  const q = await h.ask();
  ok(q.page === 77 && q.blind, "the page in view: asked from it (77)");
  await h.close();
}
// (7.52, the owner: «خلي فيه ميزة متقدمة أن أنت تحددها»: how many questions, and how long each)
{
  const h = await open({ "tasmee.hifz": hifz }, 590);
  await h.sheet();
  ok(await h.p.evaluate(() => { const d = document.getElementById("qz-adv"); return !!d && !d.open && d.querySelector("summary").textContent === "متقدمة"; }), "«متقدمة» is folded under the range");
  await h.p.evaluate(() => (document.getElementById("qz-adv").open = true)); await h.p.waitForTimeout(150);
  ok((await h.txt("#qz-n")) === "سؤال مفتوح" && (await h.p.evaluate(() => document.querySelector("#qz-len-row .stepper").classList.contains("off"))), "as it comes: one open question, and no length to set: " + (await h.txt("#qz-n")));
  await h.p.click('[data-qa="n:1"]'); await h.p.click('[data-qa="n:1"]'); await h.p.click('[data-qa="len:1"]'); await h.p.waitForTimeout(150);
  ok((await h.txt("#qz-n")) === "٢" && (await h.txt("#qz-len")) === "ثلاثة أرباع صفحة", "two questions of three quarters of a page: " + (await h.txt("#qz-n")) + " · " + (await h.txt("#qz-len")));
  await h.p.screenshot({ path: "/tmp/quiz752-adv.png" });
  await h.p.click("#qz-go");
  await h.p.waitForFunction(() => document.getElementById("mic").classList.contains("live"), null, { timeout: 90000 }); await h.p.waitForTimeout(600);
  const cue = (await h.txt("#cue"));
  const now = await h.p.evaluate(() => window.quizNow());
  const pg = await h.p.evaluate((k) => { const [s2, a] = k.split(":").map(Number); return [s2, a]; }, now.keys[0]);
  ok(/الاختبار · السؤال ١ من ٢/.test(cue) && now.i === 0 && now.keys.length > 20 && pg[0] >= 67, "the quiz runs as the wird's do: «السؤال ١ من ٢», a stretch of its length from what is memorized: " + cue.slice(0, 60) + " · " + now.keys.length + " words from " + now.keys[0]);
  await h.p.click("#mic"); await h.p.waitForFunction(() => !document.getElementById("mic").classList.contains("live") && !document.getElementById("mic").classList.contains("loading"), null, { timeout: 20000 }); await h.p.waitForTimeout(600);
  await h.p.evaluate(() => { document.querySelectorAll('#ask [data-a="no"], #ask [data-a="yes"]').forEach(() => {}); });
  await h.close();
}
console.log(errs.length ? "PAGE ERRORS:\n" + errs.join("\n") : "no page errors", "·", fails ? fails + " FAILED" : "all passed");
await b.close(); process.exit(fails || errs.length ? 1 : 0);
