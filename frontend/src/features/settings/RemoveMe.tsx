import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button, Dialog, DialogBody, DialogContent, DialogDescription, DialogHeader, DialogTitle, Input } from "my-you-eye";
import { listUsers, removeMe } from "@/api";
import { ASK_WINDOW, AskButtons } from "@/app/confirm";
import { signOutHere } from "@/app/AccountAvatar";
import { toastError, toastInfo } from "@/app/toast";
import { serverSaid } from "@/app/toastFail";

/** Remove your own account, with the password (SET-60). The only admin is told what to do first. */
export function RemoveMe({ admin, onClose }: { admin: boolean; onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const users = useQuery({ queryKey: ["auth-users"], queryFn: listUsers, enabled: admin }).data?.users;
  const only = admin && users?.filter((u) => u.role === "admin").length === 1;
  const remove = async () => {
    setBusy(true);
    let gone: { done?: boolean };
    try {
      gone = await removeMe(text);
    } catch (e) {
      setBusy(false);
      // toast-passthrough: the server says that the password is wrong, or how long to wait
      return toastError(serverSaid(e, "The account was not removed"));
    }
    onClose();
    toastInfo("Account removed", gone.done === false ? "Some of its data takes a little longer." : undefined);
    await signOutHere();
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" showClose={false} className={ASK_WINDOW}>
        <DialogHeader>
          <DialogTitle>Remove Account?</DialogTitle>
          <DialogDescription>{only ? "You are the only admin. Make somebody else an admin first." : "Your playlists and stats go. All songs stay."}</DialogDescription>
        </DialogHeader>
        {!only && (
          <DialogBody>
            <form id="remove-me" onSubmit={(e) => { e.preventDefault(); if (text && !busy) void remove(); }}>
              <Input label="Enter Password to Remove" type="password" autoComplete="current-password" autoFocus value={text} onChange={(e) => setText(e.target.value)} />
            </form>
          </DialogBody>
        )}
        <AskButtons>
          <Button variant="secondary" className={only ? "col-span-2" : ""} onClick={onClose}>{only ? "Close" : "Cancel"}</Button>
          {!only && <Button type="submit" form="remove-me" variant="danger" loading={busy} disabled={!text || busy}>Remove</Button>}
        </AskButtons>
      </DialogContent>
    </Dialog>
  );
}
