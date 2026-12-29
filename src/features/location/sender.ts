/**
 * Sends one position: Realtime Broadcast on the private channel `trip:<id>:loc` (live viewers) and an
 * upsert of `last_locations` (survives restarts). Runs both in the app and in the background task.
 * The upsert also goes through the local database so it's queued when offline.
 */
import * as Battery from 'expo-battery';
import { Platform } from 'react-native';
import { db } from '../../db/powersync';
import { insert } from '../../db/mutations';
import { env } from '../../lib/env';
import { supabase } from '../../lib/supabase';
import { ids } from '../../lib/uuid';
import { isMoving, shouldSend } from './policy';

export interface ActiveShare {
  shareId: string;
  tripId: string;
  userId: string;
  endsAt: string;
  tripName: string;
}

export interface Ping {
  user_id: string;
  lat: number;
  lng: number;
  accuracy: number | null;
  battery: number | null;
  moving: boolean;
  updated_at: string;
}

const KV = 'active_location_share';
let last: { lat: number; lng: number; at: number; moving: boolean; sentAt: number } | null = null;

export async function getActiveShare(): Promise<ActiveShare | null> {
  const row = await db.getOptional<{ value: string }>('SELECT value FROM local_kv WHERE key = ?', [KV]);
  return row ? (JSON.parse(row.value) as ActiveShare) : null;
}

export async function setActiveShare(s: ActiveShare | null) {
  const { setKv } = await import('../../db/mutations');
  if (s) await setKv(KV, JSON.stringify(s));
  else await db.execute('DELETE FROM local_kv WHERE key = ?', [KV]);
}

async function batteryLevel(): Promise<number | null> {
  if (Platform.OS === 'web') return null;
  try {
    const b = await Battery.getBatteryLevelAsync();
    return b >= 0 ? Math.round(b * 100) / 100 : null;
  } catch {
    return null;
  }
}

/** Broadcast via the Realtime REST endpoint (works from a background task without a socket). */
async function broadcast(tripId: string, ping: Ping) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  if (!token) return;
  await fetch(`${env.supabaseUrl}/realtime/v1/api/broadcast`, {
    method: 'POST',
    headers: { apikey: env.supabaseAnonKey, Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ topic: `trip:${tripId}:loc`, event: 'ping', payload: ping, private: true }] }),
  }).catch(() => undefined);
}

export async function handlePosition(share: ActiveShare, pos: { lat: number; lng: number; accuracy?: number | null; speed?: number | null; at: number }): Promise<'sent' | 'skipped'> {
  const moving = isMoving(last ? { lat: last.lat, lng: last.lng, at: last.at } : null, pos);
  if (!shouldSend({ now: pos.at, lastSentAt: last?.sentAt ?? null, moving, lastMoving: last?.moving ?? null })) {
    last = last ? { ...last, lat: pos.lat, lng: pos.lng, at: pos.at } : null;
    return 'skipped';
  }
  const ping: Ping = {
    user_id: share.userId,
    lat: pos.lat,
    lng: pos.lng,
    accuracy: pos.accuracy ?? null,
    battery: await batteryLevel(),
    moving,
    updated_at: new Date(pos.at).toISOString(),
  };
  last = { lat: pos.lat, lng: pos.lng, at: pos.at, moving, sentAt: pos.at };
  await Promise.all([
    broadcast(share.tripId, ping),
    insert('last_locations', {
      id: ids.lastLocation(share.tripId, share.userId),
      trip_id: share.tripId,
      user_id: share.userId,
      lat: ping.lat,
      lng: ping.lng,
      accuracy: ping.accuracy,
      battery: ping.battery,
      moving: ping.moving,
      updated_at: ping.updated_at,
    }),
  ]);
  return 'sent';
}

export function resetSender() {
  last = null;
}
