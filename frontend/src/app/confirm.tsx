import type { ReactNode } from "react";
import { create } from "zustand";
import { Button, Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "my-you-eye";

/** As wide as a phone less 16 px at each side, at most 24rem. */
export const ASK_WINDOW = "w-[calc(100%-2rem)]";

export interface ConfirmOptions {
  title: string;
  description?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
}

interface Pending extends ConfirmOptions {
  resolve: (ok: boolean) => void;
}

const usePending = create<{ pending: Pending | null }>(() => ({ pending: null }));

/** Promise-based replacement for native `confirm()`. Resolves false on cancel/dismiss. */
export function confirm(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    usePending.getState().pending?.resolve(false);
    usePending.setState({ pending: { ...options, resolve } });
  });
}

function settle(ok: boolean) {
  const { pending } = usePending.getState();
  if (!pending) return;
  usePending.setState({ pending: null });
  pending.resolve(ok);
}

/** The two buttons of a question: equally wide, Cancel first, over the window's whole width (VIS-58). */
export function AskButtons({ children }: { children: ReactNode }) {
  return <DialogFooter className="grid grid-cols-2 gap-2 [&>*]:min-w-0">{children}</DialogFooter>;
}

/** The window every question is asked in. Cancel has the focus, so Enter never takes anything away by itself. */
export function ConfirmHost() {
  const pending = usePending((s) => s.pending);
  return (
    <Dialog open={pending !== null} onOpenChange={(open) => { if (!open) settle(false); }}>
      <DialogContent size="sm" showClose={false} className={ASK_WINDOW} {...(pending?.description ? {} : { "aria-describedby": undefined })}>
        <DialogHeader>
          <DialogTitle className="wrap-anywhere">{pending?.title}</DialogTitle>
          {pending?.description && <DialogDescription className="wrap-anywhere">{pending.description}</DialogDescription>}
        </DialogHeader>
        <AskButtons>
          <Button variant="secondary" onClick={() => settle(false)}>{pending?.cancelLabel ?? "Cancel"}</Button>
          <Button variant={pending?.destructive ? "danger" : "primary"} onClick={() => settle(true)}>{pending?.confirmLabel ?? "Confirm"}</Button>
        </AskButtons>
      </DialogContent>
    </Dialog>
  );
}

