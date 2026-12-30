// How dark glass must be so that its quietest text reads at 4.5:1 over what is behind it.
const srgb = (l: number) => (l <= 0.0031308 ? l * 12.92 : 1.055 * l ** (1 / 2.4) - 0.055);

/** The glass's own colour as sRGB grey, and the luminance of its quietest text (--color-muted in glass.css). */
const TINT = 0.09;
const TEXT = 0.52;
/** Switch rows and fields on the glass are a film of light (glass-parts.css), which their text has to bear too. */
const FILM = 0.07;
const DARKEST = (srgb((TEXT + 0.05) / 4.6 - 0.05) - FILM) / (1 - FILM);

/** The tint's opacity over something as bright as `behind` (luminance, 0-1). */
export function opacityFor(behind: number): number {
  const b = srgb(Math.max(0, Math.min(1, behind)));
  return b <= DARKEST ? 0 : Math.min(0.95, (b - DARKEST) / (b - TINT));
}

/** With Glass Darkness on top: 0 leaves it, 1 is nearly solid. */
export const darker = (opacity: number, dark: number) => opacity + (0.96 - opacity) * dark;

/** Behind bent glass: how much of its light the page's background keeps, so small text on the glass reads at 4.5:1;
 *  over a bright picture also on a film of light. */
export const calm = (behind: number) => Math.min(1, (behind > 0.3 ? 0.36 : 0.44) / srgb(Math.max(0.001, Math.min(1, behind))));
