import { SegmentedControl, SettingsRow } from "my-you-eye";
import { LIGHTS, setIslandLight, useIslandLightChoice, type Light } from "@/app/islandLightPref";
import { Desc } from "./Desc";
import { LIGHT_ART } from "./hintArt";
import { InfoLabel } from "./InfoLabel";

const LABEL: Record<Light, string> = { off: "Off", still: "Still", breathe: "Breath", beat: "Beat" };
const INFO = "• Still: always the same\n• Breath: slowly brighter and darker\n• Beat: brighter on every beat";
const OPTIONS = LIGHTS.map((value) => ({ value, label: LABEL[value] }));

/** Settings › Display › Island Light. Performance Mode greys it with its choice. */
export function IslandLightRow() {
  const light = useIslandLightChoice();
  return (
    <SettingsRow label={<InfoLabel info={INFO} art={LIGHT_ART}>Island Light</InfoLabel>} description={<Desc>Around the small player</Desc>}>
      <SegmentedControl<Light> fullWidth size="sm" aria-label="Island Light" options={OPTIONS} value={light} onValueChange={setIslandLight} />
    </SettingsRow>
  );
}
