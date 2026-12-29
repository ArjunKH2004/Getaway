import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Platform } from 'react-native';

/** Tapping a notification opens the right screen. */
export function useNotificationRouting() {
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const go = (data: Record<string, unknown> | undefined) => {
      const trip = typeof data?.trip_id === 'string' ? data.trip_id : null;
      if (!trip) return;
      const screen = typeof data?.screen === 'string' ? data.screen : 'plan';
      if (data?.type === 'sos' && typeof data.alert_id === 'string') {
        router.push(`/trip/${trip}/sos/${data.alert_id}` as never);
        return;
      }
      const path = screen === 'plan' ? `/trip/${trip}` : `/trip/${trip}/${screen}`;
      router.push(path as never);
    };
    const last = Notifications.getLastNotificationResponse();
    if (last) go(last.notification.request.content.data as Record<string, unknown>);
    const sub = Notifications.addNotificationResponseReceivedListener((r) => go(r.notification.request.content.data as Record<string, unknown>));
    return () => sub.remove();
  }, []);
}
