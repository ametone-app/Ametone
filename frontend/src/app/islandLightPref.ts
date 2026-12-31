// Settings › Display › Island Light, on this device: the light around the island, and whether it moves.
import { create } from "zustand";
import { isHidden, useHidden } from "./minimal";

export const LIGHTS = ["off", "still", "breathe", "beat"] as const;
export type Light = (typeof LIGHTS)[number];

const KEY = "ametone.islandLight";
function read(): Light {
  try {
    const v = localStorage.getItem(KEY) as Light;
    return LIGHTS.includes(v) ? v : "beat";
  } catch {
    return "beat";
  }
}

const useSaved = create<{ light: Light }>(() => ({ light: read() }));

/** What was chosen, also while Minimal leaves the light out. */
export const useIslandLightChoice = () => useSaved((s) => s.light);

/** What is drawn: Off while Minimal leaves the light out. */
export function useIslandLight(): Light {
  const out = useHidden("light");
  const light = useSaved((s) => s.light);
  return out ? "off" : light;
}
export const islandLight = (): Light => (isHidden("light") ? "off" : useSaved.getState().light);

export function setIslandLight(light: Light) {
  useSaved.setState({ light });
  try {
    localStorage.setItem(KEY, light);
  } catch {
    /* this visit only */
  }
}
