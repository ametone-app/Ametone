import { SegmentedControl, SettingsRow } from "my-you-eye";
import { LIGHTS, setIslandLight, useIslandLightChoice, type Light } from "@/app/islandLightPref";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const LABEL: Record<Light, string> = { off: "Off", still: "Still", breathe: "Breath", beat: "Beat" };
const INFO =
  "A light around the small player at the bottom, in the Colour chosen above.\n• Still: always the same.\n• Breath: slowly brighter and darker.\n• Beat: brighter on the beats of the song. Reaction, below, sets how much.\nIt stands still when your system asks for less motion. Import and Study keep it still.";
const OPTIONS = LIGHTS.map((value) => ({ value, label: LABEL[value] }));

/** Settings › Display › Island Light. Performance Mode greys it with its choice. */
export function IslandLightRow() {
  const light = useIslandLightChoice();
  return (
    <SettingsRow label={<InfoLabel info={INFO}>Island Light</InfoLabel>} description={<Desc>Around the small player.</Desc>}>
      <SegmentedControl<Light> fullWidth size="sm" aria-label="Island Light" options={OPTIONS} value={light} onValueChange={setIslandLight} />
    </SettingsRow>
  );
}
