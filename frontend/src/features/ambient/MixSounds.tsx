import { Car, CloudLightning, CloudRain, Droplets, Flame, Waves, Wind, type LucideIcon } from "lucide-react";
import type { Mix, Sound } from "./mixes";

const SIGN: Record<Sound, LucideIcon> = { rain: CloudRain, thunder: CloudLightning, wind: Wind, waves: Waves, fire: Flame, stream: Droplets, cars: Car };

/** What a mix is made of, as small signs with their names. */
export function MixSounds({ sounds }: { sounds: Mix["sounds"] }) {
  return (
    <span className="flex flex-wrap gap-x-3 gap-y-1">
      {sounds.map(([sign, name]) => {
        const Icon = SIGN[sign];
        return <span key={name} className="inline-flex items-center gap-1.5 whitespace-nowrap"><Icon aria-hidden className="size-3.5" />{name}</span>;
      })}
    </span>
  );
}
