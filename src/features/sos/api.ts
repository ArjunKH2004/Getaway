import * as Battery from 'expo-battery';
import * as Location from 'expo-location';
import * as SMS from 'expo-sms';
import { Platform } from 'react-native';
import { db } from '../../db/powersync';
import { insert, update } from '../../db/mutations';
import { analytics } from '../../lib/analytics';
import { supabase } from '../../lib/supabase';
import { ids } from '../../lib/uuid';
import { smsMessage } from './copy';

async function fix(): Promise<{ lat: number; lng: number; accuracy: number | null } | null> {
  if (Platform.OS === 'web') {
    return new Promise((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(
        (p) => resolve({ lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy }),
        () => resolve(null),
        { timeout: 6000, maximumAge: 60000 },
      );
    });
  }
  try {
    let perm = await Location.getForegroundPermissionsAsync();
    if (perm.status === 'undetermined') perm = await Location.requestForegroundPermissionsAsync();
    if (perm.status !== 'granted') return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 120_000 });
    const current = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.High }),
      new Promise<null>((r) => setTimeout(() => r(null), 6000)),
    ]);
    const p = current ?? last;
    return p ? { lat: p.coords.latitude, lng: p.coords.longitude, accuracy: p.coords.accuracy } : null;
  } catch {
    return null;
  }
}

async function battery(): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  const b = await Battery.getBatteryLevelAsync().catch(() => -1);
  return b >= 0 ? Math.round(b * 100) / 100 : null;
}

/** Writes the alert locally first (queued if offline); the dispatcher sends it once it reaches the server. */
export async function createAlert(tripId: string, userId: string, message: string | null, isTest = false): Promise<string> {
  const [pos, bat] = await Promise.all([fix(), battery()]);
  const id = await insert('sos_alerts', {
    trip_id: tripId,
    user_id: userId,
    lat: pos?.lat ?? null,
    lng: pos?.lng ?? null,
    accuracy: pos?.accuracy ?? null,
    battery: bat,
    message: message?.trim() || null,
    is_test: isTest,
    client_created_at: new Date().toISOString(),
  });
  analytics.track('sos_sent', { test: isTest }); // never the location
  void dispatchWhenUploaded(id);
  return id;
}

/** Ask the server to deliver an alert once its row has been uploaded (retries with backoff). */
export async function dispatchWhenUploaded(alertId: string) {
  for (let attempt = 0; attempt < 40; attempt++) {
    const pending = await db.getOptional("SELECT 1 FROM ps_crud WHERE data LIKE ?", [`%${alertId}%`]);
    if (!pending) {
      const { error } = await supabase.functions.invoke('sos-dispatch', { body: { alertId } });
      if (!error) return true;
    }
    await new Promise((r) => setTimeout(r, Math.min(15_000, 1000 * 2 ** Math.min(attempt, 4))));
  }
  return false;
}

export async function resolveAlert(alertId: string, userId: string) {
  await update('sos_alerts', alertId, { resolved_at: new Date().toISOString(), resolved_by: userId });
}

const receiptId = (alertId: string, userId: string) => ids.sosReceipt(alertId, userId);

export async function markDelivered(alertId: string, userId: string) {
  const r = await db.getOptional<{ delivered_at: string | null }>('SELECT delivered_at FROM sos_receipts WHERE id = ?', [receiptId(alertId, userId)]);
  if (r && !r.delivered_at) await update('sos_receipts', receiptId(alertId, userId), { delivered_at: new Date().toISOString() });
}

export async function markSeen(alertId: string, userId: string) {
  const r = await db.getOptional<{ seen_at: string | null; delivered_at: string | null }>('SELECT seen_at, delivered_at FROM sos_receipts WHERE id = ?', [receiptId(alertId, userId)]);
  if (r && !r.seen_at) {
    const now = new Date().toISOString();
    await update('sos_receipts', receiptId(alertId, userId), { seen_at: now, ...(r.delivered_at ? {} : { delivered_at: now }) });
  }
}

export async function respond(alertId: string, userId: string) {
  await update('sos_receipts', receiptId(alertId, userId), { responding_at: new Date().toISOString() });
}

/** Opens the phone's own SMS app with the message prefilled (no DLT needed: the user's own SIM). */
export async function sendSms(phones: string[], p: Parameters<typeof smsMessage>[0]): Promise<boolean> {
  const body = smsMessage(p);
  if (Platform.OS !== 'web' && (await SMS.isAvailableAsync())) {
    await SMS.sendSMSAsync(phones, body);
    return true;
  }
  const { Linking } = await import('react-native');
  const sep = Platform.OS === 'ios' ? '&' : '?';
  await Linking.openURL(`sms:${phones.join(',')}${sep}body=${encodeURIComponent(body)}`).catch(() => undefined);
  return true;
}
