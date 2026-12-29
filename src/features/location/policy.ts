/** Live-location rules (pure, tested). */
import { haversineMeters, type LatLng } from '../../lib/geo';

export const MOVING_INTERVAL_MS = 30_000; // ~30 s while moving
export const STILL_INTERVAL_MS = 3 * 60_000; // 2–5 min while still
export const STALE_AFTER_MS = 10 * 60_000; // grey after 10 min

export function isMoving(prev: (LatLng & { at: number }) | null, cur: LatLng & { at: number; speed?: number | null }): boolean {
  if (cur.speed != null && cur.speed >= 0) return cur.speed > 0.6; // m/s ≈ 2 km/h
  if (!prev) return false;
  const dt = (cur.at - prev.at) / 1000;
  if (dt <= 0) return false;
  return haversineMeters(prev, cur) / dt > 0.6 || haversineMeters(prev, cur) > 60;
}

/** Throttle sends: ~30 s when moving, ~3 min when still; always send a moving/stopped change. */
export function shouldSend(p: { now: number; lastSentAt: number | null; moving: boolean; lastMoving: boolean | null }): boolean {
  if (p.lastSentAt == null) return true;
  if (p.lastMoving !== null && p.lastMoving !== p.moving) return true;
  const gap = p.now - p.lastSentAt;
  return gap >= (p.moving ? MOVING_INTERVAL_MS - 2000 : STILL_INTERVAL_MS);
}

export type ShareDuration = { kind: 'today' } | { kind: 'trip' } | { kind: 'hours'; hours: number };

/** End of today / end of the trip / custom — never later than the end of the trip. */
export function shareEndsAt(d: ShareDuration, trip: { end_date: string | null; timezoneOffsetMinutes?: number }, now: Date = new Date()): Date {
  const tripEnd = trip.end_date ? endOfLocalDay(trip.end_date, trip.timezoneOffsetMinutes ?? 330) : null;
  let end: Date;
  if (d.kind === 'today') {
    const offset = trip.timezoneOffsetMinutes ?? 330;
    const local = new Date(now.getTime() + offset * 60_000);
    const ymd = local.toISOString().slice(0, 10);
    end = endOfLocalDay(ymd, offset);
  } else if (d.kind === 'trip') {
    end = tripEnd ?? new Date(now.getTime() + 24 * 3600_000);
  } else {
    end = new Date(now.getTime() + d.hours * 3600_000);
  }
  if (tripEnd && end > tripEnd) end = tripEnd;
  return end;
}

/** 23:59:59 local time on `ymd` for a fixed UTC offset (India is +05:30). */
export function endOfLocalDay(ymd: string, offsetMinutes: number): Date {
  return new Date(Date.parse(`${ymd}T23:59:59.000Z`) - offsetMinutes * 60_000);
}

/** Spec: ask for "Allow all the time" only when sharing until the trip ends. */
export function needsBackground(d: ShareDuration): boolean {
  return d.kind === 'trip';
}

export function ageLabel(updatedAt: string, now: number = Date.now()): { label: string; stale: boolean } {
  const ms = Math.max(0, now - Date.parse(updatedAt));
  const stale = ms > STALE_AFTER_MS;
  const min = Math.floor(ms / 60_000);
  if (min < 1) return { label: 'just now', stale };
  if (min < 60) return { label: `${min} min ago`, stale };
  const h = Math.floor(min / 60);
  if (h < 24) return { label: `${h} h ago`, stale };
  return { label: `${Math.floor(h / 24)} d ago`, stale };
}
