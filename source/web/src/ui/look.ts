// المظهر: the app's look, chosen by its owner: night or day, the shade of each one's background, the app's colour, and
// the order of the bar below. Every choice shows at once (the app behind the sheet, and the sheet itself).
import { settings, saveSettings, DOCK_KEYS, type Accent, type NightBg, type DayBg, type DockKey, type Theme } from "../store";
import { openSheet, applyTheme, undoToast, $ } from "./common";

/** id, name, then what a swatch shows of it: the page, the sheet over it, the writing */
export const NIGHTS: [NightBg, string, string, string, string][] = [
  ["deep", "أخضر داكن", "#0C1211", "#1D2926", "#ECE5D3"], ["black", "أسود", "#000000", "#171A1A", "#E8E4D8"], ["charcoal", "فحمي", "#121314", "#25282B", "#E9E6DE"],
  ["navy", "كحلي", "#0B1220", "#1A2539", "#E6E8F0"], ["brown", "بنّي", "#15100B", "#29211A", "#EFE4D0"], ["slate", "رمادي", "#1C2126", "#2F363D", "#E8EAEC"]];
export const DAYS: [DayBg, string, string, string, string][] = [
  ["cream", "كريمي", "#F7F5EF", "#EFECE4", "#1A2220"], ["white", "أبيض", "#FFFFFF", "#F1F3F4", "#17191B"], ["sepia", "ورقي", "#F4EBD6", "#EADFC6", "#2A2217"],
  ["gray", "رمادي", "#ECEEF0", "#E1E4E8", "#1B1F23"], ["mint", "نعناعي", "#ECF3EE", "#DFEAE2", "#18231D"], ["sky", "سماوي", "#EAF1F8", "#DCE6F1", "#162029"]];
/** id, name, its tone by night, its tone by day */
export const ACCENTS: [Accent, string, string, string][] = [
  ["gold", "ذهبي", "#D6B36A", "#A9812F"], ["green", "زمردي", "#58C9A4", "#128466"], ["teal", "فيروزي", "#56C7D4", "#0C7689"], ["blue", "أزرق", "#7FAEF5", "#2B63BD"],
  ["violet", "بنفسجي", "#B79CF0", "#7350C4"], ["rose", "وردي", "#F093A8", "#BA4565"], ["copper", "نحاسي", "#E8A06A", "#AB5A1C"], ["silver", "فضي", "#C8D0D4", "#5C6973"]];
const DOCK_NAMES: Record<DockKey, string> = { hifzhub: "الأوراد", veil: "إخفاء", pron: "وضع القراءة", listen: "السماع" };
const DOCK_ICONS: Record<DockKey, string> = {
  hifzhub: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5zM12 6.5v13"/>',
  veil: '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="3"/>',
  pron: '<path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/>',
  listen: '<path d="M4 15v-3a8 8 0 0 1 16 0v3"/><rect x="3.5" y="14" width="4" height="6" rx="1.5"/><rect x="16.5" y="14" width="4" height="6" rx="1.5"/>',
};
const isDark = () => document.documentElement.dataset.theme === "dark";

export function lookSheet(back?: () => void) {
  let pick: DockKey | null = null; // (the bar's order: the first of the two buttons tapped)
  const sw = (kind: "nightBg" | "dayBg", list: typeof NIGHTS | typeof DAYS) => `<div class="lk-grid" data-lk="${kind}">${list.map(([v, name, paper, tile, ink]) =>
    `<button type="button" data-v="${v}" class="lk-sw${settings[kind] === v ? " on" : ""}" aria-pressed="${settings[kind] === v}"><span class="lk-pv" style="background:${paper};color:${ink}"><i style="background:${tile}"></i><b>أ ب</b></span><small>${name}</small></button>`).join("")}</div>`;
  const draw = () => {
    const dark = isDark(), y = document.getElementById("sheet-body")?.scrollTop ?? 0;
    const body = openSheet("المظهر", `
      <div class="set col"><span>الوضع<small>تلقائي: يتبع إعداد الجوال</small></span>
        <div class="seg wide" data-lk="theme">${([["auto", "تلقائي"], ["light", "نهاري"], ["dark", "ليلي"]] as [Theme, string][]).map(([v, l]) => `<button type="button" data-v="${v}" class="${settings.theme === v ? "on" : ""}">${l}</button>`).join("")}</div></div>
      <h3>لون التطبيق</h3>
      <p class="note">للأزرار والعناوين والعلامات. لا يتغيّر لون نص المصحف ولا الأخطاء.</p>
      <div class="lk-acc" data-lk="accent">${ACCENTS.map(([v, name, night, day]) => `<button type="button" data-v="${v}" class="${settings.accent === v ? "on" : ""}" aria-pressed="${settings.accent === v}"><i style="background:${dark ? night : day}"></i><small>${name}</small></button>`).join("")}</div>
      <h3>خلفية الليل${dark ? "" : `<em class="lk-tag">تظهر في الوضع الليلي</em>`}</h3>
      ${sw("nightBg", NIGHTS)}
      <h3>خلفية النهار${dark ? `<em class="lk-tag">تظهر في الوضع النهاري</em>` : ""}</h3>
      ${sw("dayBg", DAYS)}
      <h3>ترتيب الشريط السفلي</h3>
      <p class="note" id="lk-dock-note">${pick ? `اضغط الزر الذي يتبادل مكانه مع «${DOCK_NAMES[pick]}».` : "اضغط زرّين ليتبادلا مكانيهما. المايك يبقى في الوسط."}</p>
      <div class="lk-dock" data-lk="dock">${settings.dock.map((k, i) => `${i === 2 ? `<span class="lk-mic" aria-hidden="true"></span>` : ""}<button type="button" data-v="${k}" class="${pick === k ? "on" : ""}"><svg viewBox="0 0 24 24">${DOCK_ICONS[k]}</svg><small>${DOCK_NAMES[k]}</small></button>`).join("")}</div>
      <div class="btns"><button class="btn wide" id="lk-reset" type="button">رجّع المظهر الأصلي</button></div>`, { tall: true, ...(back ? { back } : {}) });
    body.scrollTop = y;
    body.querySelectorAll<HTMLElement>("[data-lk] [data-v]").forEach((b) => (b.onclick = () => {
      const k = b.closest<HTMLElement>("[data-lk]")!.dataset.lk!, v = b.dataset.v!;
      if (k === "dock") {
        const key = v as DockKey;
        if (!pick) pick = key;
        else if (pick === key) pick = null;
        else { const d = [...settings.dock], i = d.indexOf(pick), j = d.indexOf(key); if (i >= 0 && j >= 0) { d[i] = key; d[j] = pick; settings.dock = d; saveSettings(); } pick = null; }
      } else if (k === "theme") settings.theme = v as Theme;
      else if (k === "accent") settings.accent = v as Accent;
      else if (k === "nightBg") settings.nightBg = v as NightBg;
      else if (k === "dayBg") settings.dayBg = v as DayBg;
      if (k !== "dock") saveSettings();
      applyTheme();
      draw();
    }));
    $("lk-reset").onclick = () => {
      const was = { theme: settings.theme, accent: settings.accent, nightBg: settings.nightBg, dayBg: settings.dayBg, dock: [...settings.dock] };
      const same = was.accent === "gold" && was.nightBg === "deep" && was.dayBg === "cream" && was.dock.join() === DOCK_KEYS.join();
      if (same) return;
      Object.assign(settings, { accent: "gold", nightBg: "deep", dayBg: "cream", dock: [...DOCK_KEYS] });
      pick = null; saveSettings(); applyTheme(); draw();
      // (the night or day choice is not part of it: it stays as it is)
      undoToast("رجع المظهر الأصلي", () => { Object.assign(settings, was); saveSettings(); applyTheme(); if ($("sheet-title").textContent === "المظهر") draw(); });
    };
  };
  draw();
}
