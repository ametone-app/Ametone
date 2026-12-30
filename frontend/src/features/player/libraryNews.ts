import { useConfig } from "@/app/configStore";
import { queryClient } from "@/app/queryClient";
import { toastError } from "@/app/toast";

/** Music files changed outside Ametone (LIB-59): the list follows, and those who can help hear of lost files. */
export function onLibrary(d: { lost?: number; away?: boolean }) {
  if (d.away !== undefined) return void useConfig.getState().load();
  // full-refetch: files changed on the server: any number of tracks (the list is asked for as changes).
  void queryClient.invalidateQueries({ queryKey: ["library"], exact: true });
  if (d.lost) toastError(d.lost === 1 ? "1 track lost its file" : `${d.lost} tracks lost their files`);
}
