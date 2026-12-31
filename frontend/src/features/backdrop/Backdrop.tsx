import { useEffect, useMemo, useRef, useSyncExternalStore } from "react";
import { useHidden } from "@/app/minimal";
import { ripplesOn, useRain, type RainLevel } from "@/app/rain";
import { startIdle, useIdle } from "@/util/idle";
import { useBackdrop, type BackdropPrefs } from "./prefs";
import { useBackdropLoop } from "./useBackdropLoop";
import { ImageLayer } from "./ImageLayer";
import { grain } from "./grain";

/** Streaks per rain level: Drizzle about half of Steady; ripples land at a matching rate. */
const COUNT = { off: 0, drizzle: 22, steady: 44 } as const;
const RIPPLES_PER_SECOND = { off: 0, drizzle: 2, steady: 4 } as const;

const reduceQuery = typeof window !== "undefined" ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
const useMotion = () =>
  useSyncExternalStore(
    (cb) => (reduceQuery?.addEventListener("change", cb), () => reduceQuery?.removeEventListener("change", cb)),
    () => !reduceQuery?.matches,
  );

/** The look behind the page (Fog, Aurora, Fireflies, Beams, Waves, Bars or your image), in one fixed layer, with rain and
 *  ripples in one above it. It rests while the page is hidden or idle, and is still under "reduce motion". */
export function Backdrop() {
  const prefs = useBackdrop(), rain = useRain();
  const out = useHidden("background");
  useEffect(startIdle, []);
  return out || (prefs.look === "none" && rain === "off") ? null : <Layers prefs={prefs} rain={rain} />;
}

/** Only while something is drawn, so nothing works for an empty background. */
function Layers({ prefs, rain }: { prefs: BackdropPrefs; rain: RainLevel }) {
  const motion = useMotion();
  const awake = useIdle((s) => s.awake);
  const root = useRef<HTMLDivElement>(null);
  const sky = useRef<HTMLCanvasElement>(null);
  const pattern = useRef<HTMLCanvasElement>(null);
  const weather = useRef<HTMLCanvasElement>(null);
  const rings = ripplesOn(rain, prefs.ripples) && motion ? RIPPLES_PER_SECOND[rain] : 0;
  const streaks = motion ? COUNT[rain] : 0;
  const drops = useMemo(() => ({ streaks, rings }), [streaks, rings]);
  useBackdropLoop({ root, pattern, sky, weather }, prefs, drops, motion);
  const look = prefs.look;
  const rest = awake ? "" : " is-resting";
  return (
    <>
    <div ref={root} aria-hidden className={`backdrop${rest}`}>
      {look === "image" && <ImageLayer />}
      {look === "aurora" && <canvas ref={sky} key="sky" className="backdrop-pattern" />}
      {(look === "fog" || look === "fireflies" || look === "motes" || look === "waves" || look === "bars") && (
        <canvas ref={pattern} key={look === "waves" ? `waves-${prefs.waves}` : look} className="backdrop-pattern" />
      )}
      {look !== "none" && look !== "image" && <div className="fog-grain" style={{ backgroundImage: grain() }} />}
    </div>
    {/* Apart from the look: a part of your own picture lies between the two (backdrop/ink.ts). */}
    {(streaks > 0 || rings > 0) && <div aria-hidden className={`backdrop is-weather${rest}`}><canvas ref={weather} /></div>}
    </>
  );
}
