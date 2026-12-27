// The first sheet after a start hitched: the graphics chip prepared its drawing while the sheet already moved. A sheet of
// the same make is drawn once before, too faint to see (PLY-69).
import { calm } from "./performance";

const AFTER_MS = 1500, RISE_MS = 250;
const FAINT = "0.004"; // one step of 255: drawn, not seen

export function warmSheets() {
  setTimeout(() => {
    if (calm() || document.hidden || document.querySelector("[role=dialog]")) return;
    const box = document.createElement("div");
    box.setAttribute("aria-hidden", "true");
    box.inert = true;
    box.style.cssText = "position:fixed;inset:0;overflow:hidden;pointer-events:none;z-index:var(--z-overlay)";
    box.innerHTML =
      `<div class="bg-bg" style="position:absolute;inset:0;opacity:${FAINT}"></div>` +
      `<div class="backdrop-blur-ui bg-surface-elevated rounded-t-ui-lg border border-border shadow-lg" style="position:absolute;inset:0;overflow:hidden;opacity:${FAINT}">` +
      '<div class="bg-primary" style="position:absolute;inset:-28px;filter:blur(28px)"></div><p class="relative text-fg">Aa</p><span class="relative rounded-ui bg-secondary">Aa</span></div>';
    document.body.append(box);
    const [shade, sheet] = box.children as unknown as [HTMLElement, HTMLElement];
    shade.animate([{ opacity: 0 }, { opacity: FAINT }], RISE_MS);
    sheet.animate([{ transform: "translateY(100%)" }, { transform: "none" }], RISE_MS);
    setTimeout(() => box.remove(), RISE_MS + 50);
  }, AFTER_MS);
}
