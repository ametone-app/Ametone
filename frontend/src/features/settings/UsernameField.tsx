import { useEffect, useRef, useState } from "react";
import { Check } from "lucide-react";
import { Button, Input } from "my-you-eye";
import { toastError } from "@/app/toast";
import { serverSaid } from "@/app/toastFail";

/** A person's name as a text field in the name's place (SET-54): Enter or the tick saves, Esc or leaving it does not. */
export function UsernameField({ name, save, onDone }: { name: string; save: (name: string) => Promise<void>; onDone: () => void }) {
  const [text, setText] = useState(name);
  const busy = useRef(false), field = useRef<HTMLSpanElement>(null);
  const input = () => field.current?.querySelector("input");
  useEffect(() => {
    const el = input();
    el?.focus();
    el?.select();
  }, []);
  const commit = async () => {
    const next = text.trim();
    if (busy.current) return;
    if (!next || next === name) return onDone();
    busy.current = true;
    try {
      await save(next);
      onDone();
    } catch (e) {
      // toast-passthrough: the server says what is wrong with the name
      toastError(serverSaid(e, "The username was not changed"));
      input()?.focus();
    } finally {
      busy.current = false;
    }
  };
  return (
    // One text line high, the field laid over it, so the row keeps its height and the name its place.
    <span ref={field} className="relative h-5 min-w-0 flex-1">
      <span data-username-field className="absolute inset-y-0 right-0 -left-1.75 flex items-center">
        <Input
          size="sm" className="w-full"
          aria-label={`Username of ${name}`} autoCapitalize="none" autoComplete="off" spellCheck={false} maxLength={32} value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => { if (!busy.current) onDone(); }}
          onKeyDown={(e) => {
            if (e.key === "Enter") void commit();
            if (e.key === "Escape") { e.stopPropagation(); onDone(); }
          }}
          trailing={<Button variant="ghost" size="icon-sm" aria-label="Save Username" onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => void commit()}><Check aria-hidden /></Button>}
        />
      </span>
    </span>
  );
}
