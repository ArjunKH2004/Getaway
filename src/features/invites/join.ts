import { db } from '../../db/powersync';
import { supabase } from '../../lib/supabase';

export interface InvitePreview {
  kind: 'trip' | 'group';
  group_id: string;
  group_name: string;
  trip_id: string | null;
  trip_name: string | null;
  destination_name: string | null;
  start_date: string | null;
  end_date: string | null;
  dates_fixed: boolean;
  organizer_name: string | null;
  member_count: number;
  valid: boolean;
}

export async function fetchInvitePreview(code: string): Promise<InvitePreview | null> {
  const { data, error } = await supabase.rpc('invite_preview', { p_code: code });
  if (error) throw new Error(error.message);
  const row = (data as InvitePreview[] | null)?.[0];
  return row ?? null;
}

/** Server-side check used only for the join gate (the local DB may not have synced yet). */
export async function isAdultConfirmed(userId: string): Promise<boolean> {
  const { data } = await supabase.from('profiles').select('is_adult_confirmed').eq('id', userId).maybeSingle();
  return !!data?.is_adult_confirmed;
}

export async function acceptInvite(code: string): Promise<{ group_id: string; trip_id: string | null }> {
  const { data, error } = await supabase.rpc('accept_invite', { p_code: code });
  if (error) throw new Error(error.message);
  return (data as { group_id: string; trip_id: string | null }[])[0]!;
}

/** Wait until the membership row has synced down so the next screen has data. */
export async function waitForMembership(kind: 'trip' | 'group', id: string, userId: string, timeoutMs = 15000) {
  const sql =
    kind === 'trip'
      ? 'SELECT 1 FROM trip_members WHERE trip_id = ? AND user_id = ?'
      : 'SELECT 1 FROM group_members WHERE group_id = ? AND user_id = ?';
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (await db.getOptional(sql, [id, userId])) return true;
    await new Promise((r) => setTimeout(r, 400));
  }
  return false;
}
