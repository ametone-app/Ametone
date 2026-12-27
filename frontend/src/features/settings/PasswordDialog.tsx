import { useState } from "react";
import { Button, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, Input } from "my-you-eye";

/** A new password for another person (Settings › Users): stays open when the server refuses it. */
export function PasswordDialog({ name, save, onClose }: { name: string; save: (password: string) => Promise<boolean>; onClose: () => void }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const ready = text.length >= 8 && !busy;
  const submit = async () => {
    setBusy(true);
    if (await save(text)) onClose();
    else setBusy(false);
  };
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>New Password</DialogTitle>
          <DialogDescription>{name} is signed out on every device.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <form id="password-form" onSubmit={(e) => { e.preventDefault(); if (ready) void submit(); }}>
            <Input label="Password" type="password" autoComplete="new-password" autoFocus placeholder="At least 8 characters" value={text} onChange={(e) => setText(e.target.value)} />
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
