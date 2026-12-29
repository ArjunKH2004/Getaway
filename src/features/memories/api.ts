import { db } from '../../db/powersync';
import { insert, remove } from '../../db/mutations';
import { analytics } from '../../lib/analytics';
import { supabase } from '../../lib/supabase';
import { uuidv4 } from '../../lib/uuid';
import { compress } from '../uploads/photos';
import { cancelUpload, enqueueUpload } from '../uploads/queue';

export interface NewPhoto {
  uri: string;
  width?: number;
  height?: number;
}

/** Each photo: re-encoded (≤2048 px, metadata incl. GPS dropped), a memory row now, upload queued. */
export async function addMemories(tripId: string, userId: string, photos: NewPhoto[], opts: { day: string | null; caption?: string; wifiOnly: boolean }) {
  for (const p of photos) {
    const prepared = await compress(p.uri, { width: p.width, height: p.height }, 2048, 0.8);
    const id = uuidv4();
    await insert('memories', {
      id,
      trip_id: tripId,
      user_id: userId,
      photo_path: null,
      caption: opts.caption?.trim() || null,
      day: opts.day,
      place_name: null,
      keep_location: false,
    });
    await enqueueUpload({
      bucket: 'memories',
      path: `${tripId}/${userId}/${id}.jpg`,
      localUri: prepared.uri,
      contentType: 'image/jpeg',
      target: { table: 'memories', id, column: 'photo_path' },
      wifiOnly: opts.wifiOnly,
    });
  }
  analytics.track('memory_added', { count: photos.length });
}

export async function addNote(tripId: string, userId: string, caption: string, day: string | null) {
  await insert('memories', { trip_id: tripId, user_id: userId, photo_path: null, caption: caption.trim(), day, place_name: null, keep_location: false });
  analytics.track('memory_added', { count: 0 });
}

export async function deleteMemory(m: { id: string; photo_path: string | null }) {
  const job = await db.getOptional<{ id: string }>('SELECT id FROM upload_queue WHERE target_id = ?', [m.id]);
  if (job) await cancelUpload(job.id);
  if (m.photo_path) await supabase.storage.from('memories').remove([m.photo_path]).catch(() => undefined);
  await remove('memories', m.id);
}

export async function photoCount(tripId: string): Promise<number> {
  const r = await db.get<{ n: number }>("SELECT count(*) AS n FROM memories WHERE trip_id = ? AND (photo_path IS NOT NULL OR id IN (SELECT target_id FROM upload_queue))", [tripId]);
  return r.n;
}
