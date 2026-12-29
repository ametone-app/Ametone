// The glass of menus, lists, sheets and windows where light bends: a layer behind the content that holds the blur and the
// bent strips. In a part that scrolls by itself the layer stays in place.
export const FLOATS = '.backdrop-blur-ui.bg-surface-elevated:not([data-player]), [role="menu"], [role="listbox"].backdrop-blur-ui, [data-slot="select-content"]';

const SIDES = ["Top", "Right", "Bottom", "Left"] as const;
const layers = new WeakMap<HTMLElement, HTMLElement>();

export const layerOf = (part: HTMLElement) => layers.get(part) ?? part;

/** Give a part its layer, before it is first drawn. */
export function dress(part: HTMLElement) {
  if (layers.has(part)) return;
  const s = getComputedStyle(part), scrolls = /auto|scroll/.test(s.overflowY), layer = document.createElement("div");
  const pad = Object.fromEntries(SIDES.map((k) => [k, parseFloat(s[`padding${k}`]) + parseFloat(s[`border${k}Width`])])) as Record<(typeof SIDES)[number], number>;
  const gap = s.display.includes("flex") ? parseFloat(s.rowGap) || 0 : 0;
  layer.dataset.floatGlass = "";
  layer.ariaHidden = "true";
  layer.style.borderRadius = s.borderRadius;
  layer.style.setProperty("--pane-r", s.borderRadius);
  // The line is the layer's: the part's own border becomes padding, so nothing moves.
  part.style.borderWidth = "0";
  for (const k of SIDES) part.style[`padding${k}`] = `${pad[k]}px`;
  if (s.position === "static") part.style.position = "relative";
  part.dataset.float = "";
  if (scrolls) {
    const hold = document.createElement("div");
    hold.dataset.floatHold = "";
    hold.ariaHidden = "true";
    hold.style.cssText = `bottom:0;margin-top:${-gap}px`;
    layer.style.cssText += `;left:${-pad.Left}px;bottom:${-pad.Bottom}px`;
    hold.append(layer);
    part.append(hold);
    fit(part, layer);
  } else {
    layer.style.inset = "0";
    part.append(layer);
  }
  layers.set(part, layer);
}

/** Its size inside its border, with the fractions of a pixel, whatever scales it at the moment. */
export function sizeOf(part: HTMLElement) {
  const s = getComputedStyle(part), n = (v: string) => parseFloat(v) || 0;
  return { w: n(s.width) - n(s.borderLeftWidth) - n(s.borderRightWidth), h: n(s.height) - n(s.borderTopWidth) - n(s.borderBottomWidth) };
}

function fit(part: HTMLElement, layer: HTMLElement) {
  const { width, height } = getComputedStyle(part); // the whole box: its border is gone, though it may still fade
  layer.style.width = width;
  layer.style.height = height;
}

/** A part that scrolls changed its size. */
export function refit(part: HTMLElement) {
  const layer = layers.get(part);
  if (layer?.parentElement?.dataset.floatHold !== undefined) fit(part, layer!);
}

export function undress(part: HTMLElement) {
  const layer = layers.get(part);
  if (!layer) return;
  (layer.parentElement?.dataset.floatHold !== undefined ? layer.parentElement : layer).remove();
  layers.delete(part);
  delete part.dataset.float;
  for (const k of ["border-width", "position", ...SIDES.map((k) => `padding-${k.toLowerCase()}`)]) part.style.removeProperty(k);
}
