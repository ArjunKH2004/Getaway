import type { PlanItem, Trip } from '../../db/schema';
import { bboxOf, estimateMegabytes, tileCount, type BBox, type LatLng } from '../../lib/geo';
import { palette } from '../../ui/tokens';
import { tripDays } from '../trips/stage';

export const DAY_COLORS = [palette.orange, palette.sage, palette.dustyBlue, palette.ink, '#B8875C', '#8E6C8A', '#4E8C86'];

export interface MapPlace {
  id: string;
  title: string;
  placeName: string | null;
  lat: number;
  lng: number;
  day: string | null;
  dayIndex: number; // -1 = unscheduled
  color: string;
  time: string | null;
}

export function mapPlaces(trip: Trip, items: PlanItem[]): MapPlace[] {
  const days = tripDays(trip);
  return items
    .filter((i) => i.lat != null && i.lng != null)
    .map((i) => {
      const dayIndex = i.day ? days.indexOf(i.day) : -1;
      return {
        id: i.id,
        title: i.title ?? '',
        placeName: i.place_name,
        lat: i.lat!,
        lng: i.lng!,
        day: i.day,
        dayIndex,
        color: dayIndex >= 0 ? DAY_COLORS[dayIndex % DAY_COLORS.length]! : palette.muted,
        time: i.time,
      };
    });
}

const STAY = /\b(stay|hotel|homestay|hostel|villa|resort|check[ -]?in|airbnb|camp)\b/i;

/** Free plan: a small area around the stay (or the destination). Trip Pass: the whole trip area. */
export function offlineArea(trip: Trip, items: PlanItem[], full: boolean): { bounds: BBox; minZoom: number; maxZoom: number; megabytes: number } | null {
  const points: LatLng[] = items.filter((i) => i.lat != null && i.lng != null).map((i) => ({ lat: i.lat!, lng: i.lng! }));
  const dest = trip.destination_lat != null && trip.destination_lng != null ? { lat: trip.destination_lat, lng: trip.destination_lng } : null;
  let bounds: BBox | null;
  if (full) {
    bounds = bboxOf(dest ? [...points, dest] : points, 5);
  } else {
    const stay = items.find((i) => i.lat != null && STAY.test(`${i.title ?? ''} ${i.place_name ?? ''}`));
    const centre = stay ? { lat: stay.lat!, lng: stay.lng! } : dest ?? points[0] ?? null;
    bounds = centre ? bboxOf([centre], 3) : null;
  }
  if (!bounds) return null;
  const minZoom = 10;
  const maxZoom = 16;
  return { bounds, minZoom, maxZoom, megabytes: estimateMegabytes(tileCount(bounds, minZoom, maxZoom)) };
}

export const googleMapsDirections = (lat: number, lng: number) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
