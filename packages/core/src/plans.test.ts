import { describe, expect, it } from 'vitest';

import { FREE_GARMENT_LIMIT, garmentRoom, isGarmentLimitError, isPaidPlan, overflowing } from './plans';
import { rowToProfile, type ProfileRow } from './sync';

const NOW = Date.parse('2026-12-09T12:00:00Z');

describe('plans', () => {
  it('only an unexpired paid plan counts as paid', () => {
    expect(isPaidPlan({}, NOW)).toBe(false);
    expect(isPaidPlan({ plan: 'free' }, NOW)).toBe(false);
    expect(isPaidPlan({ plan: 'pro' }, NOW)).toBe(true);
    expect(isPaidPlan({ plan: 'pro_plus', planExpiresAt: '2027-01-01T00:00:00Z' }, NOW)).toBe(true);
    expect(isPaidPlan({ plan: 'pro', planExpiresAt: '2026-12-01T00:00:00Z' }, NOW)).toBe(false);
  });

  it('counts the places left in the free closet', () => {
    expect(garmentRoom({}, 0, NOW)).toBe(FREE_GARMENT_LIMIT);
    expect(garmentRoom({ plan: 'free' }, 148, NOW)).toBe(2);
    expect(garmentRoom({ plan: 'free' }, 152, NOW)).toBe(0);
    expect(garmentRoom({ plan: 'pro' }, 900, NOW)).toBeNull();
  });

  it('unticks the scan results that don’t fit, after the duplicates', () => {
    const items = ['a', 'b', 'c', 'd', 'e'].map((id) => ({ id }));
    expect([...overflowing(items, new Set(['b']), 2)].sort()).toEqual(['b', 'd', 'e']);
    expect([...overflowing(items, new Set(), 0)].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    expect([...overflowing(items, new Set(['a']), null)]).toEqual(['a']);
    expect([...overflowing(items, new Set(), 10)]).toEqual([]);
  });

  it('recognises the database refusing a garment for the limit', () => {
    expect(isGarmentLimitError({ code: 'P0001', message: 'garment_limit_reached' })).toBe(true);
    expect(isGarmentLimitError({ code: 'P0001', message: 'something else' })).toBe(false);
    expect(isGarmentLimitError({ code: '23514', message: 'garment_limit_reached' })).toBe(false);
    expect(isGarmentLimitError(null)).toBe(false);
  });

  it('reads the plan from the profile row', () => {
    const row: ProfileRow = { id: 'u', handle: 'ana', name: 'Ana', avatar_hue: 1, city: null, locale: 'es', plan: 'pro', is_private: true, closet_visibility: 'friends', plan_expires_at: '2027-01-01T00:00:00Z' };
    const p = rowToProfile(row, []);
    expect(p.plan).toBe('pro');
    expect(p.planExpiresAt).toBe('2027-01-01T00:00:00Z');
    expect(rowToProfile({ ...row, plan: 'weird', plan_expires_at: null }, []).plan).toBe('free');
  });
});
