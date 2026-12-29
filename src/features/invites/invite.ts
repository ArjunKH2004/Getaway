import { db } from '../../db/powersync';
import { insert } from '../../db/mutations';
import type { Invite } from '../../db/schema';
import { getRandomValues } from '../../lib/random';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; // no look-alikes (0/O, 1/l/I)

/** 8 random characters ≈ 46 bits: unguessable for invite links. */
export function generateInviteCode(length = 8): string {
  const bytes = getRandomValues(new Uint8Array(length * 2));
  let out = '';
  for (let i = 0; out.length < length && i < bytes.length; i++) {
    const b = bytes[i]!;
    if (b < 256 - (256 % ALPHABET.length)) out += ALPHABET[b % ALPHABET.length];
  }
  while (out.length < length) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export type InviteTarget = { kind: 'group'; id: string } | { kind: 'trip'; id: string };

/** Reuse my active invite for this target, or create one (works offline; link works once synced). */
export async function getOrCreateInvite(target: InviteTarget, userId: string): Promise<Invite> {
  const col = target.kind === 'group' ? 'group_id' : 'trip_id';
  const existing = await db.getOptional<Invite>(
    `SELECT * FROM invites WHERE ${col} = ? AND created_by = ? AND revoked_at IS NULL
       AND (expires_at IS NULL OR expires_at > ?) ORDER BY created_at DESC LIMIT 1`,
    [target.id, userId, new Date().toISOString()],
  );
  if (existing) return existing;
  const code = generateInviteCode();
  const id = await insert('invites', {
    code,
    [col]: target.id,
    created_by: userId,
    uses: 0,
  });
  return (await db.get<Invite>('SELECT * FROM invites WHERE id = ?', [id]))!;
}

export async function revokeInvite(inviteId: string) {
  const { update } = await import('../../db/mutations');
  await update('invites', inviteId, { revoked_at: new Date().toISOString() });
}

export function shareText(name: string, link: string, kind: 'group' | 'trip'): string {
  return kind === 'trip' ? `Join our trip on Getaway: ${name} ${link}` : `Join our travel group on Getaway: ${name} ${link}`;
}
