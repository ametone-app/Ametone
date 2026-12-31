import { Switch } from "my-you-eye";
import { InfoLabel } from "@/features/settings/InfoLabel";
import { setDeleteAfter, useImportPrefs } from "@/stores/importPrefs";

const INFO = "Deletes the original file once its copy is in the library. Files inside the library folder always stay.";
const OFF_INFO = "Deletes the original file once its copy is in the library. Works in the desktop and Android apps, not in a browser.";

/** Delete After Import: off by default. `off`: this device cannot delete files (a browser), greyed. */
export function DeleteAfterSwitch({ off, className }: { off?: boolean; className?: string }) {
  const on = useImportPrefs((s) => s.deleteAfter);
  return (
    <span data-delete-after className={`flex shrink-0 items-center gap-2 whitespace-nowrap text-sm ${className ?? ""}`}>
      <InfoLabel info={off ? OFF_INFO : INFO}><span className={off ? "text-muted" : ""}>Delete After Import</span></InfoLabel>
      <Switch size="sm" checked={on && !off} disabled={off} onCheckedChange={setDeleteAfter} aria-label="Delete After Import" />
    </span>
  );
}
