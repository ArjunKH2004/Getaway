// Hard delete of the caller's account (DPDP erasure). POST { confirm: "DELETE" }.
// 1) hand over / delete organized trips and groups, 2) delete my photos, receipts and avatar,
// 3) delete the auth user (all rows cascade).
import { corsHeaders, json } from '../_shared/cors.ts';
import { adminClient, requireUser } from '../_shared/supabase.ts';

async function removeFolder(db: ReturnType<typeof adminClient>, bucket: string, prefixes: string[]) {
  for (const prefix of prefixes) {
    const { data } = await db.storage.from(bucket).list(prefix, { limit: 1000 });
    const files = (data ?? []).filter((f) => f.id).map((f) => `${prefix}/${f.name}`);
    if (files.length) await db.storage.from(bucket).remove(files);
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const user = await requireUser(req);
  if (!user) return json({ error: 'Sign in first' }, 401);
  const body = await req.json().catch(() => null);
  if (body?.confirm !== 'DELETE') return json({ error: 'Confirmation missing' }, 400);
  const db = adminClient();

  const { data: trips } = await db.from('trip_members').select('trip_id').eq('user_id', user.id);
  const { data: summary, error } = await db.rpc('prepare_account_deletion', { p_user: user.id });
  if (error) return json({ error: error.message }, 500);

  const prefixes = (trips ?? []).map((t) => `${t.trip_id}/${user.id}`);
  await removeFolder(db, 'memories', prefixes);
  await removeFolder(db, 'receipts', prefixes);
  await removeFolder(db, 'avatars', [user.id]);

  const { error: delErr } = await db.auth.admin.deleteUser(user.id);
  if (delErr) return json({ error: delErr.message }, 500);
  return json({ ok: true, ...summary });
});
