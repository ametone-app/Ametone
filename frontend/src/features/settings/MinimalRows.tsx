import { Eye, EyeOff } from "lucide-react";
import { Button, SegmentedControl, SettingsRow } from "my-you-eye";
import { PARTS, setMinimal, useMinimal, type Mode, type Part } from "@/app/minimal";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const MODES: { value: Mode; label: string }[] = [{ value: "off", label: "Off" }, { value: "full", label: "Full" }, { value: "custom", label: "Custom" }];
const SAYS: Record<Mode, string> = { off: "Less on the screen, faster on slow devices", full: "Only what you need to play", custom: "What is lit is shown" };
const INFO = "What it turns off leaves this page too, and comes back as you set it.\n• Full: leaves out all it can\n• Custom: you pick the parts\n• Animations: sliding, opening and the moving bars\n• Numbers: lengths, counts and time left";

/** Settings › Display › Minimal: Off, Full or Custom, whose parts are switches in groups. */
export function MinimalRows() {
  const { mode, hidden } = useMinimal();
  const flip = (part: Part) => setMinimal({ hidden: hidden.includes(part) ? hidden.filter((p) => p !== part) : [...hidden, part] });
  return (
    <div>
      <SettingsRow label={<InfoLabel info={INFO}>Minimal</InfoLabel>} description={<Desc>{SAYS[mode]}</Desc>}>
        <SegmentedControl<Mode> fullWidth size="sm" aria-label="Minimal" options={MODES} value={mode} onValueChange={(to) => setMinimal({ mode: to })} />
      </SettingsRow>
      {mode === "custom" && PARTS.map(({ group, parts }) => (
        <div key={group} role="group" aria-label={group} className="pb-4">
          <div className="mb-1.5 text-sm text-muted">{group}</div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {parts.map(({ part, label }) => {
              const on = !hidden.includes(part);
              return (
                <Button
                  key={part} size="sm" variant="dashed" pressedVariant="secondary" className="w-full justify-start" pressed={on} onPressedChange={() => flip(part)}
                  icon={on ? <Eye aria-hidden className="text-primary" /> : <EyeOff aria-hidden />}
                >
                  {label}
                </Button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
