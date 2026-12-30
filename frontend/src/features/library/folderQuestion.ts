// Asked once, after a new Music Folder's first scan: Add, Review (they wait in Unresolved meanwhile) or Review Later.
// Shown in the capsule (app/going/asks.tsx); it waits, also over a restart, until it is answered.
import { useQuery } from "@tanstack/react-query";
import { answerFolder, folderQuestion } from "@/api/local/library";
import { phonePlugin } from "@/api/local/native";
import { navigate } from "@/app/router";
import { queryClient } from "@/app/queryClient";
import { startReview } from "@/stores/reviewQueue";
import { toastInfo } from "@/app/toast";
import { toastFail } from "@/app/toastFail";
import { paths } from "./route";

const n = (count: number) => `${count} track${count === 1 ? "" : "s"}`;

export function useFolderQuestion() {
  const { data } = useQuery({ queryKey: ["phone-folders", "ask"], queryFn: folderQuestion, enabled: !!phonePlugin() });
  const ask = data ?? null;
  const answer = async (how: "asIs" | "each" | "later") => {
    if (!ask) return;
    try {
      const held = await answerFolder(ask.uri, how === "asIs");
      queryClient.setQueryData(["phone-folders", "ask"], null);
      // full-refetch: a new Music Folder's files all changed state at once (the phone's lists, read on the device).
      await queryClient.invalidateQueries();
      if (how === "asIs") toastInfo(`Added ${n(ask.count)}`);
      else if (how === "each" && held.length) {
        startReview(held, "library");
        navigate(paths.edit(held[0]!));
      } else {
        toastInfo(`Sent ${n(held.length)} to Unresolved`);
        navigate(paths.unresolved);
      }
    } catch (e) {
      toastFail("Could not add that folder", "Folder question failed", e);
    }
  };
  return { ask, answer };
}
