import { SegmentedControl, SettingsRow, SettingsSection, Switch } from "my-you-eye";
import { CROSSFADE_CHOICES, setCrossfade, useCrossfade } from "@/features/player/crossfadePrefs";
import { FADES_HIDDEN, prepareCrossfade } from "@/features/player/crossfade";
import { IDLE_CHOICES, setIdleStop, useIdleStop } from "@/features/player/idleStop";
import { setSeparate, useCanSeparate, useSeparate } from "@/features/player/separate";
import { Desc } from "./Desc";
import { CROSSFADE_ART } from "./hintArt";
import { InfoLabel } from "./InfoLabel";
import { KeepPlayingRow } from "./KeepPlayingRow";

const OPTIONS = CROSSFADE_CHOICES.map((s) => ({ value: String(s), label: s ? `${s} s` : "Off" }));
const IDLE = IDLE_CHOICES.map((h) => ({ value: String(h), label: h ? `${h} h` : "Off" }));

const CROSSFADE = `The next song fades in while this one fades out.${FADES_HIDDEN ? "" : "\nWith the screen off, songs follow each other without a fade."}`;
const SEPARATE = "This device plays its own music. Your other devices do not stop it.\n• Good for: a TV or a car, or several people on one account\n• Still shared: playlists, Favorites and stats\n• Control it: choose this device under Play On, on any other device";

/** Settings › Playback: Crossfade as chips, full width under the label on a phone, and Play Separately. */
export function PlaybackSection() {
  const seconds = useCrossfade((s) => s.seconds);
  const separate = useSeparate((s) => s.on);
  const canSeparate = useCanSeparate();
  const hours = useIdleStop((s) => s.hours);
  return (
    <SettingsSection align="center" controlSize="auto" title="Playback" description="This device only">
      <SettingsRow
        label={<InfoLabel info={CROSSFADE} art={CROSSFADE_ART}>Crossfade</InfoLabel>}
        controlWidth="auto"
        description={<Desc>One song fades into the next</Desc>}
      >
        <SegmentedControl
          size="sm" aria-label="Crossfade length" options={OPTIONS} value={String(seconds)}
          onValueChange={(v) => {
            setCrossfade(Number(v));
            if (Number(v)) prepareCrossfade(); // the click lets the audio output open (browsers need one)
          }}
        />
      </SettingsRow>
      <SettingsRow
        label={<InfoLabel info="Any touch, key or headset press starts the count again.">Stop When Idle For</InfoLabel>}
        controlWidth="auto"
        description={<Desc>Then the music fades out</Desc>}
      >
        <SegmentedControl size="sm" aria-label="Stop when idle for" options={IDLE} value={String(hours)} onValueChange={(v) => setIdleStop(Number(v))} />
      </SettingsRow>
      <KeepPlayingRow />
      {canSeparate && (
        <SettingsRow label={<InfoLabel info={SEPARATE}>Standalone</InfoLabel>} controlWidth="auto">
          <Switch aria-label="Standalone" size="sm" checked={separate} onCheckedChange={setSeparate} />
        </SettingsRow>
      )}
    </SettingsSection>
  );
}
