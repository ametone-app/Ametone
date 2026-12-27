import { FieldTrigger, SettingsRow } from "my-you-eye";
import { Picker } from "@/app/Picker";
import { LIGHTS, setIslandLight, useIslandLight, type Light } from "@/app/islandLightPref";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const LABEL: Record<Light, string> = { off: "Off", still: "Still", breathe: "Breathing", gentle: "Gentle Beat", strong: "Strong Beat" };
const INFO =
  "A light around the small player at the bottom, in the Colour chosen above.\n• Still: always the same.\n• Breathing: slowly brighter and darker.\n• Gentle Beat, Strong Beat: brighter on the beats of the song.\nIt stands still when your system asks for less motion. Import and Study keep it still.";
const GROUPS = [{ options: LIGHTS.map((value) => ({ value, label: LABEL[value] })) }];

/** Settings › Display › Island Light. Performance Mode shows Off. */
export function IslandLightRow() {
  const light = useIslandLight();
  return (
    <SettingsRow label={<InfoLabel info={INFO}>Island Light</InfoLabel>} description={<Desc>Around the small player.</Desc>}>
      <Picker groups={GROUPS} value={light} onValueChange={(v) => setIslandLight(v as Light)} searchPlaceholder="Find a light…" align="end">
        <FieldTrigger size="sm" data-wide value={LABEL[light]} aria-label={`Island Light: ${LABEL[light]}`} className="w-full" />
      </Picker>
    </SettingsRow>
  );
}
