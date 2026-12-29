/**
 * Start / stop live location sharing. Off by default; each person turns it on for themselves, for one
 * active trip, with an end time. It stops by itself at that time, when the trip ends, or on sign-out.
 */
import * as Location from 'expo-location';
import { Platform } from 'react-native';
import { db } from '../../db/powersync';
import { insert, update } from '../../db/mutations';
import type { Trip } from '../../db/schema';
import { analytics } from '../../lib/analytics';
import { ids } from '../../lib/uuid';
import { palette } from '../../ui/tokens';
import { grantConsent, withdrawConsent } from '../auth/consent';
import { LOCATION_TASK } from './background';
import { needsBackground, shareEndsAt, type ShareDuration } from './policy';
import { getActiveShare, handlePosition, resetSender, setActiveShare, type ActiveShare } from './sender';

let foregroundWatch: Location.LocationSubscription | null = null;

export type StartResult = { ok: true; background: boolean } | { ok: false; reason: 'denied' | 'unsupported' | 'error'; message?: string };

export async function startSharing(trip: Trip, userId: string, duration: ShareDuration): Promise<StartResult> {
  if (Platform.OS === 'web') return { ok: false, reason: 'unsupported' };
  const fg = await Location.requestForegroundPermissionsAsync();
  if (fg.status !== 'granted') return { ok: false, reason: 'denied' };
  let background = false;
  if (needsBackground(duration)) {
    const bg = await Location.requestBackgroundPermissionsAsync().catch(() => ({ status: 'denied' as const }));
    background = bg.status === 'granted';
  }
  await grantConsent(userId, 'location');

  await stopSharing(userId, { keepConsent: true, silent: true });
  const endsAt = shareEndsAt(duration, { end_date: trip.end_date });
  const shareId = await insert('location_shares', {
    trip_id: trip.id,
    user_id: userId,
    started_at: new Date().toISOString(),
    ends_at: endsAt.toISOString(),
    stopped_at: null,
  });
  const share: ActiveShare = { shareId, tripId: trip.id, userId, endsAt: endsAt.toISOString(), tripName: trip.name ?? 'your trip' };
  await setActiveShare(share);
  resetSender();

  try {
    await Location.startLocationUpdatesAsync(LOCATION_TASK, {
      accuracy: Location.Accuracy.Balanced,
      timeInterval: 30_000,
      distanceInterval: 50,
      deferredUpdatesInterval: 30_000,
      deferredUpdatesDistance: 50,
      pausesUpdatesAutomatically: false,
      activityType: Location.ActivityType.Other,
      showsBackgroundLocationIndicator: true,
      foregroundService: {
        notificationTitle: `Sharing location with ${share.tripName}`,
        notificationBody: 'Your trip group can see where you are. Open Getaway to stop.',
        notificationColor: palette.orange,
        killServiceOnDestroy: false,
      },
    });
  } catch {
    // Only "While Using" (or the OS refused a background service): share while the app is open.
    foregroundWatch = await Location.watchPositionAsync(
      { accuracy: Location.Accuracy.Balanced, timeInterval: 30_000, distanceInterval: 50 },
      (l) => void handlePosition(share, { lat: l.coords.latitude, lng: l.coords.longitude, accuracy: l.coords.accuracy, speed: l.coords.speed, at: l.timestamp }),
    );
  }
  // Send a first position right away so the group sees you immediately.
  const now = await Location.getLastKnownPositionAsync().catch(() => null);
  if (now) await handlePosition(share, { lat: now.coords.latitude, lng: now.coords.longitude, accuracy: now.coords.accuracy, speed: now.coords.speed, at: Date.now() });
  analytics.track('location_share_started', { duration: duration.kind, background }); // never the location itself
  return { ok: true, background };
}

export async function stopSharing(userId: string, opts: { keepConsent?: boolean; silent?: boolean } = {}) {
  if (Platform.OS !== 'web') {
    if (await Location.hasStartedLocationUpdatesAsync(LOCATION_TASK).catch(() => false)) {
      await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => undefined);
    }
  }
  foregroundWatch?.remove();
  foregroundWatch = null;
  const share = await getActiveShare();
  await setActiveShare(null);
  const open = await db.getAll<{ id: string; trip_id: string }>('SELECT id, trip_id FROM location_shares WHERE user_id = ? AND stopped_at IS NULL', [userId]);
  for (const s of open) {
    await update('location_shares', s.id, { stopped_at: new Date().toISOString() });
    // Only the last position is kept while sharing; remove it when sharing stops.
    await db.execute('DELETE FROM last_locations WHERE id = ?', [ids.lastLocation(s.trip_id, userId)]);
  }
  if (share && !opts.silent) resetSender();
  if (!opts.keepConsent) {
    /* consent stays unless withdrawn explicitly (see withdrawLocationConsent) */
  }
}

/** Settings → withdraw location consent: stop everything and delete my positions. */
export async function withdrawLocationConsent(userId: string) {
  await stopSharing(userId);
  await withdrawConsent(userId, 'location');
}

/** Called on app start and periodically: stop if the end time passed or the trip ended. */
export async function enforceShareEnd(tripStageOf: (tripId: string) => Promise<string | null>) {
  const share = await getActiveShare();
  if (!share) return;
  const ended = Date.parse(share.endsAt) <= Date.now() || (await tripStageOf(share.tripId)) === 'completed';
  if (ended) await stopSharing(share.userId);
}
