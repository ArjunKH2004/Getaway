// Every 15 minutes (cron): remind members who haven't voted on ideas whose deadline is near.
import { json } from '../_shared/cors.ts';
import { drainOutbox } from '../_shared/push.ts';
import { adminClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization') ?? '';
  if (auth !== `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) return json({ error: 'Forbidden' }, 403);
  const db = adminClient();
  const { data: queued, error } = await db.rpc('queue_vote_reminders');
  if (error) return json({ error: error.message }, 500);
  const delivered = await drainOutbox(db);
  return json({ queued, ...delivered });
});
