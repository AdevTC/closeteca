import { familyDef } from './colors';
import type { Garment, StyleArchetype } from './types';

export const ARCHETYPES: readonly StyleArchetype[] = [
  'minimal',
  'streetwear',
  'classic',
  'smart_casual',
  'sporty',
  'preppy',
  'workwear',
  'bohemian',
] as const;

export interface StyleDNA {
  /** Archetype → share 0..1 (sums to 1). */
  scores: Record<StyleArchetype, number>;
  primary: StyleArchetype;
  secondary?: StyleArchetype;
  /** Share of neutral colors in the closet. */
  neutralShare: number;
  /** Mean formality 1..5. */
  formality: number;
  /** 0..1 — how many distinct statement colors you play with. */
  colorBoldness: number;
}

/**
 * Infer a style profile from the closet. Each garment votes for its own style tags; the closet's
 * palette and formality add soft signals (lots of neutrals → minimal, high formality → classic).
 */
export function computeStyleDNA(garments: Garment[]): StyleDNA {
  const raw = Object.fromEntries(ARCHETYPES.map((a) => [a, 0])) as Record<StyleArchetype, number>;
  if (garments.length === 0) {
    return { scores: { ...raw, minimal: 1 }, primary: 'minimal', neutralShare: 0, formality: 0, colorBoldness: 0 };
  }

  let neutrals = 0;
  let formalitySum = 0;
  const statementFamilies = new Set<string>();
  for (const g of garments) {
    const weight = g.favorite ? 1.5 : 1;
    for (const s of g.styles) raw[s] += weight / Math.max(1, g.styles.length);
    const primary = g.colors[0];
    if (primary && familyDef(primary.family).neutral) neutrals++;
    else if (primary) statementFamilies.add(primary.family);
    formalitySum += g.formality;
  }

  const n = garments.length;
  const neutralShare = neutrals / n;
  const formality = formalitySum / n;
  raw.minimal += neutralShare * n * 0.35;
  raw.classic += Math.max(0, formality - 3) * n * 0.2;
  raw.sporty += Math.max(0, 2 - formality) * n * 0.15;
  raw.bohemian += Math.max(0, statementFamilies.size - 3) * 0.4;

  const total = Object.values(raw).reduce((a, b) => a + b, 0) || 1;
  const scores = Object.fromEntries(ARCHETYPES.map((a) => [a, raw[a] / total])) as Record<StyleArchetype, number>;
  const ranked = [...ARCHETYPES].sort((a, b) => scores[b] - scores[a]);
  const primary = ranked[0]!;
  const second = ranked[1];
  return {
    scores,
    primary,
    secondary: second && scores[second] >= 0.15 ? second : undefined,
    neutralShare,
    formality,
    colorBoldness: Math.min(1, statementFamilies.size / 6),
  };
}
