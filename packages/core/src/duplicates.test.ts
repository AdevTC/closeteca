import { describe, expect, it } from 'vitest';

import { demoCloset, demoScanResult } from './demo';
import { DUPLICATE_LIKELY, duplicateScore, findDuplicate, type Comparable } from './duplicates';
import { imageSignature, signatureSimilarity } from './signature';
import type { Garment } from './types';

type Paint = (x: number, y: number) => [number, number, number];

/**
 * A synthetic cut-out: an ellipse of "garment" on a transparent background. `squash` changes its
 * shape (a folded or hung garment), `paint` its colours.
 */
function cutout(width: number, height: number, paint: Paint, squash = 1, background: [number, number, number] = [0, 0, 0]): Uint8Array {
  const px = new Uint8Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const dx = (x + 0.5 - width / 2) / (width / 2);
      const dy = ((y + 0.5 - height / 2) / (height / 2)) * squash;
      const inside = dx * dx + dy * dy <= 1;
      const [r, g, b] = inside ? paint(x / width, y / height) : background;
      px.set([r, g, b, inside ? 255 : 0], (y * width + x) * 4);
    }
  }
  return px;
}

const plain =
  (rgb: [number, number, number], shift = 0): Paint =>
  () =>
    rgb.map((v) => Math.min(255, v + shift)) as [number, number, number];
const stripes =
  (a: [number, number, number], b: [number, number, number]): Paint =>
  (_x, y) =>
    Math.floor(y * 12) % 2 ? a : b;

const NAVY: [number, number, number] = [31, 42, 77];
const RED: [number, number, number] = [178, 40, 48];
const CREAM: [number, number, number] = [240, 235, 222];

const sig = (w: number, h: number, paint: Paint, squash = 1, bg?: [number, number, number]) => imageSignature(cutout(w, h, paint, squash, bg), w, h)!;

describe('image signature', () => {
  it('needs some garment to describe', () => {
    expect(imageSignature(new Uint8Array(40 * 40 * 4), 40, 40)).toBeNull();
    expect(imageSignature(new Uint8Array(10), 40, 40)).toBeNull();
    expect(sig(40, 40, plain(NAVY))).toMatch(/^[A-Za-z0-9+/]+=*$/);
  });

  it("doesn't depend on the resolution or on what's behind the cut-out", () => {
    const small = sig(200, 240, stripes(NAVY, CREAM));
    expect(signatureSimilarity(small, sig(500, 600, stripes(NAVY, CREAM)))).toBeGreaterThan(0.97);
    expect(sig(200, 240, stripes(NAVY, CREAM), 1, [255, 0, 255])).toBe(small);
  });

  it('treats an opaque picture as all garment', () => {
    const w = 60;
    const px = new Uint8Array(w * w * 4).map((_, i) => (i % 4 === 3 ? 255 : i % 4 === 0 ? 200 : 30));
    expect(imageSignature(px, w, w)).not.toBeNull();
  });

  it('matches the same garment folded and in other light, not a different one', () => {
    const shirt = sig(300, 360, plain(NAVY));
    const again = signatureSimilarity(shirt, sig(420, 260, plain(NAVY, 10), 1.6))!;
    const red = signatureSimilarity(shirt, sig(300, 360, plain(RED)))!;
    const striped = signatureSimilarity(shirt, sig(300, 360, stripes(NAVY, CREAM)))!;
    expect(again).toBeGreaterThan(0.8);
    expect(red).toBeLessThan(0.35);
    expect(striped).toBeLessThan(again - 0.25);
  });

  it("won't compare what it can't read", () => {
    const shirt = sig(100, 100, plain(NAVY));
    expect(signatureSimilarity(shirt, 'not base64!')).toBeUndefined();
    expect(signatureSimilarity(shirt, btoa('\u0009abc'))).toBeUndefined();
  });
});

const base: Comparable = { name: 'Camiseta marino', category: 'tshirt', colors: [{ hex: '#202B4F', family: 'navy' }], pattern: 'solid' };
const owned = (c: Comparable): Garment => ({ id: 'owned', seasons: [], formality: 2, styles: [], status: 'available', wearsSinceWash: 0, visibility: 'private', createdAt: '', updatedAt: '', ...c });
/** What the scan would say about `found` if the closet held only `mine`. */
const verdict = (found: Comparable, mine: Comparable) => findDuplicate(found, [owned(mine)])?.confidence;
const rescan = { ...base, colors: [{ hex: '#263052', family: 'navy' as const }] };

describe('duplicate verdict', () => {
  it('never pairs different categories', () => {
    expect(duplicateScore(base, { ...base, category: 'polo' })).toBe(0);
    expect(verdict(base, { ...base, category: 'polo' })).toBeUndefined();
  });

  it('only asks when nothing but the description matches', () => {
    expect(duplicateScore(rescan, base)).toBeGreaterThanOrEqual(DUPLICATE_LIKELY);
    expect(verdict(rescan, base)).toBe('possible');
    expect(verdict({ ...base, name: 'Camiseta marino de algodón' }, { ...base, name: 'Camiseta azul marino lisa' })).toBe('possible');
    expect(verdict({ ...base, name: 'Camiseta lisa' }, { ...base, name: 'Camiseta oversize' })).toBeUndefined();
    // The category's name says nothing, in any language: these share only that word.
    expect(verdict({ ...base, name: 'Maglietta basica' }, { ...base, name: 'Maglietta oversize' })).toBeUndefined();
    expect(verdict({ ...base, name: 'T-Shirt aus Leinen' }, { ...base, name: 'T-Shirt mit Print' })).toBeUndefined();
    expect(verdict({ ...base, name: 'T-Shirt Marine weiß' }, { ...base, name: 'T-Shirt marine weiss' })).toBe('possible');
  });

  it('lets the brand decide', () => {
    const veja: Comparable = { name: 'Zapatillas blancas', category: 'sneakers', colors: [{ hex: '#F4F4F1', family: 'white' }], pattern: 'solid', brand: 'Veja' };
    expect(verdict(veja, { ...veja, brand: 'Converse' })).toBeUndefined();
    expect(verdict(veja, { ...veja, brand: 'VEJA' })).toBe('likely');
    expect(verdict({ ...rescan, brand: "Levi's" }, { ...base, brand: 'levis' })).toBe('likely');
  });

  it('trusts the pictures over matching words', () => {
    const navy = { ...base, imageSignature: sig(300, 360, plain(NAVY)) };
    expect(verdict(navy, { ...base, imageSignature: sig(380, 300, plain(NAVY, 8), 1.4) })).toBe('likely');
    expect(verdict(navy, { ...base, imageSignature: sig(300, 360, plain(RED)) })).toBeUndefined();
    expect(verdict(navy, { ...base, imageSignature: sig(300, 360, stripes(NAVY, CREAM)) })).toBe('possible');
  });
});

describe('find duplicate', () => {
  const closet = demoCloset('2026-12-09');

  it('spots the closet garment a demo scan finds again, and nothing else', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const found = demoScanResult(seed, '2026-12-09', closet);
      const again = found.filter((g) => closet.some((c) => c.name === g.name));
      expect(again).toHaveLength(1);
      for (const g of found) {
        const match = findDuplicate(g, closet);
        if (g === again[0]) expect(match).toMatchObject({ garment: { name: g.name }, confidence: 'likely' });
        else expect(match).toBeUndefined();
      }
    }
  });

  it('skips the garment itself and an empty closet', () => {
    const shirt = closet[0]!;
    expect(findDuplicate(shirt, [shirt])).toBeUndefined();
    expect(findDuplicate(shirt, [])).toBeUndefined();
  });

  it('keeps the old demo scan without a closet', () => {
    expect(demoScanResult(7, '2026-12-09').every((g) => !findDuplicate(g, closet))).toBe(true);
  });
});
