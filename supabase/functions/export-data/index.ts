// "Download my data": everything Getaway holds about the caller, as JSON, with 7-day links to
// their own photos and receipts. Runs as the user (RLS), so it can only ever export what they may see
// of themselves; other people's rows are limited to what's needed for context (names on shared trips).
import { corsHeaders, json } from '../_shared/cors.ts';
import { userClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  const sb = userClient(req);
  const { data: me } = await sb.auth.getUser();
  if (!me.user) return json({ error: 'Sign in first' }, 401);
  const uid = me.user.id;
  const pick = async (table: string, col: string, val = uid) => (await sb.from(table).select('*').eq(col, val)).data ?? [];

  const [profile, contacts, settings, consents, groups, trips, ideas, votes, plan, todos, expenses, shares, settlements, shares_loc, sos, memories, purchases, tokens] =
    await Promise.all([
      pick('profiles', 'id'), pick('profile_contacts', 'id'), pick('user_settings', 'id'), pick('consents', 'user_id'),
      pick('group_members', 'user_id'), pick('trip_members', 'user_id'), pick('ideas', 'created_by'), pick('votes', 'user_id'),
      pick('plan_items', 'created_by'), pick('todos', 'created_by'), pick('expenses', 'created_by'), pick('expense_shares', 'user_id'),
      sb.from('settlements').select('*').or(`from_user.eq.${uid},to_user.eq.${uid}`).then((r) => r.data ?? []),
      pick('location_shares', 'user_id'), pick('sos_alerts', 'user_id'), pick('memories', 'user_id'), pick('purchases', 'user_id'), pick('push_tokens', 'user_id'),
    ]);

  const link = async (bucket: string, path: string | null) => (path ? (await sb.storage.from(bucket).createSignedUrl(path, 7 * 24 * 3600)).data?.signedUrl ?? null : null);
  const photoLinks = await Promise.all(memories.map(async (m: { id: string; photo_path: string | null }) => ({ memory_id: m.id, url: await link('memories', m.photo_path) })));
  const receiptLinks = await Promise.all(expenses.map(async (e: { id: string; receipt_path: string | null }) => ({ expense_id: e.id, url: await link('receipts', e.receipt_path) })));

  return json(
    {
      exported_at: new Date().toISOString(),
      account: { id: uid, email: me.user.email, created_at: me.user.created_at },
      profile, contacts, settings, consents,
      memberships: { groups, trips },
      content: { ideas, votes, plan_items: plan, todos, expenses, expense_shares: shares, settlements, memories },
      location: { shares: shares_loc, note: 'Only the latest position is kept while sharing; none are stored after sharing stops.' },
      sos_alerts: sos,
      purchases,
      devices: tokens.map((t: { platform: string; updated_at: string }) => ({ platform: t.platform, updated_at: t.updated_at })),
      files: { photos: photoLinks, receipts: receiptLinks, links_expire_in_days: 7 },
    },
    200,
    { 'Content-Disposition': 'attachment; filename="getaway-my-data.json"' },
  );
});
