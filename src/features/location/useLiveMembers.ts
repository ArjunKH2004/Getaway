import { useQuery } from '@powersync/react';
import { useEffect, useMemo, useState } from 'react';
import { supabase } from '../../lib/supabase';
import type { LiveMember } from '../map/live-types';
import { ageLabel } from './policy';
import type { Ping } from './sender';

interface Row {
  user_id: string;
  lat: number;
  lng: number;
  battery: number | null;
  moving: number;
  updated_at: string;
  display_name: string | null;
  avatar_url: string | null;
}

/**
 * Members currently sharing: last known positions from the synced table, overlaid with live pings
 * from Realtime Broadcast. Labels refresh every 30 s; positions older than 10 min show as stale.
 */
export function useLiveMembers(tripId: string, userId: string): LiveMember[] {
  const [now, setNow] = useState(() => Date.now());
  const [pings, setPings] = useState<Record<string, Ping>>({});
  const { data } = useQuery<Row>(
    `SELECT l.user_id, l.lat, l.lng, l.battery, l.moving, l.updated_at, p.display_name, p.avatar_url
       FROM last_locations l
       JOIN location_shares s ON s.trip_id = l.trip_id AND s.user_id = l.user_id AND s.stopped_at IS NULL AND s.ends_at > ?
       LEFT JOIN profiles p ON p.id = l.user_id
      WHERE l.trip_id = ?
      GROUP BY l.user_id`,
    [new Date(now).toISOString(), tripId],
  );

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    let cancelled = false;
    const channel = supabase.channel(`trip:${tripId}:loc`, { config: { private: true } });
    channel.on('broadcast', { event: 'ping' }, ({ payload }) => {
      const p = payload as Ping;
      if (typeof p?.user_id === 'string' && Number.isFinite(p.lat) && Number.isFinite(p.lng)) {
        setPings((cur) => (cur[p.user_id] && cur[p.user_id]!.updated_at >= p.updated_at ? cur : { ...cur, [p.user_id]: p }));
      }
    });
    void supabase.realtime.setAuth().then(() => {
      if (!cancelled) channel.subscribe();
    });
    return () => {
      cancelled = true;
      void supabase.removeChannel(channel);
    };
  }, [tripId]);

  return useMemo(() => {
    return data.map((r) => {
      const live = pings[r.user_id];
      const fresh = live && live.updated_at > r.updated_at ? live : null;
      const updatedAt = fresh?.updated_at ?? r.updated_at;
      const { label, stale } = ageLabel(updatedAt, now);
      return {
        userId: r.user_id,
        name: r.display_name || 'Member',
        avatarUrl: r.avatar_url,
        lat: fresh?.lat ?? r.lat,
        lng: fresh?.lng ?? r.lng,
        battery: fresh?.battery ?? r.battery,
        moving: fresh ? fresh.moving : !!r.moving,
        updatedAt,
        updatedLabel: label,
        stale,
        isMe: r.user_id === userId,
      };
    });
  }, [data, pings, now, userId]);
}

/** My active share on this device (if any). */
export function useMyActiveShare(userId: string) {
  const [now] = useState(() => new Date().toISOString());
  const { data } = useQuery<{ id: string; trip_id: string; ends_at: string; trip_name: string | null }>(
    `SELECT s.id, s.trip_id, s.ends_at, t.name AS trip_name FROM location_shares s LEFT JOIN trips t ON t.id = s.trip_id
      WHERE s.user_id = ? AND s.stopped_at IS NULL AND s.ends_at > ? ORDER BY s.started_at DESC LIMIT 1`,
    [userId, now],
  );
  return data[0] ?? null;
}
