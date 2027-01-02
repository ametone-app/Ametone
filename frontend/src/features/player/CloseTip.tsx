// The name and tooltip of a button that closes the player: it says when that also clears songs queued (PLY-17).
import type { ReactElement } from "react";
import { Tooltip } from "my-you-eye";
import { usePlayer } from "@/stores/playerStore";

/** `plain`: what closes is not the player, so the queue stays. */
export function CloseTip({ children, plain }: { children: (name: string) => ReactElement; plain?: boolean }) {
  const name = usePlayer((s) => (s.queue.length && !plain ? "Stop and Clear Queue" : "Close Player"));
  return <Tooltip content={name}>{children(name)}</Tooltip>;
}
