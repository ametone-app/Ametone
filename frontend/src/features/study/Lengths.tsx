import { Pencil } from "lucide-react";
import { Popover, PopoverContent, PopoverTrigger } from "my-you-eye";
import { PlayerButton } from "@/features/player/PlayerFrame";
import { StepRow } from "./StepRow";
import { useOpensFrom } from "@/app/towardsMiddle";

/** The pencil: how long focus and break are, and how many rounds. */
export function Lengths() {
  const { from, press } = useOpensFrom();
  return (
    <Popover>
      <PopoverTrigger asChild {...press}><PlayerButton label="Change Lengths"><Pencil aria-hidden /></PlayerButton></PopoverTrigger>
      <PopoverContent side="bottom" {...from} className="mt-3 w-72 max-w-[calc(100vw-2rem)]">
        <StepRow k="focus" label="Focus" show={(m) => `${m} min`} />
        <StepRow k="rest" label="Break" show={(m) => `${m} min`} />
        <StepRow k="rounds" label="Rounds" show={String} />
      </PopoverContent>
    </Popover>
  );
}
