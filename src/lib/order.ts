/**
 * Fractional-index ordering for plan items and to-dos. Keys are strings that sort with
 * plain byte comparison (Postgres column uses COLLATE "C"; SQLite's default BINARY matches).
 * Moving an item rewrites only that item's key, so offline moves on two devices don't clash.
 */
import { generateKeyBetween, generateNKeysBetween } from 'fractional-indexing';

export type SortKey = string;

export const compareKeys = (a: SortKey, b: SortKey) => (a < b ? -1 : a > b ? 1 : 0);

/** Key for appending after the last item of a list (sorted ascending). */
export function keyAtEnd(sortedKeys: SortKey[]): SortKey {
  return generateKeyBetween(sortedKeys.at(-1) ?? null, null);
}

export function keyAtStart(sortedKeys: SortKey[]): SortKey {
  return generateKeyBetween(null, sortedKeys[0] ?? null);
}

export function keyBetween(before: SortKey | null, after: SortKey | null): SortKey {
  // Two devices can independently produce the same key; break the tie by nudging.
  if (before !== null && after !== null && before === after) return generateKeyBetween(before, null);
  return generateKeyBetween(before, after);
}

export function keysForCount(n: number, before: SortKey | null = null, after: SortKey | null = null): SortKey[] {
  return generateNKeysBetween(before, after, n);
}

/**
 * Key for moving an item to `toIndex` within a target list (the item itself removed first).
 * `targetKeys` is the target list's keys in order, NOT including the moved item.
 */
export function keyForIndex(targetKeys: SortKey[], toIndex: number): SortKey {
  const i = Math.max(0, Math.min(toIndex, targetKeys.length));
  return keyBetween(targetKeys[i - 1] ?? null, targetKeys[i] ?? null);
}

/** Stable sort by key, then id, so equal keys (rare offline races) still render deterministically. */
export function sortByKey<T extends { sort_key: SortKey; id: string }>(items: T[]): T[] {
  return [...items].sort((a, b) => compareKeys(a.sort_key, b.sort_key) || compareKeys(a.id, b.id));
}
