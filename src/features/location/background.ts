import type { LocationObject } from 'expo-location';
import type { TaskManagerTaskBody } from 'expo-task-manager';

export const LOCATION_TASK = 'getaway-location-share';

/**
 * Background location task body (registered at module scope in src/tasks/location.ts).
 * Stops itself when the share has ended; otherwise sends the newest position (throttled).
 */
export async function handleLocationTask(body: TaskManagerTaskBody<unknown>): Promise<void> {
  if (body.error) return;
  const { locations } = (body.data ?? {}) as { locations?: LocationObject[] };
  if (!locations?.length) return;
  // Lazy imports keep the task registration itself free of heavy modules.
  const { getActiveShare, handlePosition } = await import('./sender');
  const share = await getActiveShare();
  const Location = await import('expo-location');
  if (!share || Date.parse(share.endsAt) <= Date.now()) {
    const { stopSharing } = await import('./share');
    await stopSharing(share?.userId ?? '');
    await Location.stopLocationUpdatesAsync(LOCATION_TASK).catch(() => undefined);
    return;
  }
  const newest = locations[locations.length - 1]!;
  await handlePosition(share, {
    lat: newest.coords.latitude,
    lng: newest.coords.longitude,
    accuracy: newest.coords.accuracy,
    speed: newest.coords.speed,
    at: newest.timestamp,
  });
}
