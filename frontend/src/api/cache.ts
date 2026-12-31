import { apiGet, apiPost } from "./client";

export interface HotCacheStatus {
  budget: number;
  /** The cache folder is on the library's drive: hot copies are off by themselves. */
  same_drive?: boolean;
  used: number;
  tracks: number;
  /** Compact (Opus) copies in the Cache: bytes, copies made, playable tracks. */
  compact?: { used: number; tracks: number; total: number; available: boolean };
  /** Rendered effect previews against their size limit. */
  preview?: { used: number; budget: number };
  /** Changes on their way to the library drive, for admins only (SRV-46); `files` and `file_updates` include the failed
   *  ones. `last_flush` is in seconds, null before the first one. */
  writes?: { files: number; file_updates: number; failed_files: number; failed_updates: number; last_flush: number | null; why?: string | null };
}

export interface CachePlan {
  /** `track_id` is missing from older servers; `id` alone can differ from a remembered list's. */
  tracks: { id: number; track_id?: string; url: string; size: number }[];
}

export const getHotCacheStatus = () => apiGet<HotCacheStatus>("/cache/status");
export const refreshHotCache = () => apiPost<unknown>("/cache/refresh");
/** Favorites, then most played, then recent, greedy-filled into `budgetGb` (the server's Hot Copies size when omitted). */
export const getCachePlan = (budgetGb?: number) =>
  apiGet<CachePlan>("/cache-plan", budgetGb == null ? {} : { query: { budget_gb: budgetGb } });
/** Bytes per track id, for planning what fits on a device. */
export const getLibrarySizes = () =>
  apiGet<{ sizes: Record<string, number>; compact?: Record<string, number> }>("/library/sizes");
