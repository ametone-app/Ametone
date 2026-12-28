// The name and tooltip of a button that closes the player: it says when that also clears songs queued (PLY-17).
import type { ReactElement } from "react";
import { Tooltip } from "my-you-eye";
import { usePlayer } from "@/stores/playerStore";

export function CloseTip({ children }: { children: (name: string) => ReactElement }) {
  const name = usePlayer((s) => (s.queue.length ? "Stop and Clear Queue" : "Close Player"));
  return <Tooltip content={name}>{children(name)}</Tooltip>;
}
