import { describe, expect, it } from 'vitest';
import {
  computeStyleDNA,
  demoCloset,
  demoWearLogs,
  filterGarments,
  fitVerdict,
  forecastUrl,
  forgotten,
  generateOutfits,
  indexWears,
  InvalidTransitionError,
  isWearable,
  missingForOutfit,
  nearestFamily,
  planWeek,
  shoeToEu,
  slotOf,
  sortGarments,
  syntheticForecast,
  transition,
  wearStreak,
  en,
  es,
  type Garment,
} from './index';

const TODAY = '2026-12-09';
const closet = demoCloset(TODAY);
const byName = (name: string) => closet.find((g) => g.name === name)!;

describe('demo closet', () => {
  it('matches the founder example: 12 t-shirts, 4 polos, 2 shirts, 7 trousers', () => {
    const count = (cats: string[]) => closet.filter((g) => cats.includes(g.category)).length;
    expect(count(['tshirt'])).toBe(12);
    expect(count(['polo'])).toBe(4);
    expect(count(['shirt'])).toBe(2);
    expect(count(['jeans', 'trousers', 'shorts'])).toBe(7);
  });
});

describe('laundry', () => {
  it('a t-shirt goes to the basket after one wear', () => {
    const shirt = byName('Camiseta blanca básica');
    const worn = transition(shirt, 'wear');
    expect(worn.status).toBe('basket');
    expect(worn.wearsSinceWash).toBe(1);
  });

  it('jeans survive several wears before the basket', () => {
    let jeans = byName('Vaqueros rectos índigo');
    for (let i = 0; i < 3; i++) jeans = transition(jeans, 'wear');
    expect(jeans.status).toBe('worn');
    expect(isWearable(jeans)).toBe(true);
    jeans = transition(jeans, 'wear');
    expect(jeans.status).toBe('basket');
  });

  it('shirts go through ironing after washing; t-shirts do not', () => {
    const shirt = transition(transition(transition(byName('Camisa oxford azul'), 'toBasket'), 'startWash'), 'finishWash');
    expect(shirt.status).toBe('ironing');
    expect(transition(shirt, 'iron').status).toBe('available');
    const tee = transition(transition(transition(byName('Camiseta negra pesada'), 'toBasket'), 'startWash'), 'finishWash');
    expect(tee.status).toBe('available');
    expect(tee.wearsSinceWash).toBe(0);
  });

  it('rejects impossible transitions', () => {
    expect(() => transition(byName('Camiseta negra pesada'), 'finishWash')).toThrow(InvalidTransitionError);
  });

  it('never mutates the input', () => {
    const g = byName('Camiseta marino');
    transition(g, 'wear');
    expect(g.status).toBe('available');
  });
});

describe('outfits', () => {
  const weather = { date: TODAY, tempMax: 12, tempMin: 4, precipitation: 10, condition: 'clear' as const };

  it('only uses wearable garments and forms a complete look', () => {
    const outfits = generateOutfits(closet, { date: TODAY, weather, seed: 3 }, 3);
    expect(outfits.length).toBe(3);
    const byId = new Map(closet.map((g) => [g.id, g]));
    for (const o of outfits) {
      const items = o.garmentIds.map((id) => byId.get(id)!);
      expect(items.every(isWearable)).toBe(true);
      const slots = items.map((g) => slotOf(g.category));
      expect(slots.includes('shoes')).toBe(true);
      expect(slots.includes('onepiece') || (slots.includes('top') && slots.includes('bottom'))).toBe(true);
    }
  });

  it('says which pieces a closet lacks for any outfit', () => {
    // A first scan: two T-shirts, a hoodie and a backpack. Clean, but nothing to wear below.
    expect(missingForOutfit([{ category: 'tshirt' }, { category: 'hoodie' }, { category: 'bag' }])).toEqual(['bottom']);
    expect(missingForOutfit([{ category: 'jeans' }])).toEqual(['top']);
    expect(missingForOutfit([{ category: 'bag' }])).toEqual(['top', 'bottom']);
    expect(missingForOutfit([{ category: 'dress' }])).toEqual([]);
    // The demo closet has everything; when it can't dress you, it's the laundry, not missing pieces.
    expect(missingForOutfit(closet)).toEqual([]);
  });

  it('adds outerwear when it is cold and avoids shorts', () => {
    const outfits = generateOutfits(closet, { date: TODAY, weather, seed: 9 }, 3);
    const byId = new Map(closet.map((g) => [g.id, g]));
    const cats = outfits.flatMap((o) => o.garmentIds.map((id) => byId.get(id)!.category));
    expect(cats).not.toContain('shorts');
    expect(outfits.some((o) => o.garmentIds.some((id) => slotOf(byId.get(id)!.category) === 'outer'))).toBe(true);
  });

  it('is deterministic for a seed and changes with another seed', () => {
    const a = generateOutfits(closet, { date: TODAY, weather, seed: 5 }, 3);
    const b = generateOutfits(closet, { date: TODAY, weather, seed: 5 }, 3);
    const c = generateOutfits(closet, { date: TODAY, weather, seed: 6 }, 3);
    expect(a).toEqual(b);
    expect(JSON.stringify(a)).not.toEqual(JSON.stringify(c));
  });

  it('respects a forced garment', () => {
    const jacket = byName('Cazadora vaquera');
    const outfits = generateOutfits(closet, { date: TODAY, weather, seed: 1, include: [jacket.id] }, 2);
    expect(outfits.every((o) => o.garmentIds.includes(jacket.id))).toBe(true);
  });

  it('still gives several different looks around a forced top', () => {
    const tee = byName('Camiseta blanca básica');
    const outfits = generateOutfits(closet, { date: TODAY, weather, seed: 1, include: [tee.id] }, 3);
    expect(outfits).toHaveLength(3);
    expect(outfits.every((o) => o.garmentIds.includes(tee.id))).toBe(true);
    const bottoms = outfits.map((o) => o.garmentIds.find((id) => slotOf(closet.find((g) => g.id === id)!.category) === 'bottom'));
    expect(new Set(bottoms).size).toBe(3);
  });

  it('returns nothing when there are no clean bottoms', () => {
    const dirty: Garment[] = closet.map((g) => (['jeans', 'trousers', 'shorts'].includes(g.category) ? { ...g, status: 'basket' } : g));
    expect(generateOutfits(dirty, { date: TODAY, weather, seed: 1 })).toEqual([]);
  });

  it('plans a week without repeating a t-shirt before it is washed', () => {
    const days = syntheticForecast(TODAY, 7).map((w) => ({ date: w.date, weather: w }));
    const plan = planWeek(closet, days, { seed: 11 });
    expect(plan).toHaveLength(7);
    const byId = new Map(closet.map((g) => [g.id, g]));
    const tees = plan.flatMap((d) => d.garmentIds).filter((id) => byId.get(id)!.category === 'tshirt');
    expect(new Set(tees).size).toBe(tees.length);
  });
});

describe('sizes', () => {
  const passport = [
    { slot: 'top' as const, size: { system: 'letter' as const, value: 'M' } },
    { slot: 'top' as const, brand: 'Carhartt WIP', size: { system: 'letter' as const, value: 'L' } },
    { slot: 'shoes' as const, size: { system: 'shoe_eu' as const, value: '43' } },
  ];
  it('matches letter sizes and prefers brand-specific entries', () => {
    expect(fitVerdict(passport, 'tshirt', { system: 'letter', value: 'M' })).toBe('fits');
    expect(fitVerdict(passport, 'tshirt', { system: 'letter', value: 'L' }, 'Carhartt WIP')).toBe('fits');
    expect(fitVerdict(passport, 'tshirt', { system: 'letter', value: 'XS' })).toBe('no');
  });
  it('converts shoe systems', () => {
    expect(shoeToEu({ system: 'shoe_uk', value: '9' })).toBe(42.5);
    expect(fitVerdict(passport, 'sneakers', { system: 'shoe_eu', value: '43' })).toBe('fits');
    expect(fitVerdict(passport, 'jeans', { system: 'waist', value: '32' })).toBe('unknown');
  });
});

describe('colors', () => {
  it('maps raw hex to the nearest family', () => {
    expect(nearestFamily('#FFFFFF')).toBe('white');
    expect(nearestFamily('#101010')).toBe('black');
    expect(nearestFamily('#C0302F')).toBe('red');
  });

  it('puts dark, pale and greyish colours where a person would', () => {
    const cases: Record<string, string> = {
      // Dark greens used to read as navy, greys as olive, light blue as beige, camel as orange.
      '#24553F': 'green',
      '#013220': 'green',
      '#55585F': 'grey',
      '#A9C1DE': 'blue',
      '#B08A5B': 'beige',
      // Pure and midnight navy stay navy; indigo is purple.
      '#000080': 'navy',
      '#0A1F44': 'navy',
      '#4B0082': 'purple',
      // Without hue, lightness decides; a faint warmth on a pale colour is cream.
      '#2B2B2B': 'black',
      '#BEBEBE': 'grey',
      '#F8F8FF': 'white',
      '#EDE6D6': 'cream',
      '#A0522D': 'brown',
      '#6F8FAF': 'denim',
      '#0047AB': 'blue',
      '#C71585': 'pink',
      '#FFA500': 'orange',
      '#4A5D23': 'olive',
      '#5E1916': 'burgundy',
    };
    for (const [hex, family] of Object.entries(cases)) expect([hex, nearestFamily(hex)]).toEqual([hex, family]);
  });
});

describe('stats, filters and style', () => {
  const logs = demoWearLogs(closet, TODAY);
  const index = indexWears(logs);

  it('finds forgotten garments', () => {
    const names = forgotten(closet, index, TODAY, 45).map((g) => g.name);
    expect(names).toContain('Polo granate');
    expect(names).not.toContain('Camiseta blanca básica');
  });

  it('computes a streak', () => {
    expect(wearStreak([{ id: '1', date: '2026-12-08', garmentIds: [] }, { id: '2', date: '2026-12-07', garmentIds: [] }], TODAY)).toBe(2);
  });

  it('filters by price, color and accent-insensitive search', () => {
    expect(filterGarments(closet, { query: 'camisa' }).length).toBeGreaterThan(0);
    expect(filterGarments(closet, { query: 'algodon' }).every((g) => g.material?.toLowerCase().includes('algodón'))).toBe(true);
    expect(filterGarments(closet, { priceMin: 100 }).every((g) => (g.purchase?.price ?? 0) >= 100)).toBe(true);
    expect(filterGarments(closet, { colors: ['denim'] }).every((g) => g.colors.some((c) => c.family === 'denim'))).toBe(true);
  });

  it('sorts by price', () => {
    const sorted = sortGarments(closet, 'priceDesc');
    expect(sorted[0]!.purchase!.price).toBeGreaterThanOrEqual(sorted[1]!.purchase!.price!);
  });

  it('derives a style DNA', () => {
    const dna = computeStyleDNA(closet);
    expect(Object.values(dna.scores).reduce((a, b) => a + b, 0)).toBeCloseTo(1);
    expect(['minimal', 'classic', 'smart_casual', 'streetwear']).toContain(dna.primary);
  });
});

describe('weather', () => {
  it('only tells Open-Meteo roughly where you are', () => {
    const url = forecastUrl({ latitude: 40.41678, longitude: -3.70379 });
    expect(url).toContain('latitude=40.4&longitude=-3.7&');
    expect(url).not.toContain('40.41');
  });
});

describe('i18n', () => {
  it('has the same keys in Spanish and English', () => {
    const keys = (o: object, prefix = ''): string[] =>
      Object.entries(o).flatMap(([k, v]) => (typeof v === 'string' ? [`${prefix}${k}`] : keys(v as object, `${prefix}${k}.`)));
    expect(keys(en).sort()).toEqual(keys(es).sort());
  });
});
