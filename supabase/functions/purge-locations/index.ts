// Daily (cron): delete live positions and location shares 24 h after each trip ends.
import { json } from '../_shared/cors.ts';
import { adminClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  if (req.headers.get('Authorization') !== `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) return json({ error: 'Forbidden' }, 403);
  const db = adminClient();
  const { data, error } = await db.rpc('purge_expired_locations');
  if (error) return json({ error: error.message }, 500);
  const { data: plusExpired } = await db.rpc('expire_plus');
  return json({ deleted: data, plusExpired });
});
