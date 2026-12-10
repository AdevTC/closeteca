import { describe, expect, it } from 'vitest';

import { familyDef } from './colors';
import { addDays, demoCloset, demoWearLogs } from './demo';
import { candidateGarment, checkPurchase, goesWith, isSimilar, wearsPerYear } from './purchase';
import type { ColorFamily, Garment, WearLog } from './types';

const today = '2026-12-10';
const now = `${today}T10:00:00.000Z`;
const closet = demoCloset(today);
const logs = demoWearLogs(closet, today);
const colour = (family: ColorFamily) => ({ hex: familyDef(family).hex, family });
const candidate = (cat: Garment['category'], family: ColorFamily, price?: number) => candidateGarment({ category: cat, color: colour(family), price }, now);
const byName = (name: string) => closet.find((g) => g.name === name)!;

describe('goesWith and isSimilar', () => {
  it('pairs neutral colours with anything and keeps formality and seasons close', () => {
    const navyTee = candidate('tshirt', 'navy');
    expect(goesWith(navyTee, byName('Vaqueros negros slim'))).toBe(true);
    // A summer short and a winter coat never meet.
    expect(goesWith(candidate('shorts', 'beige'), byName('Abrigo de lana camel'))).toBe(false);
    // Running T-shirt (1) with dress shoes (5).
    expect(goesWith(candidate('tshirt', 'black'), byName('Mocasines negros'))).toBe(false);
  });

  it('calls the same kind in the same colour and pattern similar', () => {
    expect(isSimilar(candidate('jeans', 'denim'), byName('Vaqueros rectos índigo'))).toBe(true);
    expect(isSimilar(candidate('trousers', 'denim'), byName('Vaqueros rectos índigo'))).toBe(false);
    expect(isSimilar(candidate('tshirt', 'white'), byName('Camiseta rayas bretonas'))).toBe(false);
  });
});

describe('checkPurchase', () => {
  it('says skip when you already have two like it', () => {
    // Two plain navy T-shirts already ("Camiseta marino" and the bottle green one, which reads navy).
    const check = checkPurchase(candidate('tshirt', 'navy', 15), closet, logs, today);
    expect(check.verdict).toBe('skip');
    expect(check.similar.map((id) => closet.find((g) => g.id === id)!.name).sort()).toEqual(['Camiseta marino', 'Camiseta verde botella']);
    // One plain white T-shirt: think about it.
    expect(checkPurchase(candidate('tshirt', 'white', 15), closet, logs, today).verdict).toBe('think');
  });

  it('says go for something versatile and new, with looks that include it', () => {
    const check = checkPurchase(candidate('shirt', 'burgundy', 50), closet, logs, today);
    expect(check.similar).toEqual([]);
    expect(check.matchShare).toBeGreaterThanOrEqual(0.5);
    expect(check.verdict).toBe('go');
    expect(check.outfits.length).toBeGreaterThan(0);
    for (const ids of check.outfits) expect(ids).toContain('candidate');
    expect(check.matches.map((m) => m.slot)).toEqual(['bottom', 'shoes', 'outer']);
  });

  it('says go when it fills a hole, whatever else', () => {
    const noShoes = closet.filter((g) => !['sneakers', 'boots', 'dress_shoes', 'sandals'].includes(g.category));
    const check = checkPurchase(candidate('sneakers', 'white', 90), noShoes, logs, today);
    expect(check.fillsGap).toBe('shoes');
    expect(check.verdict).toBe('go');
  });

  it('dresses a summer piece in summer, even in December', () => {
    const check = checkPurchase(candidate('shorts', 'navy', 30), closet, logs, today);
    expect(check.outfits.length).toBeGreaterThan(0);
  });

  it('works on an empty closet', () => {
    const check = checkPurchase(candidate('tshirt', 'navy', 15), [], [], today);
    expect(check).toMatchObject({ matches: [], matchShare: 0, similar: [], fillsGap: 'tops', outfits: [], wearsPerYear: null, costPerWear: undefined, verdict: 'go' });
  });
});

describe('wearsPerYear', () => {
  const tees = closet.filter((g) => g.category === 'tshirt');
  const log = (i: number, ids: string[]): WearLog => ({ id: `l${i}`, date: addDays(today, -i), garmentIds: ids });

  it('needs two weeks of history', () => {
    const few = Array.from({ length: 13 }, (_, i) => log(i, [tees[0]!.id]));
    expect(wearsPerYear(candidate('tshirt', 'navy'), closet, few, today)).toBeNull();
  });

  it('shares the wears of its kind with it, per logged day, over a year', () => {
    // A T-shirt every logged day, over 20 days: one in (tees + 1) of those days would be the new one.
    const daily = Array.from({ length: 20 }, (_, i) => log(i, [tees[i % tees.length]!.id]));
    expect(wearsPerYear(candidate('tshirt', 'navy'), closet, daily, today)).toBe(Math.round((1 / (tees.length + 1)) * 365));
    const check = checkPurchase(candidate('tshirt', 'navy', 20), closet, daily, today);
    expect(check.costPerWear).toBeCloseTo(20 / Math.round((1 / (tees.length + 1)) * 365));
  });

  it('falls back to the slot when you have none of that kind', () => {
    const daily = Array.from({ length: 20 }, (_, i) => log(i, [tees[0]!.id]));
    const tops = closet.filter((g) => ['tshirt', 'polo', 'shirt', 'sweater', 'hoodie'].includes(g.category));
    expect(wearsPerYear(candidate('tshirt', 'navy'), tops.filter((g) => g.category !== 'tshirt'), daily, today)).toBe(0);
    expect(wearsPerYear(candidate('dress', 'navy'), closet, daily, today)).toBeNull();
  });

  it('leaves old history out', () => {
    const old = Array.from({ length: 30 }, (_, i) => log(100 + i, [tees[0]!.id]));
    expect(wearsPerYear(candidate('tshirt', 'navy'), closet, old, today)).toBeNull();
  });
});
