import type { ComponentProps } from "react";
import { Button } from "my-you-eye";
import { PlayPauseIcon } from "./PlayIcon";

type Props = Omit<ComponentProps<typeof Button>, "variant" | "shape" | "children" | "size"> & { playing?: boolean; waits?: boolean; size?: "icon" | "icon-lg" };

/** The round Play / Pause of the player, Study, Import's preview, the phone editor and list headers. */
export function RoundPlay({ playing = false, waits, size = "icon-lg", ...rest }: Props) {
  return <Button type="button" variant="secondary" shape="round" size={size} {...rest}><PlayPauseIcon playing={playing} waits={waits} /></Button>;
}
