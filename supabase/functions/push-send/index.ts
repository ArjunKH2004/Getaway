// Delivers queued notifications. Triggered by a Database Webhook on notification_outbox INSERT
// and by a 1-minute cron as a backstop. Requires the service-role key (server only).
import { json } from '../_shared/cors.ts';
import { drainOutbox } from '../_shared/push.ts';
import { adminClient } from '../_shared/supabase.ts';

Deno.serve(async (req) => {
  const auth = req.headers.get('Authorization') ?? '';
  if (auth !== `Bearer ${Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')}`) return json({ error: 'Forbidden' }, 403);
  const result = await drainOutbox(adminClient());
  return json(result);
});
