import { usePageShown } from "@/app/pageShown";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Input, SegmentedControl, SettingsRow, SettingsSection, Switch } from "my-you-eye";
import { confirm } from "@/app/confirm";
import { useConfig } from "@/app/configStore";
import { phonePlugin } from "@/api/local/native";
import { toastInfo } from "@/app/toast";
import { useFilesHere, useKeepAvailable, setBudget } from "@/features/offline/keep";
import { useOfflinePrefs, type OfflinePrefs } from "@/features/offline/prefs";
import { useOffline } from "@/features/offline/store";
import { clearDeviceCache } from "./deviceCache";
import { Desc } from "./Desc";
import { fmtBytes } from "./format";
import { KeptList } from "./KeptList";
import { OfflineMeter } from "./OfflineMeter";
import { InfoLabel } from "./InfoLabel";

const QUALITY = [
  { value: "original" as const, label: "Original" },
  { value: "compact" as const, label: "Compact" },
];
const STREAMING = [
  { value: "original" as const, label: "Original" },
  { value: "compact-on-data" as const, label: "Compact on Data" },
  { value: "compact" as const, label: "Compact" },
];
const NETWORK = [
  { value: "wifi" as const, label: "Wi-Fi Only" },
  { value: "any" as const, label: "Any Network" },
];

/** Storage & Offline for this browser (Settings rework): usage, the device's choices, and what it keeps. */
export function StorageSection() {
  const available = useKeepAvailable();
  const here = useFilesHere();
  const prefs = useOfflinePrefs();
  const usage = useOffline((s) => s.usage);
  const missing = useOffline((s) => s.missingBytes);
  const compact = !!useConfig((s) => s.config?.compact);
  const shown = usePageShown();
  // An older app has no freeSpace: its call fails, and no number shows.
  const phoneFree = useQuery({
    queryKey: ["device", "free-space"],
    queryFn: async () => (await phonePlugin()?.freeSpace?.().catch(() => null))?.bytes ?? null,
    enabled: shown,
    refetchInterval: 30_000,
  });
  if (here) {
    return (
      <SettingsSection align="center" controlSize="auto" title="Storage & Offline" description="This device only">
        <SettingsRow label="Offline Playback" description={<Desc>Your music is on this device already</Desc>}>
          <span className="text-sm text-muted">Always</span>
        </SettingsRow>
      </SettingsSection>
    );
  }
  if (!available) {
    return (
      <SettingsSection align="center" controlSize="auto" title="Storage & Offline" description="This device only">
        <SettingsRow controlWidth="auto" label={<InfoLabel info="Your browser stores music only for addresses that start with https. Playing at home works without it.">Downloads</InfoLabel>} description={<Desc>Music plays from the server as usual. Downloading needs Ametone on HTTPS.</Desc>}>
          <span className="text-sm text-muted">Not Available Here</span>
        </SettingsRow>
      </SettingsSection>
    );
  }
  const used = usage.kept + usage.auto;

  const removeAll = async () => {
    const ok = await confirm({
      title: "Clear this device?",
      description: `Frees ${fmtBytes(used)}. All downloads go and Smart Downloads turns off. The music stays in your library.`,
      confirmLabel: "Clear",
      destructive: true,
    });
    if (!ok) return;
    await clearDeviceCache();
    toastInfo("Cleared this device", "Smart Downloads is off.");
  };

  return (
    <SettingsSection
      align="center" controlSize="auto" title="Storage & Offline" description="This device only" actionsInline
      actions={<Button variant="secondary" size="sm" disabled={used === 0} onClick={() => void removeAll()}>Clear</Button>}
    >
      <div className="flex min-w-0 flex-col">
        <OfflineMeter kept={usage.kept} auto={usage.auto} waiting={missing} budget={prefs.budgetGb * 1024 ** 3} phoneFree={phoneFree.data ?? null} />
      </div>
      <SettingsRow label="Download Budget" controlWidth="auto" description={<Desc>Space for music on this device</Desc>}>
        <BudgetInput value={prefs.budgetGb} onChange={(gb) => void setBudget(gb)} />
      </SettingsRow>
      <SettingsRow label="Download Quality" controlWidth="auto" description={<Desc>{compact ? "For everything on this device" : "Compact needs ffmpeg with Opus on the server"}</Desc>}>
        <Choice value={prefs.offlineQuality} options={QUALITY} label="Download quality" disabled={!compact} onChange={(offlineQuality) => prefs.set({ offlineQuality })} />
      </SettingsRow>
      <SettingsRow label="Streaming Quality" controlWidth="auto" description={<Desc>For tracks not on this device</Desc>}>
        <Choice value={prefs.streamingQuality} options={STREAMING} label="Streaming quality" disabled={!compact} onChange={(streamingQuality) => prefs.set({ streamingQuality })} />
      </SettingsRow>
      <SettingsRow label="Download On" controlWidth="auto" description={<Desc>Phones only</Desc>}>
        <Choice value={prefs.downloadOn} options={NETWORK} label="Download on" onChange={(downloadOn) => prefs.set({ downloadOn })} />
      </SettingsRow>
      <SettingsRow label={<InfoLabel info={"• Downloads: you pick songs and lists\n• Smart Downloads: Ametone fills the rest"}>Smart Downloads</InfoLabel>} controlWidth="auto" description={<Desc>Favorites, most played, then recent</Desc>}>
        <Switch aria-label="Smart Downloads" size="sm" checked={prefs.autoCopies} onCheckedChange={(autoCopies) => prefs.set({ autoCopies, autoCopiesChosen: true })} />
      </SettingsRow>
      <KeptList />
    </SettingsSection>
  );
}

function Choice<T extends string>({ value, options, label, disabled, onChange }: {
  value: T; options: { value: T; label: string }[]; label: string; disabled?: boolean; onChange: (v: T) => void;
}) {
  return <SegmentedControl<T> size="sm" scrollable aria-label={label} options={options} value={value} onValueChange={disabled ? undefined : onChange} />;
}

function BudgetInput({ value, onChange }: { value: OfflinePrefs["budgetGb"]; onChange: (v: number) => void }) {
  const [draft, setDraft] = useState<string | null>(null);
  const commit = () => {
    if (draft === null) return;
    const v = Number(draft);
    if (draft.trim() !== "" && Number.isFinite(v) && v >= 0 && v <= 4096) onChange(v);
    setDraft(null);
  };
  const field = (
    <Input
      size="sm" type="number" inputMode="decimal" min={0} step={1} aria-label="Download budget in GB"
      value={draft ?? String(value)} trailing={<span className="text-xs text-muted">GB</span>}
      onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      // Kept from the question that may open: the same press would answer it.
      onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); commit(); } }}
    />
  );
  return <div className="w-28">{field}</div>;
}
