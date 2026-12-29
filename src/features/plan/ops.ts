/**
 * Plan board rows: day headers interleaved with items, as displayed.
 * computeMove() turns a drag (from → to on the flat list) into the moved item's new
 * `day` and `sort_key`, touching nothing else (offline-safe).
 */
import { keyBetween, sortByKey } from '../../lib/order';

export type PlanRow =
  | { kind: 'day'; key: string; day: string | null; label: string }
  | { kind: 'item'; key: string; id: string; day: string | null; sort_key: string };

export function moveArray<T>(rows: T[], from: number, to: number): T[] {
  const out = [...rows];
  const [m] = out.splice(from, 1);
  out.splice(to, 0, m!);
  return out;
}

export function computeMove(rows: PlanRow[], from: number, to: number): { id: string; day: string | null; sort_key: string } | null {
  const moved = rows[from];
  if (!moved || moved.kind !== 'item' || from === to) return null;
  const next = moveArray(rows, from, to);
  // Dropped above the first header: becomes the first item of the first day.
  let headerIdx = -1;
  for (let i = to - 1; i >= 0; i--) {
    if (next[i]!.kind === 'day') {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx === -1) {
    const firstHeader = next.findIndex((r) => r.kind === 'day');
    if (firstHeader === -1) return null;
    // move logically to just after the first header
    next.splice(to, 1);
    next.splice(firstHeader, 0, moved); // header shifted right by one after removal/insert
    return computeAt(next, firstHeader, moved.id);
  }
  return computeAt(next, to, moved.id);
}

function computeAt(rows: PlanRow[], idx: number, id: string) {
  let header: Extract<PlanRow, { kind: 'day' }> | null = null;
  for (let i = idx - 1; i >= 0; i--) {
    const r = rows[i]!;
    if (r.kind === 'day') {
      header = r;
      break;
    }
  }
  if (!header) {
    // idx is before the first header in the adjusted array: use the header right after.
    const h = rows.slice(idx + 1).find((r) => r.kind === 'day') as Extract<PlanRow, { kind: 'day' }> | undefined;
    if (!h) return null;
    header = h;
  }
  let prev: string | null = null;
  for (let i = idx - 1; i >= 0; i--) {
    const r = rows[i]!;
    if (r.kind === 'day') break;
    prev = r.sort_key;
    break;
  }
  let nextKey: string | null = null;
  for (let i = idx + 1; i < rows.length; i++) {
    const r = rows[i]!;
    if (r.kind === 'day') break;
    nextKey = r.sort_key;
    break;
  }
  if (prev !== null && nextKey !== null && prev >= nextKey) nextKey = null; // corrupted order: append
  return { id, day: header.day, sort_key: keyBetween(prev, nextKey) };
}

export interface ItemLike {
  id: string;
  day: string | null;
  sort_key: string;
}

/** Build rows: each trip day, then any other days items use, then Unscheduled. */
export function buildRows<T extends ItemLike>(
  days: string[],
  items: T[],
  label: (day: string, index: number) => string,
  opts: { showUnscheduled: boolean },
): { rows: PlanRow[]; byId: Map<string, T> } {
  const byDay = new Map<string | null, T[]>();
  for (const it of items) byDay.set(it.day, [...(byDay.get(it.day) ?? []), it]);
  const extraDays = [...byDay.keys()].filter((d): d is string => d !== null && !days.includes(d)).sort();
  const allDays: (string | null)[] = [...days, ...extraDays];
  if (opts.showUnscheduled || byDay.has(null)) allDays.push(null);
  const rows: PlanRow[] = [];
  allDays.forEach((d, i) => {
    rows.push({ kind: 'day', key: `day:${d ?? 'none'}`, day: d, label: d === null ? 'Unscheduled' : label(d, i) });
    for (const it of sortByKey(byDay.get(d) ?? [])) rows.push({ kind: 'item', key: it.id, id: it.id, day: d, sort_key: it.sort_key });
  });
  return { rows, byId: new Map(items.map((i) => [i.id, i])) };
}
