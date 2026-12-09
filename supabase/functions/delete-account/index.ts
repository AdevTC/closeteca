// Deletes the caller's account: their stored images first, then the auth user. Every table row
// goes with it (profiles cascade from auth.users, everything else cascades from profiles).
// Required by the App Store and Google Play for apps that let people create accounts.

import type { SupabaseClient } from 'npm:@supabase/supabase-js@2.120.0';

import { adminClient, callerOf, corsHeaders, fail, json } from '../_shared/http.ts';

const BUCKETS = ['garments', 'scans'] as const;

/** Every object under `${userId}/` in a bucket (the storage API lists one folder level at a time). */
async function listAll(admin: SupabaseClient, bucket: string, prefix: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 1000) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 1000, offset });
    if (error) throw error;
    for (const item of data) {
      const path = `${prefix}/${item.name}`;
      // Folders come back without an id.
      if (item.id === null) paths.push(...(await listAll(admin, bucket, path)));
      else paths.push(path);
    }
    if (data.length < 1000) return paths;
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
  if (req.method !== 'POST') return fail('bad_request', 405);

  const user = await callerOf(req);
  if (!user) return fail('unauthorized', 401);

  const admin = adminClient();
  try {
    for (const bucket of BUCKETS) {
      const paths = await listAll(admin, bucket, user.id);
      for (let i = 0; i < paths.length; i += 500) {
        const { error } = await admin.storage.from(bucket).remove(paths.slice(i, i + 500));
        if (error) throw error;
      }
    }
    const { error } = await admin.auth.admin.deleteUser(user.id);
    if (error) throw error;
    return json({ deleted: true });
  } catch (e) {
    console.error('delete-account failed', e);
    return fail('internal', 500);
  }
});
