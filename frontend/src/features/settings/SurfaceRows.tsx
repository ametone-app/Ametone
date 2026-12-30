import { SegmentedControl, SettingsRow, Slider } from "my-you-eye";
import { canBend, setSurface, useSurface, type Surface } from "@/features/surface/prefs";
import { Desc } from "./Desc";
import { SURFACE_ART } from "./hintArt";
import { InfoLabel } from "./InfoLabel";

const INFO = "• Solid: hides what is behind\n• Frosted: blurs it\n• Tinted: glass in your colour\n• Clear: bends it, needs a fast device";
const OPTIONS = [
  { value: "solid", label: "Solid" }, { value: "frosted", label: "Frosted" },
  { value: "tint", label: "Tinted" }, { value: "clear", label: "Clear", disabled: !canBend },
] satisfies { value: Surface; label: string; disabled?: boolean }[];

/** Settings › Display › Surfaces: Solid, Frosted, Tinted or Clear, and how dark the glass is. */
export function SurfaceRows() {
  const { surface, dark } = useSurface();
  return (
    <>
      <SettingsRow label={<InfoLabel info={INFO} art={SURFACE_ART}>Surfaces</InfoLabel>} description={<Desc>How bars, menus and buttons look</Desc>}>
        <SegmentedControl<Surface> fullWidth size="sm" aria-label="Surfaces" options={OPTIONS} value={surface} onValueChange={(s) => setSurface({ surface: s })} />
      </SettingsRow>
      {surface !== "solid" && (
        <SettingsRow label="Glass Darkness" description={<Desc>It is always dark enough to read</Desc>}>
          <Slider size="sm" snap="release" aria-label="Glass darkness" min={0} max={1} step={0.05} value={dark} formatValue={(v) => `${Math.round(v * 100)}%`} onValueChange={(d) => setSurface({ dark: d })} />
        </SettingsRow>
      )}
    </>
  );
}
