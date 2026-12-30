import { useEffect, useState, type ReactNode } from "react";
import { TriangleAlert } from "lucide-react";
import { addressNote, isOpenAddress } from "@/util/address";

/** The words under a server's address field: the warning about http outside the home, once the typing rests, else the address
 *  that is used, else `rest`. */
function useAddressLine(typed: string, rest: ReactNode): ReactNode {
  const open = isOpenAddress(typed);
  const [warned, setWarned] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setWarned(open), open ? 600 : 0);
    return () => clearTimeout(t);
  }, [open, typed]);
  if (open && warned)
    return <span className="inline-flex items-start gap-1.5 text-warning"><TriangleAlert aria-hidden className="mt-px size-3.5 shrink-0" />Use https to protect your password</span>;
  return addressNote(typed) || rest;
}

export function AddressLine({ typed, rest = null }: { typed: string; rest?: ReactNode }) {
  return <>{useAddressLine(typed, rest)}</>;
}

/** The address field of a sign-in form, with that line under it (a FormField's hint takes only text). */
export function AddressField({ typed, children }: { typed: string; children: ReactNode }) {
  const line = useAddressLine(typed, null);
  return (
    <div className="flex flex-col gap-1.5">
      {children}
      {line && <p role="status" className="m-0 text-xs text-muted">{line}</p>}
    </div>
  );
}
