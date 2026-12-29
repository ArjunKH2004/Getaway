import { format, parseISO } from 'date-fns';
import { tripStage, type TripDates, type TripStage } from './stage';

export const STAGE_LABEL: Record<TripStage, string> = {
  planning: 'Planning',
  upcoming: 'Upcoming',
  active: 'On the trip',
  completed: 'Completed',
};

/** "Sep 27 - Oct 01" as in the reference screen. */
export function formatDateRange(trip: TripDates): string {
  if (!trip.dates_fixed || !trip.start_date || !trip.end_date) return 'Dates not fixed yet';
  const s = parseISO(trip.start_date);
  const e = parseISO(trip.end_date);
  return `${format(s, 'MMM dd')} - ${format(e, 'MMM dd')}`;
}

export function formatDay(day: string, pattern = 'EEE, MMM d'): string {
  return format(parseISO(day), pattern);
}

export function tripMeta(trip: TripDates, memberCount: number): string {
  return `${STAGE_LABEL[tripStage(trip)]} • ${memberCount} ${memberCount === 1 ? 'person' : 'people'}`;
}

export function greeting(name: string | null | undefined, now = new Date()): string {
  const h = now.getHours();
  const part = h < 5 ? 'Evening' : h < 12 ? 'Morning' : h < 17 ? 'Afternoon' : 'Evening';
  const first = (name ?? '').trim().split(/\s+/)[0];
  return first ? `Good ${part} ${first}!` : `Good ${part}!`;
}

/** "Goa" → "Goa Getaway" (editable). */
export function defaultTripName(destination: string): string {
  const place = destination.split(',')[0]?.trim() ?? '';
  return place ? `${place} Getaway` : 'Our Getaway';
}
