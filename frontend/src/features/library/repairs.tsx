// Saved songs whose record the server could not write (SRV-44): the capsule's line and its Retry.
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { FileWarning } from "lucide-react";
import { apiGet, apiPost } from "@/api/client";
import { useCanEdit, useFeature } from "@/app/configStore";
import type { Going } from "@/app/going/going";
import { queryClient } from "@/app/queryClient";
import { toastInfo } from "@/app/toast";
import { toastFail } from "@/app/toastFail";

interface Repairs { items: { id: string; title: string }[] }
const key = ["repairs"];

/** The server's sentence for a save whose audio is kept (repairs.py `SAYS`). */
const KEPT = "The song is saved, but not in your library yet. Press Retry at the top.";

/** What a failed save says. */
export function toastSaveFailed(context: string, err: unknown) {
  if ((typeof err === "string" ? err : (err as Error | null)?.message) === KEPT) {
    void queryClient.invalidateQueries({ queryKey: key });
    return toastFail("The song is not in your library yet", context, err, "It is saved. Press Retry at the top.");
  }
  toastFail("The server could not save this track", context, err);
}

export function useRepairs(): Going | null {
  const has = useFeature("repairs"), canEdit = useCanEdit(), on = has && canEdit;
  const [busy, setBusy] = useState(false);
  const count = useQuery({ queryKey: key, queryFn: () => apiGet<Repairs>("/library/repairs"), enabled: on }).data?.items.length ?? 0;
  if (!on || !count) return null;
  const retry = () => {
    setBusy(true);
    apiPost<Repairs & { done: number }>("/library/repairs/retry").then((r) => {
      queryClient.setQueryData(key, r);
      if (r.items.length) toastFail("The library could not be written yet", "Retry of unfinished saves", r, "The songs stay safe.");
      else toastInfo("In your library now");
    }).catch((e) => toastFail("Could not finish these saves", "Retry of unfinished saves failed", e)).finally(() => setBusy(false));
  };
  return {
    key: "repairs", title: `${count} Song${count === 1 ? "" : "s"} Not in the Library Yet`, needs: true, icon: <FileWarning aria-hidden />,
    note: "The audio is saved. Retry adds it to your library.", button: { label: "Retry", busy, onClick: retry },
  };
}
