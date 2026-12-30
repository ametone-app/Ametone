// The ten Background Sound mixes. Files live in public/ambient (credits there).
// A bed loops for as long as the mix plays; an event (thunder, a single wave, a gust) fires at random times and sides.

/** Bump when any file in public/ambient changes: the app keeps the sounds for good (sw.js), keyed by this. */
export const AMBIENT_VERSION = 3;

export interface MixEvent {
  files: string[];
  /** Seconds between two, chosen at random in [min, max]. */
  min: number;
  max: number;
  level: number;
  /** The file moves across the stereo field itself (a passing car): play it as recorded, not at a random side. */
  moving?: boolean;
}

export type Sound = "rain" | "thunder" | "wind" | "waves" | "fire" | "stream" | "cars";

export interface Mix {
  id: string;
  name: string;
  /** What is heard, shown on its card with a sign each. */
  sounds: [sign: Sound, name: string][];
  /** How heavy it sounds, shown on every card (helps pick one for focus or for sleep). */
  tag: "Light" | "Medium" | "Heavy";
  beds: [file: string, level: number][];
  events: MixEvent[];
}

const SPLASH = ["splash1", "splash2", "splash3", "splash4", "splash5", "splash6", "splash7", "splash8"];
const THUNDER = ["thunder"];

export const MIXES: Mix[] = [
  { id: "night", name: "Rainy Night", tag: "Medium", sounds: [["rain", "Rain"], ["thunder", "Thunder"]],
    beds: [["steady", 0.55], ["distant", 0.7]], events: [{ files: THUNDER, min: 60, max: 120, level: 0.55 }] },
  { id: "window", name: "By the Window", tag: "Light", sounds: [["rain", "Rain on Glass"]],
    beds: [["window", 0.55], ["distant", 0.7]], events: [] },
  { id: "shore", name: "Shore", tag: "Medium", sounds: [["waves", "Waves"]],
    beds: [["waves", 0.9]], events: [{ files: SPLASH, min: 3, max: 8, level: 0.5 }] },
  { id: "sea", name: "Rain at Sea", tag: "Medium", sounds: [["waves", "Waves"], ["rain", "Rain"], ["thunder", "Thunder"]],
    beds: [["waves", 0.75], ["soft", 0.5]], events: [{ files: SPLASH, min: 4, max: 10, level: 0.45 }, { files: THUNDER, min: 90, max: 170, level: 0.45 }] },
  { id: "storm", name: "Night Storm", tag: "Heavy", sounds: [["rain", "Downpour"], ["thunder", "Thunder"]],
    beds: [["night", 0.8], ["downpour", 0.4]], events: [{ files: THUNDER, min: 40, max: 90, level: 0.6 }] },
  { id: "forest", name: "Forest Rain", tag: "Light", sounds: [["rain", "Rain"], ["wind", "Wind"]],
    beds: [["trees", 0.8], ["soft", 0.55], ["distant", 0.3]], events: [{ files: ["gust"], min: 20, max: 45, level: 0.4 }] },
  { id: "cabin", name: "Cabin", tag: "Light", sounds: [["fire", "Fire"], ["rain", "Rain"]],
    beds: [["fire", 0.75], ["window", 0.4], ["distant", 0.55]], events: [] },
  { id: "brook", name: "Brook", tag: "Light", sounds: [["stream", "Stream"], ["rain", "Rain"]],
    beds: [["brook", 0.7], ["soft", 0.45], ["trees", 0.3]], events: [] },
  { id: "coast", name: "Windy Coast", tag: "Heavy", sounds: [["waves", "Waves"], ["wind", "Wind"], ["rain", "Rain"], ["thunder", "Thunder"]],
    beds: [["waves", 0.7], ["trees", 0.55], ["steady", 0.35]],
    events: [{ files: ["gust"], min: 15, max: 35, level: 0.5 }, { files: SPLASH, min: 5, max: 12, level: 0.4 }, { files: THUNDER, min: 120, max: 200, level: 0.4 }] },
  { id: "highway", name: "Rainy Highway", tag: "Medium", sounds: [["cars", "Cars"], ["rain", "Rain"], ["thunder", "Thunder"]],
    beds: [["hum", 0.5], ["soft", 0.55]], // light rain: the tyres carry it
    events: [
      { files: ["car1", "car2", "car3", "car4", "car5", "car6"], min: 3, max: 10, level: 0.7, moving: true },
      { files: THUNDER, min: 120, max: 240, level: 0.35 },
    ] },
];

export const mixById = (id: string | null | undefined) => MIXES.find((m) => m.id === id);
