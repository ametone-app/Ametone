// Settings › Display › Surfaces, on this device: how bars, menus and buttons look, and how much darker than needed the
// glass is.
import { create } from "zustand";
import { TV } from "@/app/keys/mode";
import { LOW_MEMORY } from "@/app/lowMemory";

export const SURFACES = ["solid", "frosted", "clear", "tint"] as const;
export type Surface = (typeof SURFACES)[number];
interface SurfacePrefs {
  surface: Surface;
  /** 0: as dark as small text needs. 1: nearly solid. */
  dark: number;
}

const KEY = "ametone.surface";
function read(): SurfacePrefs {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) || "{}") as Partial<SurfacePrefs>;
    return {
      surface: SURFACES.includes(v.surface as Surface) ? (v.surface as Surface) : "frosted",
      dark: typeof v.dark === "number" && v.dark >= 0 && v.dark <= 1 ? v.dark : 0,
    };
  } catch {
    return { surface: "frosted", dark: 0 };
  }
}

export const useSurface = create<SurfacePrefs>(read);
export function setSurface(patch: Partial<SurfacePrefs>) {
  useSurface.setState(patch);
  try {
    localStorage.setItem(KEY, JSON.stringify(useSurface.getState()));
  } catch {
    /* storage refused: lasts this session */
  }
}

/** Light can be bent only where the browser takes an SVG filter for what is behind (Chromium). A TV or a device with little
 *  memory draws it too slowly. */
export const canBend = typeof navigator !== "undefined" && /Chrom(e|ium)\//.test(navigator.userAgent) && !TV && !LOW_MEMORY;

const TOUCH = typeof matchMedia !== "undefined" && matchMedia("(pointer: coarse)").matches;
/** Which looks bend: Clear wherever it can, Tinted on computers only. */
export const bends = (s: Surface) => canBend && (s === "clear" || (s === "tint" && !TOUCH));

/** What is drawn: Clear Glass without bending is Frosted. */
export const drawn = (s: Surface): Surface => (s === "clear" && !canBend ? "frosted" : s);
