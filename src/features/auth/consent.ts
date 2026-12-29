/** Consent records (DPDP): one row per grant, withdrawn by setting withdrawn_at. */
import { db } from '../../db/powersync';
import { insert, update } from '../../db/mutations';

export type ConsentPurpose = 'terms' | 'location' | 'photos' | 'notifications' | 'analytics' | 'marketing';

/** Bump when the notice text for a purpose changes; users are asked again. */
export const NOTICE_VERSIONS: Record<ConsentPurpose, string> = {
  terms: '2026-11-1',
  location: '2026-11-1',
  photos: '2026-11-1',
  notifications: '2026-11-1',
  analytics: '2026-11-1',
  marketing: '2026-11-1',
};

export async function hasConsent(userId: string, purpose: ConsentPurpose): Promise<boolean> {
  const row = await db.getOptional<{ id: string }>(
    `SELECT id FROM consents WHERE user_id = ? AND purpose = ? AND notice_version = ? AND withdrawn_at IS NULL LIMIT 1`,
    [userId, purpose, NOTICE_VERSIONS[purpose]],
  );
  return !!row;
}

export async function grantConsent(userId: string, purpose: ConsentPurpose): Promise<void> {
  if (await hasConsent(userId, purpose)) return;
  await insert('consents', {
    user_id: userId,
    purpose,
    notice_version: NOTICE_VERSIONS[purpose],
    granted_at: new Date().toISOString(),
  });
}

export async function withdrawConsent(userId: string, purpose: ConsentPurpose): Promise<void> {
  const rows = await db.getAll<{ id: string }>(
    `SELECT id FROM consents WHERE user_id = ? AND purpose = ? AND withdrawn_at IS NULL`,
    [userId, purpose],
  );
  for (const r of rows) await update('consents', r.id, { withdrawn_at: new Date().toISOString() });
}
