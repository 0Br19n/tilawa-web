// تلاوة: the screen is split by part in ./ui; each part's init() runs here in the order the parts had when this was one file.
(window as unknown as { __read?: boolean }).__read = true; // (index.html: this script was read, the browser is not too old)
import { init as init_common } from "./ui/common";
import { init as init_scrub } from "./ui/scrub";
import { init as init_veil } from "./ui/veil";
import { init as init_mode } from "./ui/mode";
import { init as init_live } from "./ui/live";
import { init as init_widget } from "./ui/widget";
import { init as init_thabit } from "./ui/thabit";
import { init as init_exam } from "./ui/exam";
import { init as init_shared } from "./ui/shared";
import { init as init_web } from "./ui/web";
import { init as init_backup } from "./ui/backup";
import { init as init_player } from "./ui/player";
import { init as init_lazy } from "./ui/lazy";
import { init as init_lock } from "./ui/lock";
import { S, $, sheetBack, closeSheet, esc } from "./ui/common";
import { live, stopLive, starting, micUI } from "./ui/live";
import { player, boot } from "./ui/app";
import { trialRec } from "./ui/diag";

// (a weak phone: few cores or little memory. The look is the same but for the costliest effects: the blur behind the
// bar below, redrawn at every frame of a page turning under it, and the slow fade of each word as it is recited)
{
  const n = navigator as Navigator & { deviceMemory?: number };
  if ((n.hardwareConcurrency || 8) <= 4 || (n.deviceMemory ?? 8) <= 4 || localStorage.getItem("tasmee.lite") === "1") document.body.classList.add("lite");
}
init_common();
trialRec();
init_scrub();
init_veil();
init_mode();
init_live();
init_widget();
init_thabit();
init_exam();
init_shared();
init_web();
init_backup();
init_player();
init_lazy();
init_lock();

// ---------- Android back ----------
(window as unknown as { onBack: () => boolean }).onBack = () => {
  if (S.pickCancel) { S.pickCancel(); return true; } // («أضف خطأ»: back to the window of mistakes, nowhere else)
  if (S.askClose) { S.askClose(false); return true; }
  if (S.sheetStep && !$("sheet").hidden && S.sheetStep()) return true;
  if (sheetBack && !$("sheet").hidden) { sheetBack(); return true; }
  if (closeSheet()) return true;
  if (live) { stopLive(); return true; }
  if (starting) { S.cancelStart = true; micUI("idle"); return true; }
  if (player.id) { player.stop(); return true; }
  return false;
};
boot().catch((e) => {
  const sp = document.getElementById("splash");
  if (!sp) return console.error(e);
  // the first opening needs the mushaf's data from the network (the web version); afterwards it is on the device
  sp.innerHTML = `<div style="padding:24px;text-align:center;font-family:Plex,system-ui,sans-serif">
    <p style="color:var(--carmine);font-size:16px;margin:0 0 6px">تعذّر فتح المصحف</p>
    <p style="color:var(--soft);font-size:13.5px;margin:0 0 16px">${navigator.onLine === false ? "لا يوجد اتصال بالإنترنت، والفتح الأول يحتاجه." : "تأكد من الاتصال بالإنترنت ثم أعد المحاولة."}</p>
    <button class="btn primary" id="boot-retry">أعد المحاولة</button>
    <p style="color:var(--soft);font-size:11px;margin:18px 0 0;direction:ltr;opacity:.7">${esc(String((e as Error)?.message ?? e)).slice(0, 160)}</p></div>`;
  document.getElementById("boot-retry")!.onclick = () => location.reload();
});
