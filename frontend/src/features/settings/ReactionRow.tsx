import { SettingsRow, Slider } from "my-you-eye";
import { useIslandLightChoice } from "@/app/islandLightPref";
import { setReaction, useBackdrop, useReaction } from "@/features/backdrop/prefs";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const INFO =
  "One setting for both, while a song plays:\n• Background: how much it moves with the music.\n• Island Light: how much brighter it gets on the beats, when it is set to Beat.\nAt 0 % neither reacts.";
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Settings › Display › Reaction: one for every look and the island's light; greyed while neither moves with the music. */
export function ReactionRow() {
  const look = useBackdrop((s) => s.look);
  const light = useIslandLightChoice();
  const none = (look === "none" || look === "image") && light !== "beat";
  return (
    <SettingsRow label={<InfoLabel info={INFO}>Reaction</InfoLabel>} description={<Desc>How strongly the background and Island Light react to the music.</Desc>}>
      <Slider size="sm" snap="release" className={none ? "opacity-50" : ""} aria-label="Reaction" min={0} max={1} step={0.05} value={useReaction()} disabled={none} formatValue={pct} onValueChange={setReaction} />
    </SettingsRow>
  );
}
