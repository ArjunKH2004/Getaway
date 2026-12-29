import { useQuery } from '@powersync/react';
import type { Memory } from '../../db/schema';

export interface RecapData {
  places: string[];
  activities: number;
  totalsByCurrency: { currency: string; total: number }[];
  photos: Memory[];
  members: { user_id: string; display_name: string | null; avatar_url: string | null }[];
}

export function useRecap(tripId: string): RecapData {
  const { data: places } = useQuery<{ place_name: string }>(
    `SELECT DISTINCT place_name FROM plan_items WHERE trip_id = ? AND place_name IS NOT NULL ORDER BY day, sort_key`,
    [tripId],
  );
  const { data: acts } = useQuery<{ n: number }>('SELECT count(*) AS n FROM plan_items WHERE trip_id = ?', [tripId]);
  const { data: totals } = useQuery<{ currency: string; total: number }>(
    'SELECT currency, sum(amount_paise) AS total FROM expenses WHERE trip_id = ? GROUP BY currency ORDER BY total DESC',
    [tripId],
  );
  const { data: photos } = useQuery<Memory>(
    'SELECT * FROM memories WHERE trip_id = ? AND photo_path IS NOT NULL ORDER BY created_at LIMIT 6',
    [tripId],
  );
  const { data: members } = useQuery<RecapData['members'][number]>(
    `SELECT tm.user_id, p.display_name, p.avatar_url FROM trip_members tm LEFT JOIN profiles p ON p.id = tm.user_id WHERE tm.trip_id = ?`,
    [tripId],
  );
  return { places: places.map((p) => p.place_name), activities: acts[0]?.n ?? 0, totalsByCurrency: totals, photos, members };
}
