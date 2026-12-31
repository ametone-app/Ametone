import { useCallback, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { facetCoverUrl, getFacets, pictureOf, type FacetCovers } from "@/api";
import { shownPicture } from "@/app/minimal";
import { useLibraryUi } from "@/stores/libraryUi";
import { yearCover } from "./yearCover";
import { isNone, type Facet } from "./facets";

export const facetsKey = ["facets"] as const;

/** `GET /facets` (which groups have a custom cover); refetched on every entry to the library. */
export function useFacetCovers() {
  const query = useQuery<FacetCovers>({ queryKey: facetsKey, queryFn: getFacets, refetchOnMount: "always" });
  const ver = useLibraryUi((s) => s.facetVer); // for a server that says no versions
  const sets = useMemo(
    () => new Map(Object.entries(query.data ?? {}).map(([f, vals]) => [f, new Map<string, number | undefined>(Array.isArray(vals) ? vals.map((v) => [v, undefined]) : Object.entries(vals))])),
    [query.data],
  );
  const has = useCallback((field: string, value: string) => sets.get(field)?.has(value) === true, [sets]);
  /** Custom cover when one is listed, else a drawn year for Years, else the cover of the group's first track. None for the
   *  tracks without a value and for a group without tracks: their icon shows. `original`: without the custom one. For editors, which show it always. */
  const picture = useCallback(
    (field: string, f: Pick<Facet, "value" | "first">, original = false) =>
      isNone(f.value) ? "" : !original && has(field, f.value) ? facetCoverUrl(field, f.value, sets.get(field)?.get(f.value) ?? ver, 300) : (field === "year" && yearCover(f.value)) || (f.first ? pictureOf(f.first, 300) : ""),
    [has, sets, ver],
  );
  /** The same where it is only shown: "" while Minimal leaves pictures out. */
  const cover = useCallback((field: string, f: Pick<Facet, "value" | "first">) => shownPicture(picture(field, f)), [picture]);
  return { has, cover, picture };
}
