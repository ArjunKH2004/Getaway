/** Trip stage from dates (+ organizer override). Mirrors public.trip_stage() in SQL. */
import { differenceInCalendarDays, eachDayOfInterval, parseISO } from 'date-fns';

export type TripStage = 'planning' | 'upcoming' | 'active' | 'completed';

export interface TripDates {
  start_date: string | null;
  end_date: string | null;
  dates_fixed: boolean | number | null;
  stage_override?: string | null;
}

/** Today's date (YYYY-MM-DD) in a timezone, default India. */
export function todayIn(timeZone = 'Asia/Kolkata', now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  return parts; // en-CA formats as YYYY-MM-DD
}

export function tripStage(trip: TripDates, today: string = todayIn()): TripStage {
  const o = trip.stage_override;
  if (o === 'planning' || o === 'upcoming' || o === 'active' || o === 'completed') return o;
  if (!trip.dates_fixed || !trip.start_date || !trip.end_date) return 'planning';
  if (today < trip.start_date) return 'upcoming';
  if (today <= trip.end_date) return 'active';
  return 'completed';
}

/** All days of the trip as YYYY-MM-DD (empty if dates aren't fixed). Capped at 60 days. */
export function tripDays(trip: TripDates): string[] {
  if (!trip.dates_fixed || !trip.start_date || !trip.end_date) return [];
  const start = parseISO(trip.start_date);
  const end = parseISO(trip.end_date);
  if (differenceInCalendarDays(end, start) > 59 || end < start) return [];
  return eachDayOfInterval({ start, end }).map((d) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  });
}

export function daysUntil(date: string, today: string = todayIn()): number {
  return differenceInCalendarDays(parseISO(date), parseISO(today));
}
