import { useEffect } from "react";
import { useFolderAway } from "@/app/configStore";
import { useFolderWatch, useServerBack } from "@/app/serverBack";
import { useGoings } from "./going";
import { useGoing } from "./useGoing";

/** Hands what goes on to the capsule: it stands in the signed-in page, the capsule itself on every page (messages). */
export function GoingOn() {
  useServerBack();
  useFolderWatch(useFolderAway());
  const all = useGoing();
  useEffect(() => { useGoings.setState({ all }); });
  useEffect(() => () => useGoings.setState({ all: [] }), []);
  return null;
}
