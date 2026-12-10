import { demoPublicHandles, demoPublicProfile, isHandleLike, isoDate, parsePublicProfile, type Locale, type PublicProfile } from '@closeteca/core';
import { cacheLife } from 'next/cache';

/** Server-only: the same project the app uses. Without it the page shows the sample people (demo mode). */
const SUPABASE_URL = process.env.SUPABASE_URL?.replace(/\/$/, '');
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY;

export const hasBackend = Boolean(SUPABASE_URL && SUPABASE_KEY);

/** Handles to prerender at build time. With a backend, one placeholder that renders as not found. */
export const prerenderHandles = (): string[] => (hasBackend ? ['_'] : demoPublicHandles('2026-01-01'));

const cleanHandle = (raw: string): string | null => {
  try {
    const handle = decodeURIComponent(raw).trim().toLowerCase();
    return isHandleLike(handle) ? handle : null;
  } catch {
    return null;
  }
};

/**
 * What closeteca.com/u/<handle> shows. Cached for a few minutes; errors are thrown, never cached.
 * `lang` only names the sample people's pieces: real ones are named by their owners.
 */
export async function getPublicProfile(raw: string, lang: Locale): Promise<PublicProfile | null> {
  'use cache';
  cacheLife('minutes');
  const handle = cleanHandle(raw);
  if (!handle) return null;
  if (!hasBackend) return demoPublicProfile(handle, isoDate(new Date()), lang);
  const headers: Record<string, string> = { apikey: SUPABASE_KEY!, 'Content-Type': 'application/json' };
  // Legacy anon keys are JWTs and go in Authorization too; publishable keys must not.
  if (SUPABASE_KEY!.startsWith('eyJ')) headers.Authorization = `Bearer ${SUPABASE_KEY}`;
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/public_profile`, { method: 'POST', headers, body: JSON.stringify({ target_handle: handle }) });
  if (!res.ok) throw new Error(`public_profile failed with ${res.status}`);
  return parsePublicProfile(await res.json());
}
