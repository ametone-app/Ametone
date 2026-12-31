// Whether anything on the page moves with the music: only then is a song's analysis asked for.
import { islandLight } from "@/app/islandLightPref";
import { isHidden } from "@/app/minimal";
import { useBackdrop, type BackdropPrefs } from "./prefs";

/** A look that goes with the music; your own picture and an empty background do not. */
export const looksMove = (look: BackdropPrefs["look"]) => look !== "none" && look !== "image";

/** The logo's bars, the island's light on Beat, or the background. */
export const needsMusic = () => !isHidden("motion") || islandLight() === "beat" || (!isHidden("background") && looksMove(useBackdrop.getState().look));
