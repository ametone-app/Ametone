import { useRef } from "react";
import { Pencil } from "lucide-react";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "my-you-eye";
import { PlayerButton } from "@/features/player/PlayerFrame";
import { StepRow } from "./StepRow";

/** The pencil: how long focus and break are, and how many rounds. The window hangs from the middle of the time, which
 *  stays where it is while the pencil moves with the digits. */
export function Lengths() {
  const time = useRef<Element>(null!);
  const measure = (e: { currentTarget: Element }) => { time.current = e.currentTarget.closest(".player-beside") ?? e.currentTarget; };
  return (
    <Popover>
      <PopoverAnchor virtualRef={time} />
      <PopoverTrigger asChild onPointerDown={measure} onFocus={measure}><PlayerButton label="Change Lengths"><Pencil aria-hidden /></PlayerButton></PopoverTrigger>
      <PopoverContent side="bottom" align="center" collisionPadding={12} className="w-72 max-w-[calc(100vw-2rem)]">
        <StepRow k="focus" label="Focus" show={(m) => `${m} min`} />
        <StepRow k="rest" label="Break" show={(m) => `${m} min`} />
        <StepRow k="rounds" label="Rounds" show={String} />
      </PopoverContent>
    </Popover>
  );
}
