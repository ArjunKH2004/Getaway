// Permanently deletes the signed-in user's account (DPDP erasure).
//   1. Organizer/owner roles pass to another member (or empty trips are deleted).
//   2. The user's files are removed from Storage.
//   3. The auth user is deleted; their rows cascade. Shared expenses stay for
//      the rest of the group, shown as "former member".
//
// POST { confirm: "DELETE" }   (with the user's Authorization header)
import { handle, HttpError, json } from "../_shared/http.ts";
import { adminClient, requireUser } from "../_shared/supabase.ts";

Deno.serve(handle(async (req, body) => {
  const { userId } = await requireUser(req);
  if (body.confirm !== "DELETE") throw new HttpError(400, 'Send { "confirm": "DELETE" } to delete the account');

  const admin = adminClient();
  const { data: objects, error } = await admin.rpc("prepare_account_deletion", { p_user: userId });
  if (error) throw error;

  const byBucket = new Map<string, string[]>();
  for (const o of (objects ?? []) as Array<{ bucket_id: string; object_name: string }>) {
    byBucket.set(o.bucket_id, [...(byBucket.get(o.bucket_id) ?? []), o.object_name]);
  }
  for (const [bucket, names] of byBucket) {
    for (let i = 0; i < names.length; i += 1000) {
      const { error: sErr } = await admin.storage.from(bucket).remove(names.slice(i, i + 1000));
      if (sErr) console.error("storage cleanup", bucket, sErr.message);
    }
  }

  const { error: dErr } = await admin.auth.admin.deleteUser(userId);
  if (dErr) throw dErr;
  return json({ deleted: true });
}));
