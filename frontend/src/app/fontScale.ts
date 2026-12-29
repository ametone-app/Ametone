// The Android app passes the phone's Font Size, applied as my-you-eye's --scale, so text, gaps and boxes grow together.
// Media queries use the initial font size, so the phone layout stays. Not set anywhere else.
const app = window as { ametoneFontScale?: number; ametoneScaled?: (scale: number) => void };

function apply(scale: number | undefined) {
  if (typeof scale !== "number" || !Number.isFinite(scale) || scale <= 0) return;
  if (scale === 1) document.documentElement.style.removeProperty("--scale");
  else document.documentElement.style.setProperty("--scale", String(Math.min(2, Math.max(0.8, scale))));
}

apply(app.ametoneFontScale);
app.ametoneScaled = apply; // changed while the app is open
