import { SettingsRow, Switch } from "my-you-eye";
import { useServerSaveMode } from "@/app/configStore";
import { useStartView } from "@/features/library/startView";
import { setDailyStories, useDailyStories } from "@/features/stats/stories/prefs";
import { Desc } from "./Desc";
import { DeviceNameRow, useDeviceNameInAccount } from "./DeviceNameRow";
import { SEPARATOR_ART, SEPARATOR_INFO } from "./hintArt";
import { InfoLabel } from "./InfoLabel";
import { StartViewPicker } from "./StartViewPicker";
import { SeparatorField, useCanSetSeparator, useSeparatorLock } from "@/features/metadata/SeparatorField";

/** The last row of Settings › Library. */
function DailyStoriesRow() {
  const stories = useDailyStories();
  return (
    <SettingsRow label={<InfoLabel info="Full screen, on the first open of the day. They are always in Stats too.">Daily Stories</InfoLabel>} controlWidth="auto" description={<Desc>On the first open of the day</Desc>}>
      <Switch aria-label="Daily Stories" size="sm" checked={stories} onCheckedChange={setDailyStories} />
    </SettingsRow>
  );
}

/** The first row. */
export function StartViewRow() {
  const library = useServerSaveMode();
  const start = useStartView((s) => s.view);
  if (!library) return null;
  return (
    <SettingsRow label="Library Opens On" description={<Desc>Also where the logo takes you</Desc>}>
      <StartViewPicker value={start} />
    </SettingsRow>
  );
}

/** The last rows of Settings › Library: Tag Separator, this device's name (in Account while sign-in is on), Daily Stories. */
export function LibraryPrefRows() {
  const library = useServerSaveMode();
  const nameInAccount = useDeviceNameInAccount();
  const can = useCanSetSeparator(), lock = useSeparatorLock();
  if (!library) return null;
  return (
    <>
      {can && <SettingsRow
        label={<InfoLabel info={SEPARATOR_INFO} art={SEPARATOR_ART}>Tag Separator</InfoLabel>}
        controlWidth="auto" description={<Desc>{lock ? `Set by ${lock} on the server` : "For the whole library"}</Desc>}
      >
        {/* Up to 5 characters: a small box beside the label at every width. */}
        <div className="w-20" data-short><SeparatorField /></div>
      </SettingsRow>}
      {!nameInAccount && <DeviceNameRow />}
      <DailyStoriesRow />
    </>
  );
}
