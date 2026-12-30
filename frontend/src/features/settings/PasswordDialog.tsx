import { useState } from "react";
import { Button, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from "my-you-eye";

/** A new password, for another person (Settings › Users) or with `own` your own, which asks for the current one: stays open
 *  when the server refuses it. */
export function PasswordDialog({ name, own, save, onClose }: { name?: string; own?: boolean; save: (password: string, current: string) => Promise<boolean>; onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = text.length >= 8 && (!own || !!current) && !busy;
  const submit = async () => {
    setBusy(true);
    if (await save(text, current)) onClose();
    else setBusy(false);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>New Password</DialogTitle>
          <DialogDescription>{own ? "Your other devices are signed out." : `${name} is signed out on every device.`}</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="password-form" className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (ready) void submit(); }}>
            {own && <Input label="Current Password" type="password" autoComplete="current-password" autoFocus value={current} onChange={(e) => setCurrent(e.target.value)} />}
            <Input label={own ? "New Password" : "Password"} type="password" autoComplete="new-password" autoFocus={!own} placeholder="At least 8 characters" value={text} onChange={(e) => setText(e.target.value)} />
          </form>
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="password-form" variant="primary" loading={busy} disabled={!ready}>Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
