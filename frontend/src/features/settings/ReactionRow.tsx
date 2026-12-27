import { SettingsRow, Slider } from "my-you-eye";
import { useIslandLight } from "@/app/islandLightPref";
import { setReaction, useBackdrop, useReaction } from "@/features/backdrop/prefs";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const INFO = "How strongly the background and the light around the small player move with the music while a track plays. Off at 0. The light needs Gentle Beat or Strong Beat.";
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Settings › Display › Reaction: one for every look and the island's light; greyed while neither moves with the music. */
export function ReactionRow() {
  const look = useBackdrop((s) => s.look);
  const light = useIslandLight();
  const none = (look === "none" || look === "image") && light !== "gentle" && light !== "strong";
  return (
    <SettingsRow label={<InfoLabel info={INFO}>Reaction</InfoLabel>} description={<Desc>To the music.</Desc>}>
      <Slider size="sm" snap="release" className={none ? "opacity-50" : ""} aria-label="Reaction" min={0} max={1} step={0.05} value={useReaction()} disabled={none} formatValue={pct} onValueChange={setReaction} />
    </SettingsRow>
  );
}
