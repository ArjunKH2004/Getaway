import { useQuery } from '@powersync/react';

/**
 * Trip Pass features unlock for everyone on the trip when trips.pass_active (set only by the
 * payment webhooks), or for a Plus subscriber on every trip. SOS and live location are never gated.
 */
export function usePass(tripId: string, userId: string): { active: boolean; source: 'pass' | 'plus' | null } {
  const { data } = useQuery<{ pass: number; plus: number }>(
    `SELECT (SELECT pass_active FROM trips WHERE id = ?) AS pass, (SELECT plus_active FROM profiles WHERE id = ?) AS plus`,
    [tripId, userId],
  );
  const r = data[0];
  if (r?.pass) return { active: true, source: 'pass' };
  if (r?.plus) return { active: true, source: 'plus' };
  return { active: false, source: null };
}

export type PassFeature = 'optimize' | 'offline_full' | 'unlimited_photos' | 'recap_video' | 'export' | 'members_30';

export const FREE_LIMITS = { members: 15, photosPerTrip: 100 } as const;
export const PASS_LIMITS = { members: 30 } as const;
