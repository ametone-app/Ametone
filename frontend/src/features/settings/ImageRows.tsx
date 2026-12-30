import { useRef, useState } from "react";
import { ImagePlus, Move, Trash2 } from "lucide-react";
import { Button, SegmentedControl, SettingsRow, Slider } from "my-you-eye";
import { toastFail } from "@/app/toastFail";
import { removeDeviceImage, setDeviceImage, useImageInfo } from "@/features/backdrop/deviceImage";
import { setImagePrefs, useBackdrop, type ImageFit, type Reading } from "@/features/backdrop/prefs";
import { AdjustImage } from "./AdjustImage";
import { Desc } from "./Desc";
import { InfoLabel } from "./InfoLabel";

const FIT_OPTIONS = [{ value: "fill", label: "Fill" }, { value: "fit", label: "Whole Image" }] as const satisfies readonly { value: ImageFit; label: string }[];
const READ_OPTIONS = [{ value: "sections", label: "Sections" }, { value: "highlights", label: "Highlights" }] as const satisfies readonly { value: Reading; label: string }[];
const pct = (v: number) => `${Math.round(v * 100)}%`;

const FIT_INFO = "• Fill: covers the whole screen. Adjust picks which part you see.\n• Whole Image: shows all of the picture.";
const READ_INFO =
  "Keeps text easy to read on your picture.\n• Sections: text is dark on light parts and light on dark parts. The picture keeps its brightness.\n• Highlights: text is always light. Bright parts of the picture get darker.";

/** Settings › Display, when Your Image is the background. */
export function ImageRows() {
  const p = useBackdrop((s) => s.image);
  const data = useImageInfo();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const choose = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      await setDeviceImage(file);
    } catch (e) {
      toastFail("Could not use that picture", "Background image failed", e);
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <SettingsRow controlSize="wide" label="Image" description={<Desc>Kept on this device.</Desc>}>
        {/* Two equal halves the width of the controls below. */}
        <div className="grid grid-cols-2 gap-2">
          <Button variant="secondary" size="sm" className={data.has ? "w-full" : "col-span-2 w-full"} loading={busy} onClick={() => input.current?.click()}><ImagePlus aria-hidden /> {data.has ? "Change" : "Choose Image"}</Button>
          {data.has && (
            <Button variant="secondary" size="sm" className="w-full" onClick={() => void removeDeviceImage()}><Trash2 aria-hidden /> Remove</Button>
          )}
          <input ref={input} type="file" accept="image/*" hidden onChange={(e) => { void choose(e.target.files?.[0]); e.target.value = ""; }} />
        </div>
      </SettingsRow>
      {data.has && (
        <>
          <SettingsRow label={<InfoLabel info={FIT_INFO}>Fit</InfoLabel>} description={<Desc>How it covers the screen.</Desc>}>
            <SegmentedControl<ImageFit> fullWidth size="sm" aria-label="Fit" options={FIT_OPTIONS} value={p.fit} onValueChange={(fit) => setImagePrefs({ fit })} />
          </SettingsRow>
          {p.fit === "fill" && (
            <SettingsRow controlSize="wide" label="Position" description={<Desc>{p.zoom > 1.01 || p.zoom < 0.99 ? `Zoomed ${p.zoom > 1 ? p.zoom.toFixed(1) : p.zoom.toFixed(2)}×.` : "The part of the image in view."}</Desc>}>
              <Button variant="secondary" size="sm" className="w-full" onClick={() => setAdjusting(true)}><Move aria-hidden /> Adjust…</Button>
            </SettingsRow>
          )}
          {adjusting && <AdjustImage info={data} onClose={() => setAdjusting(false)} />}
          <SettingsRow label="Blur" description={<Desc>Softens the picture.</Desc>}>
            <Slider size="sm" snap="release" aria-label="Blur" min={0} max={40} step={2} value={p.blur} onValueCommit={(blur) => setImagePrefs({ blur })} />
          </SettingsRow>
          <SettingsRow label="Dim" description={<Desc>Darkens the whole picture.</Desc>}>
            <Slider size="sm" snap="release" aria-label="Dim" min={0} max={0.9} step={0.05} value={p.shade} formatValue={pct} onValueChange={(shade) => setImagePrefs({ shade })} />
          </SettingsRow>
          <SettingsRow label={<InfoLabel info={READ_INFO}>Readability</InfoLabel>} description={<Desc>How text stands out from the picture.</Desc>}>
            <SegmentedControl<Reading> fullWidth size="sm" aria-label="Readability" options={READ_OPTIONS} value={p.reading} onValueChange={(reading) => setImagePrefs({ reading })} />
          </SettingsRow>
        </>
      )}
    </>
  );
}
