import { useState } from "react";
import { Check } from "lucide-react";
import { Button, Input, SettingsRow } from "my-you-eye";
import { changeName } from "@/api";
import { useConfig } from "@/app/configStore";
import { toastError } from "@/app/toast";
import { serverSaid } from "@/app/toastFail";
import { Desc } from "./Desc";

/** Your own username (SET-59): Enter or the tick saves, Esc or leaving it puts the name in use back, as in Users. */
export function OwnName({ name }: { name: string }) {
  const [text, setText] = useState(name);
  const [busy, setBusy] = useState(false);
  const next = text.trim(), ready = !busy && !!next && next !== name;
  const save = async () => {
    if (!ready) return;
    setBusy(true);
    try {
      setText((await changeName(next)).name);
      await useConfig.getState().load();
    } catch (e) {
      // toast-passthrough: the server says what is wrong with the name
      toastError(serverSaid(e, "The username was not changed"));
    } finally {
      setBusy(false);
    }
  };
  return (
    <SettingsRow label="Username" description={<Desc>What you sign in with.</Desc>}>
      <Input
        size="sm" aria-label="Username" autoCapitalize="none" autoComplete="username" spellCheck={false} maxLength={32} value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => { if (!busy) setText(name); }}
        onKeyDown={(e) => {
          if (e.key === "Enter") void save();
          if (e.key === "Escape") { e.stopPropagation(); setText(name); }
        }}
        trailing={<Button variant="ghost" size="icon-sm" aria-label="Save Username" disabled={!ready} onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()} onClick={() => void save()}><Check aria-hidden /></Button>}
      />
    </SettingsRow>
  );
}
