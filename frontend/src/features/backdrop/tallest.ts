// The window with a phone browser's address bar away: every background has this size, so it stands still while the bar
// comes and goes (VIS-53). In the apps and on a computer it is the window itself.
let probe: HTMLElement | null = null;

/** Width and height in CSS pixels. */
export function tallest(): readonly [number, number] {
  if (!probe) {
    probe = document.createElement("div");
    probe.style.cssText = "position:fixed;top:0;left:0;width:0;height:100lvh;visibility:hidden;pointer-events:none";
    probe.ariaHidden = "true";
    document.body.append(probe);
  }
  return [innerWidth, Math.max(probe.offsetHeight, innerHeight)];
}

/** Calls `on` when that size changed; not for an address bar that hides. */
export function onTallest(on: (w: number, h: number) => void): () => void {
  let [w, h] = tallest(), k = devicePixelRatio;
  const look = () => {
    const [nw, nh] = tallest();
    if (nw === w && nh === h && k === devicePixelRatio) return;
    k = devicePixelRatio;
    on((w = nw), (h = nh));
  };
  addEventListener("resize", look);
  return () => removeEventListener("resize", look);
}
