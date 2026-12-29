import { createClient, type SupabaseClient } from 'jsr:@supabase/supabase-js@2';

/** Client acting as the calling user (RLS applies). */
export function userClient(req: Request): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  });
}

/** Service-role client (bypasses RLS). Server-only. */
export function adminClient(): SupabaseClient {
  return createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
    auth: { persistSession: false },
  });
}

export async function requireUser(req: Request): Promise<{ id: string } | null> {
  const { data, error } = await userClient(req).auth.getUser();
  if (error || !data.user) return null;
  return { id: data.user.id };
}
