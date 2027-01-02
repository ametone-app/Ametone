import { Pause, Play } from "lucide-react";
import { Spinner } from "my-you-eye";

/** The filled Play, moved right by 4 % of its size: a triangle's weight is left of its box's middle. */
export function PlayIcon() {
  return <Play aria-hidden className="translate-x-[4%] fill-current" />;
}

/** What every Play button shows: Play, Pause while it plays, a spinner while it `waits`. */
export function PlayPauseIcon({ playing, waits }: { playing: boolean; waits?: boolean }) {
  if (waits) return <Spinner size="sm" aria-hidden />;
  return playing ? <Pause aria-hidden className="fill-current" /> : <PlayIcon />;
}
