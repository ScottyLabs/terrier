import type { Answers } from "./types";

/** JSON with sorted keys, because the database does not keep answer order. */
export function canonical(value: unknown): string {
  if (Array.isArray(value)) {
    return JSON.stringify(value);
  }
  if (value !== null && typeof value === "object") {
    return JSON.stringify(Object.entries(value).toSorted(([a], [b]) => a.localeCompare(b)));
  }
  return JSON.stringify(value ?? null);
}

/**
 * Combines this tab's answers with answers saved elsewhere since `base`, the copy both started
 * from. Each question keeps whichever side changed it. When both sides changed the same question,
 * this tab's answer wins and the question is listed in `overlapping`.
 */
export function merge(
  base: Answers,
  mine: Answers,
  theirs: Answers,
): { merged: Answers; overlapping: string[] } {
  const merged: Answers = {};
  const overlapping: string[] = [];
  const keys = new Set([...Object.keys(base), ...Object.keys(mine), ...Object.keys(theirs)]);
  for (const key of keys) {
    const original = canonical(base[key]);
    const changedHere = canonical(mine[key]) !== original;
    const changedThere = canonical(theirs[key]) !== original;
    if (changedHere && changedThere && canonical(mine[key]) !== canonical(theirs[key])) {
      overlapping.push(key);
    }
    const value = changedHere ? mine[key] : theirs[key];
    if (value !== undefined) {
      merged[key] = value;
    }
  }
  return { merged, overlapping };
}
