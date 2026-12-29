/**
 * Push notifications: permission is asked only in context ("when first useful"), recorded as a
 * consent, and the Expo push token is stored locally (synced like any other row).
 */
import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { AndroidImportance, AndroidNotificationVisibility } from 'expo-notifications';
import { Platform } from 'react-native';
import { db } from '../../db/powersync';
import { insert } from '../../db/mutations';
import { ids } from '../../lib/uuid';
import { grantConsent } from '../auth/consent';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function setupChannels() {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync('default', {
    name: 'Trip updates',
    importance: AndroidImportance.DEFAULT,
  });
  await Notifications.setNotificationChannelAsync('sos', {
    name: 'SOS alerts',
    description: 'Alerts from people on your trip',
    importance: AndroidImportance.MAX,
    sound: 'default',
    vibrationPattern: [0, 500, 250, 500, 250, 500],
    lockscreenVisibility: AndroidNotificationVisibility.PUBLIC,
    bypassDnd: false,
  });
}

export async function notificationStatus(): Promise<'granted' | 'denied' | 'undetermined' | 'unsupported'> {
  if (Platform.OS === 'web' || !Device.isDevice) return 'unsupported';
  const { status } = await Notifications.getPermissionsAsync();
  return status;
}

/** Ask (after our own explainer), record consent, register the token. */
export async function enablePush(userId: string): Promise<boolean> {
  if (Platform.OS === 'web' || !Device.isDevice) return false;
  await setupChannels();
  let { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') status = (await Notifications.requestPermissionsAsync()).status;
  if (status !== 'granted') return false;
  await grantConsent(userId, 'notifications');
  await registerToken(userId);
  return true;
}

export async function registerToken(userId: string): Promise<void> {
  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  const { data: token } = await Notifications.getExpoPushTokenAsync(projectId ? { projectId } : undefined);
  await insert('push_tokens', {
    id: ids.pushToken(token),
    user_id: userId,
    token,
    platform: Platform.OS,
  });
}

/** Refresh the token on launch if the user already granted permission. */
export async function refreshTokenIfGranted(userId: string) {
  if ((await notificationStatus()) !== 'granted') return;
  try {
    await registerToken(userId);
  } catch {
    /* offline or simulator */
  }
}

export async function unregisterDevicePush(userId: string) {
  await db.execute('DELETE FROM push_tokens WHERE user_id = ? AND platform = ?', [userId, Platform.OS]);
}
