/**
 * Offline photo upload queue (receipts, memories). Files wait on the device; when online they go to
 * Supabase Storage at "<trip>/<user>/<file>", then the owning row's column is set to the path
 * (a normal local write that syncs). Failed uploads keep retrying up to MAX_ATTEMPTS, then show
 * "failed" with a manual retry.
 */
import NetInfo from '@react-native-community/netinfo';
import { db } from '../../db/powersync';
import { update } from '../../db/mutations';
import type { SyncedTable, UploadJob } from '../../db/schema';
import { supabase } from '../../lib/supabase';
import { uuidv4 } from '../../lib/uuid';
import { discard, persistForUpload, readBytes } from './files';

export const MAX_ATTEMPTS = 8;

export interface EnqueueInput {
  bucket: 'receipts' | 'memories' | 'avatars';
  path: string;
  localUri: string;
  contentType: string;
  target: { table: SyncedTable; id: string; column: string };
  wifiOnly?: boolean;
}

export async function enqueueUpload(input: EnqueueInput): Promise<string> {
  const id = uuidv4();
  const stored = await persistForUpload(input.localUri, `${id}.jpg`);
  await db.execute(
    `INSERT INTO upload_queue (id, bucket, path, local_uri, content_type, target_table, target_id, target_column, wifi_only, attempts, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`,
    [id, input.bucket, input.path, stored, input.contentType, input.target.table, input.target.id, input.target.column, input.wifiOnly ? 1 : 0, new Date().toISOString()],
  );
  void processUploads();
  return id;
}

let running = false;

export async function processUploads(): Promise<void> {
  if (running) return;
  running = true;
  try {
    const net = await NetInfo.fetch();
    if (net.isConnected === false) return;
    const onWifi = net.type === 'wifi' || net.type === 'ethernet' || net.type === 'unknown';
    const jobs = await db.getAll<UploadJob>('SELECT * FROM upload_queue WHERE attempts < ? ORDER BY created_at', [MAX_ATTEMPTS]);
    for (const job of jobs) {
      if (job.wifi_only && !onWifi) continue;
      try {
        const bytes = await readBytes(job.local_uri!);
        const { error } = await supabase.storage.from(job.bucket!).upload(job.path!, bytes, {
          contentType: job.content_type ?? 'image/jpeg',
          upsert: true,
        });
        if (error) throw error;
        await update(job.target_table as SyncedTable, job.target_id!, { [job.target_column!]: job.path });
        await db.execute('DELETE FROM upload_queue WHERE id = ?', [job.id]);
        discard(job.local_uri!);
      } catch (e) {
        await db.execute('UPDATE upload_queue SET attempts = attempts + 1, last_error = ? WHERE id = ?', [
          e instanceof Error ? e.message : String(e),
          job.id,
        ]);
      }
    }
  } finally {
    running = false;
  }
}

export async function retryUpload(jobId: string) {
  await db.execute('UPDATE upload_queue SET attempts = 0, last_error = NULL WHERE id = ?', [jobId]);
  void processUploads();
}

export async function cancelUpload(jobId: string) {
  const job = await db.getOptional<UploadJob>('SELECT * FROM upload_queue WHERE id = ?', [jobId]);
  if (job?.local_uri) discard(job.local_uri);
  await db.execute('DELETE FROM upload_queue WHERE id = ?', [jobId]);
}

/** Start processing when connectivity returns. Call once at startup. */
export function startUploadWorker(): () => void {
  void processUploads();
  return NetInfo.addEventListener((s) => {
    if (s.isConnected) void processUploads();
  });
}

/** Signed URL for showing a private photo (cached by expo-image). */
export async function signedUrl(bucket: string, path: string, seconds = 3600): Promise<string | null> {
  const { data } = await supabase.storage.from(bucket).createSignedUrl(path, seconds);
  return data?.signedUrl ?? null;
}
