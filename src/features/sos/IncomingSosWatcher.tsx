import { useQuery } from '@powersync/react';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { markDelivered } from './api';

/**
 * While the app is open: when an SOS from someone on one of my trips arrives (by sync or push),
 * record delivery on my receipt and open the alert once.
 */
export function IncomingSosWatcher({ userId }: { userId: string }) {
  const [since] = useState(() => new Date(Date.now() - 6 * 3600_000).toISOString());
  const shown = useRef(new Set<string>());
  const { data } = useQuery<{ id: string; trip_id: string; seen_at: string | null; is_test: number }>(
    `SELECT a.id, a.trip_id, a.is_test, r.seen_at FROM sos_alerts a
       JOIN sos_receipts r ON r.alert_id = a.id AND r.user_id = ?
      WHERE a.user_id <> ? AND a.resolved_at IS NULL AND a.created_at > ?`,
    [userId, userId, since],
  );
  useEffect(() => {
    for (const a of data) {
      void markDelivered(a.id, userId);
      if (!a.seen_at && !a.is_test && !shown.current.has(a.id)) {
        shown.current.add(a.id);
        router.push(`/trip/${a.trip_id}/sos/${a.id}` as never);
      }
    }
  }, [data, userId]);
  return null;
}
