import { listensOnly } from "./configStore";
import { toastError } from "./toast";

/** Says so and answers true when this account may not import with the server; asked before anything is looked up. */
export function refuseImport(what: "links" | "files" = "links"): boolean {
  if (!listensOnly()) return false;
  toastError(what === "links" ? "You cannot import links" : "You cannot import files", "Your account can only listen.");
  return true;
}
