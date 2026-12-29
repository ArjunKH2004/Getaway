import { db } from '../../db/powersync';
import { insert, remove, update } from '../../db/mutations';
import { analytics } from '../../lib/analytics';
import { keyAtEnd, sortByKey } from '../../lib/order';

export interface PlanItemInput {
  title: string;
  day: string | null;
  time: string | null;
  place: { placeId: string | null; name: string; lat: number | null; lng: number | null } | null;
  notes: string | null;
  ideaId?: string | null;
}

async function endKey(tripId: string, day: string | null) {
  const rows = await db.getAll<{ id: string; sort_key: string }>(
    `SELECT id, sort_key FROM plan_items WHERE trip_id = ? AND ${day === null ? 'day IS NULL' : 'day = ?'}`,
    day === null ? [tripId] : [tripId, day],
  );
  return keyAtEnd(sortByKey(rows).map((r) => r.sort_key));
}

export async function addPlanItem(tripId: string, userId: string, input: PlanItemInput): Promise<string> {
  const id = await insert('plan_items', {
    trip_id: tripId,
    day: input.day,
    sort_key: await endKey(tripId, input.day),
    title: input.title.trim(),
    time: input.time,
    place_id: input.place?.placeId ?? null,
    place_name: input.place?.name ?? null,
    lat: input.place?.lat ?? null,
    lng: input.place?.lng ?? null,
    notes: input.notes,
    idea_id: input.ideaId ?? null,
    created_by: userId,
  });
  analytics.track('plan_item_added', { from_idea: !!input.ideaId });
  return id;
}

export async function editPlanItem(id: string, input: Partial<PlanItemInput>) {
  await update('plan_items', id, {
    ...(input.title !== undefined ? { title: input.title.trim() } : {}),
    ...(input.time !== undefined ? { time: input.time } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
    ...(input.place !== undefined
      ? {
          place_id: input.place?.placeId ?? null,
          place_name: input.place?.name ?? null,
          lat: input.place?.lat ?? null,
          lng: input.place?.lng ?? null,
        }
      : {}),
  });
}

export async function movePlanItem(id: string, day: string | null, sortKey: string) {
  await update('plan_items', id, { day, sort_key: sortKey });
}

/** Move to the end of another day (accessible alternative to dragging). */
export async function moveToDay(tripId: string, id: string, day: string | null) {
  await update('plan_items', id, { day, sort_key: await endKey(tripId, day) });
}

export async function deletePlanItem(id: string) {
  await remove('plan_items', id);
}

export const TIME_PATTERN = /^([01]?[0-9]|2[0-3]):[0-5][0-9]$/;
export function normaliseTime(t: string): string | null {
  const s = t.trim();
  if (!s) return null;
  if (!TIME_PATTERN.test(s)) return null;
  const [h, m] = s.split(':');
  return `${h!.padStart(2, '0')}:${m}`;
}
