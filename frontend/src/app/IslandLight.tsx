import { useEffect, useRef } from "react";
import { music, stepMusic } from "@/features/backdrop/music";
import { useReaction } from "@/features/backdrop/prefs";
import { usePlayer } from "@/stores/playerStore";
import { useIslandLight } from "./islandLightPref";
import { lessMotion } from "./minimal";

/** How bright the light is between beats, and what a beat adds at the usual Reaction. */
const REST = 0.5, BEAT = 0.28;
const USUAL = 0.7;
const RISE_S = 0.03; // up to a beat's height; music.jolt fades by itself

/** The light around an island, in the app's Colour. Only its opacity changes. `moves`: the player's, which breathes or goes
 *  with the song; the others keep it still. `slow`: what sounds has no beat to go with, so it breathes instead. */
export function IslandLight({ moves, slow = false }: { moves: boolean; slow?: boolean }) {
  const chosen = useIslandLight(), light = slow && chosen === "beat" ? "breathe" : chosen;
  const playing = usePlayer((s) => s.playing);
  const el = useRef<HTMLSpanElement>(null);
  const reaction = useReaction();
  const beat = moves && playing && reaction > 0 && light === "beat";
  useEffect(() => {
    if (!beat || lessMotion()) return;
    let raf = 0, last = performance.now(), at = 0, drawn = -1;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000), to = Math.max(music.jolt.low, music.jolt.mid * 0.5);
      last = now;
      stepMusic();
      at = to > at ? at + (to - at) * (1 - Math.exp(-dt / RISE_S)) : to;
      const o = Math.round(Math.min(1, REST + (BEAT * at * reaction) / USUAL) * 100) / 100;
      if (o !== drawn && el.current) el.current.style.opacity = String((drawn = o));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    const span = el.current;
    return () => {
      cancelAnimationFrame(raf);
      if (span) span.style.opacity = "";
    };
  }, [beat, reaction]);
  if (light === "off") return null;
  return <span ref={el} aria-hidden className="island-light" data-light={moves ? light : "still"} />;
}
