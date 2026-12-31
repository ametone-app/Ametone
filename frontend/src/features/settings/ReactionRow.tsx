import { SettingsRow, Slider } from "my-you-eye";
import { useIslandLight } from "@/app/islandLightPref";
import { useHidden } from "@/app/minimal";
import { looksMove } from "@/features/backdrop/needsMusic";
import { setReaction, useBackdrop, useReaction } from "@/features/backdrop/prefs";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const INFO = "Moves the background, and Island Light when it is on Beat.";
const pct = (v: number) => `${Math.round(v * 100)}%`;

/** Settings › Display › Reaction: one for every look and the island's light; shown while one of them moves with the music. */
export function ReactionRow() {
  const look = useBackdrop((s) => s.look);
  const light = useIslandLight(), out = useHidden("background");
  const value = useReaction();
  if ((out || !looksMove(look)) && light !== "beat") return null;
  return (
    <SettingsRow label={<InfoLabel info={INFO}>Reaction</InfoLabel>} description={<Desc>How much things move with the music</Desc>}>
      <Slider size="sm" snap="release" aria-label="Reaction" min={0} max={1} step={0.05} value={value} formatValue={pct} onValueChange={setReaction} />
    </SettingsRow>
  );
}
