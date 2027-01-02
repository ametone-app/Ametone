import { CloudRain, ListMusic, Radio, VolumeX, type LucideIcon } from "lucide-react";
import type { SoundKind } from "./prefs";

export const KINDS: { id: SoundKind; name: string; icon: LucideIcon }[] = [
  { id: "radio", name: "Radio", icon: Radio }, { id: "playlist", name: "Playlist", icon: ListMusic },
  { id: "ambience", name: "Ambience", icon: CloudRain }, { id: "none", name: "None", icon: VolumeX },
];
export const KIND_ICON = Object.fromEntries(KINDS.map((k) => [k.id, k.icon])) as Record<SoundKind, LucideIcon>;
