// Settings › Display › Island Light, on this device: the light around the island, and whether it moves.
import { create } from "zustand";
import { usePerformance } from "./performance";

export const LIGHTS = ["off", "still", "breathe", "gentle", "strong"] as const;
export type Light = (typeof LIGHTS)[number];

const KEY = "ametone.islandLight";
function read(): Light {
  try {
    const v = localStorage.getItem(KEY) as Light;
    return LIGHTS.includes(v) ? v : "gentle";
  } catch {
    return "gentle";
  }
}

const useSaved = create<{ light: Light }>(() => ({ light: read() }));

/** What is drawn: Off while Performance Mode is on, the choice stays saved. */
export function useIslandLight(): Light {
  const plain = usePerformance((s) => s.on);
  const light = useSaved((s) => s.light);
  return plain ? "off" : light;
}

export function setIslandLight(light: Light) {
  useSaved.setState({ light });
  try {
    localStorage.setItem(KEY, light);
  } catch {
    /* this visit only */
  }
}
