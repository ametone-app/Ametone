// A rule while it is being typed, and the stored rule it makes.
import type { PlaylistFilter } from "@/api";
import { durationText, fieldKind, parseDuration, playlistOps, type RuleOp, type RuleUnit } from "./rules";

export interface RuleDraft {
  field: string;
  op: RuleOp | undefined;
  text: string;
  /** Picked values, for "is any of" and "is none of". */
  values: string[];
  unit: RuleUnit;
  yes: "yes" | "no";
}

export const newDraft = (field = "genre"): RuleDraft => ({ field, op: playlistOps(field)[0]?.value, text: "", values: [], unit: "w", yes: "yes" });

export function draftOf(f: PlaylistFilter): RuleDraft {
  const kind = fieldKind(f.field);
  return {
    field: f.field, op: kind === "bool" ? undefined : (f.op ?? "contains"),
    text: kind === "duration" ? durationText(Number(f.value)) : f.value,
    values: f.values ?? [], unit: f.unit ?? "d", yes: f.value === "no" ? "no" : "yes",
  };
}

/** The rule, or null while something is missing. "Contains" is stored without an `op`. */
export function toRule({ field, op, text, values, unit, yes }: RuleDraft): PlaylistFilter | null {
  const v = text.trim(), kind = fieldKind(field);
  if (kind === "bool") return { field, value: yes };
  if (op === "empty" || op === "never") return { field, op, value: "" };
  if (op === "any" || op === "none") return values.length ? { field, op, value: values[0]!, values } : null;
  if (kind === "text") return v ? { field, value: v, ...(op === "not" ? { op } : {}) } : null;
  if (kind === "date") return /^\d+$/.test(v) && Number(v) > 0 ? { field, op, value: v, unit } : null;
  if (kind === "duration") {
    const s = parseDuration(v);
    return s !== null ? { field, op, value: String(s) } : null;
  }
  return v && Number.isFinite(Number(v)) ? { field, op, value: String(Number(v)) } : null;
}

/** What is missing. */
export function ruleError(field: string, op: RuleOp | undefined): string {
  if (op === "any" || op === "none") return "Pick one at least";
  const kind = fieldKind(field);
  return kind === "text" ? "Type something to match" : kind === "duration" ? 'A time, like "1 h" or "30 min"' : "A number";
}
