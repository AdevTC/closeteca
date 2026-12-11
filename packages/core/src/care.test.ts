import { describe, expect, it } from 'vitest';

import { careFor, hangToDry, inferCare, normaliseCare, toneOf, washLoads } from './care';
import type { Garment } from './types';

const garment = (id: string, over: Partial<Garment> = {}): Garment => ({
  id,
  name: id,
  category: 'tshirt',
  colors: [{ hex: '#3C7BD9', family: 'blue' }],
  pattern: 'solid',
  seasons: ['summer'],
  formality: 1,
  styles: ['minimal'],
  status: 'basket',
  wearsSinceWash: 1,
  visibility: 'friends',
  createdAt: '2026-01-01T10:00:00.000Z',
  updatedAt: '2026-01-01T10:00:00.000Z',
  ...over,
});

const WHITE = [{ hex: '#F4F3EF', family: 'white' as const }];
const CREAM = [{ hex: '#ECE3CF', family: 'cream' as const }];
const NAVY = [{ hex: '#202B4F', family: 'navy' as const }];
const BURGUNDY = [{ hex: '#6B2030', family: 'burgundy' as const }];
const GREY = [{ hex: '#8C8F95', family: 'grey' as const }];

describe('toneOf', () => {
  it('sorts by how a colour runs, not by its name', () => {
    expect(toneOf({ colors: WHITE })).toBe('white');
    expect(toneOf({ colors: CREAM })).toBe('white');
    expect(toneOf({ colors: NAVY })).toBe('dark');
    expect(toneOf({ colors: BURGUNDY })).toBe('dark');
    expect(toneOf({ colors: GREY })).toBe('colour');
    expect(toneOf({ colors: [...WHITE, ...NAVY] })).toBe('colour');
    expect(toneOf({ colors: [] })).toBe('colour');
  });
});

describe('inferCare', () => {
  it('reads the material in any of the six languages', () => {
    expect(inferCare(garment('a', { category: 'sweater', material: 'Lana merino' }))).toEqual({ wash: 'hand', dryer: false });
    expect(inferCare(garment('b', { category: 'shirt', material: 'Seide' }))).toEqual({ wash: 'hand', dryer: false });
    expect(inferCare(garment('c', { category: 'sweater', material: '100 % laine' }))).toEqual({ wash: 'hand', dryer: false });
    expect(inferCare(garment('d', { category: 'jacket', material: 'Cuero' }))).toEqual({ wash: 'dryClean', dryer: false });
    expect(inferCare(garment('e', { category: 'jacket', material: 'Wolle' }))).toEqual({ wash: 'dryClean', dryer: false });
    expect(inferCare(garment('f', { category: 'sweater', material: 'Schurwolle' }))).toEqual({ wash: 'hand', dryer: false });
    // Baumwolle is cotton.
    expect(inferCare(garment('g', { material: 'Baumwolle' })).wash).toBe('machine');
  });

  it('sends tailored wool to the dry cleaner', () => {
    expect(inferCare(garment('a', { category: 'trousers', material: 'Lana', formality: 5 }))).toEqual({ wash: 'dryClean', dryer: false });
    expect(inferCare(garment('b', { category: 'trousers', material: 'Lana', formality: 2 }))).toEqual({ wash: 'hand', dryer: false });
  });

  it('sends coats to the dry cleaner and shoes and accessories to the sink', () => {
    expect(inferCare(garment('a', { category: 'coat' }))).toEqual({ wash: 'dryClean', dryer: false });
    expect(inferCare(garment('b', { category: 'sneakers' }))).toEqual({ wash: 'hand', dryer: false });
    expect(inferCare(garment('c', { category: 'bag' }))).toEqual({ wash: 'hand', dryer: false });
  });

  it('puts the rest in the machine: whites at 40 °C, the rest at 30 °C', () => {
    expect(inferCare(garment('a', { colors: WHITE, material: 'Algodón' }))).toEqual({ wash: 'machine', temp: 40, dryer: true });
    expect(inferCare(garment('b', { colors: NAVY, material: 'Piqué de algodón' }))).toEqual({ wash: 'machine', temp: 30, dryer: true });
    // Linen, stretch, knits and jeans shrink or lose their shape in the dryer.
    expect(inferCare(garment('c', { category: 'shirt', colors: WHITE, material: 'Lino' }))).toEqual({ wash: 'machine', temp: 40, dryer: false });
    expect(inferCare(garment('d', { category: 'jeans', colors: NAVY, material: 'Denim selvedge' }))).toEqual({ wash: 'machine', temp: 30, dryer: false });
    expect(inferCare(garment('e', { material: 'Algodón con elastano' }))).toMatchObject({ dryer: false });
  });

  it('does not mistake words that only start like a keyword', () => {
    // "ante" (suede) is short: only the whole word counts.
    expect(inferCare(garment('a', { material: 'Antelope print cotton' })).wash).toBe('machine');
  });
});

describe('careFor', () => {
  it('prefers what was filled in', () => {
    const care = { wash: 'machine' as const, temp: 60 as const, dryer: true };
    expect(careFor(garment('a', { care, material: 'Lana' }))).toEqual({ care, inferred: false });
    expect(careFor(garment('b', { material: 'Lana' })).inferred).toBe(true);
  });

  it('stores no temperature outside the machine', () => {
    expect(normaliseCare({ wash: 'hand', temp: 40, dryer: false })).toEqual({ wash: 'hand', dryer: false });
    expect(normaliseCare({ wash: 'machine', dryer: true })).toEqual({ wash: 'machine', temp: 30, dryer: true });
  });
});

describe('washLoads', () => {
  it('sorts the basket into loads, each at the lowest temperature in it', () => {
    const basket = [
      garment('white tee', { colors: WHITE }),
      garment('cream tee', { colors: CREAM, care: { wash: 'machine', temp: 30, dryer: true } }),
      garment('navy tee', { colors: NAVY }),
      garment('jeans', { category: 'jeans', colors: NAVY }),
      garment('grey hoodie', { category: 'hoodie', colors: GREY }),
      garment('wool jumper', { category: 'sweater', colors: CREAM, material: 'Lana merino' }),
      garment('coat', { category: 'coat', colors: GREY }),
      garment('sneakers', { category: 'sneakers', colors: WHITE }),
      garment('washable sneakers', { category: 'sneakers', colors: WHITE, care: { wash: 'machine', temp: 30, dryer: false } }),
    ];
    const loads = washLoads(basket);
    expect(loads.map((l) => [l.kind, l.temp, l.garments.map((g) => g.id), l.noDryer.map((g) => g.id)])).toEqual([
      ['white', 30, ['white tee', 'cream tee', 'washable sneakers'], ['washable sneakers']],
      ['dark', 30, ['navy tee', 'jeans'], ['jeans']],
      ['colour', 30, ['grey hoodie'], []],
      ['hand', undefined, ['wool jumper'], []],
      ['dryClean', undefined, ['coat'], []],
      ['apart', undefined, ['sneakers'], []],
    ]);
  });

  it('has nothing to say about an empty basket', () => {
    expect(washLoads([])).toEqual([]);
  });

  it('says what to hang up out of the washer', () => {
    const washer = [
      garment('tee'),
      garment('jeans', { category: 'jeans', colors: NAVY }),
      garment('wool jumper', { category: 'sweater', material: 'Lana' }),
      garment('coat', { category: 'coat' }),
    ];
    expect(hangToDry(washer).map((g) => g.id)).toEqual(['jeans', 'wool jumper']);
  });
});
