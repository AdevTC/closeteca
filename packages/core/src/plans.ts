import type { Profile } from './types';

export type PlanTier = 'free' | 'pro' | 'pro_plus';

/** How many garments the free plan keeps (docs/VISION.md). Pro and Pro+ have no limit. */
export const FREE_GARMENT_LIMIT = 150;

/** From this many places left, the scan screen starts counting them down. */
export const ROOM_WARNING = 20;

type PlanFields = Pick<Profile, 'plan' | 'planExpiresAt'>;

/** What the database raises when a free closet is full (supabase/migrations/*_garment_limit.sql). */
export const GARMENT_LIMIT_ERROR = 'garment_limit_reached';

/** A PostgREST error for a garment that doesn't fit: it waits in the outbox for room. */
export function isGarmentLimitError(e: unknown): boolean {
  const err = e as { code?: string; message?: string } | null;
  return err?.code === 'P0001' && String(err.message ?? '').includes(GARMENT_LIMIT_ERROR);
}

/** A paid plan that hasn't expired. */
export function isPaidPlan(profile: PlanFields, now = Date.now()): boolean {
  return !!profile.plan && profile.plan !== 'free' && (!profile.planExpiresAt || Date.parse(profile.planExpiresAt) > now);
}

/** How many more garments fit in the closet; null when there's no limit. */
export function garmentRoom(profile: PlanFields, count: number, now = Date.now()): number | null {
  return isPaidPlan(profile, now) ? null : Math.max(0, FREE_GARMENT_LIMIT - count);
}

/**
 * Scan results that start unticked: the ones already excluded (duplicates) plus, when the closet
 * is nearly full, whatever doesn't fit, from the end of the list.
 */
export function overflowing<T extends { id: string }>(items: T[], excluded: ReadonlySet<string>, room: number | null): Set<string> {
  const out = new Set(excluded);
  if (room === null) return out;
  const kept = items.filter((g) => !excluded.has(g.id));
  for (const g of kept.slice(room)) out.add(g.id);
  return out;
}
