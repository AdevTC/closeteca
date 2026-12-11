import { luminance } from './colors';
import { slotOf } from './taxonomy';
import type { Care, Garment, WashMethod, WashTemp } from './types';

/** How each garment is washed, and the basket sorted into loads. */

export const WASH_METHODS: readonly WashMethod[] = ['machine', 'hand', 'dryClean'];
export const WASH_TEMPS: readonly WashTemp[] = [30, 40, 60];

// Words on a material that decide how it is washed, in the app's six languages. A material is
// free text ("Lana merino", "Piqué de algodón"), so it is matched word by word.
const LEATHER = ['leather', 'cuero', 'piel', 'cuir', 'pelle', 'leder', 'couro', 'pele', 'suede', 'ante', 'daim', 'scamosciato', 'wildleder', 'camurça'];
const DELICATE = ['wool', 'woollen', 'lana', 'laine', 'wolle', 'schurwolle', 'lammwolle', 'lã', 'merino', 'cashmere', 'cachemir', 'cachemira', 'cachemire', 'kaschmir', 'caxemira', 'silk', 'seda', 'soie', 'seta', 'seide', 'mohair', 'alpaca', 'angora'];
const NO_DRYER = ['linen', 'lino', 'lin', 'leinen', 'linho', 'elastane', 'elastano', 'elasthan', 'élasthanne', 'spandex', 'lycra'];

const words = (text: string | undefined) => (text ?? '').toLocaleLowerCase().split(/[^\p{L}]+/u).filter(Boolean);
/** A word counts when it is the keyword, or starts with a long one ("lanas", "wollen"). */
const mentions = (tokens: string[], keywords: readonly string[]) => tokens.some((w) => keywords.some((k) => w === k || (k.length >= 5 && w.startsWith(k))));

/** White and cream go with the whites; dark clothes with the darks; the rest together. */
export type Tone = 'white' | 'dark' | 'colour';
/** Below this luminance a colour runs like a dark one (navy, burgundy, denim, charcoal, olive). */
const DARK = 0.13;

function toneOfColour(c: Garment['colors'][number]): Tone {
  if (c.family === 'white' || c.family === 'cream') return 'white';
  return luminance(c.hex) < DARK ? 'dark' : 'colour';
}

/** The garment's tone for the washer; two tones (stripes, prints) wash with the colours. */
export function toneOf(g: Pick<Garment, 'colors'>): Tone {
  const tones = new Set(g.colors.map(toneOfColour));
  if (tones.size !== 1) return 'colour';
  return [...tones][0] ?? 'colour';
}

/**
 * What a garment's label most likely says, when it was never filled in: leather, coats and tailored
 * wool or silk to the dry cleaner, the rest of the wool and silk by hand, shoes and accessories by
 * hand too; everything else in the machine, whites at 40 °C and the rest at 30 °C, which no label
 * forbids. ("Baumwolle" is cotton: German compounds only count as wool when listed.)
 */
export function inferCare(g: Pick<Garment, 'category' | 'material' | 'colors'> & Partial<Pick<Garment, 'formality'>>): Care {
  const tokens = words(g.material);
  const slot = slotOf(g.category);
  const delicate = mentions(tokens, DELICATE);
  const tailored = (g.formality ?? 0) >= 4;
  if (mentions(tokens, LEATHER) || g.category === 'coat' || (delicate && (slot === 'outer' || tailored))) return { wash: 'dryClean', dryer: false };
  if (delicate || slot === 'shoes' || slot === 'accessory') return { wash: 'hand', dryer: false };
  const dryer = !(mentions(tokens, NO_DRYER) || g.category === 'sweater' || g.category === 'jeans');
  return { wash: 'machine', temp: toneOf(g) === 'white' ? 40 : 30, dryer };
}

/** The garment's care, and whether it was worked out rather than filled in. */
export function careFor(g: Pick<Garment, 'care' | 'category' | 'material' | 'colors'> & Partial<Pick<Garment, 'formality'>>): { care: Care; inferred: boolean } {
  return g.care ? { care: g.care, inferred: false } : { care: inferCare(g), inferred: true };
}

/** A care as stored: no temperature outside the machine, and 30, 40 or 60 °C in it. */
export function normaliseCare(care: Care): Care {
  if (care.wash !== 'machine') return { wash: care.wash, dryer: care.dryer };
  return { wash: 'machine', temp: WASH_TEMPS.includes(care.temp as WashTemp) ? care.temp : 30, dryer: care.dryer };
}

export type LoadKind = Tone | 'hand' | 'dryClean' | 'apart';
export const LOAD_ORDER: readonly LoadKind[] = ['white', 'dark', 'colour', 'hand', 'dryClean', 'apart'];

export interface WashLoad {
  kind: LoadKind;
  garments: Garment[];
  /** Machine loads: the lowest temperature any garment in it allows. */
  temp?: WashTemp;
  /** Machine loads: the ones to hang up instead of putting in the dryer. */
  noDryer: Garment[];
}

/**
 * The basket as loads: machine washes by tone (at the lowest temperature in each), hand washes,
 * the dry cleaner, and shoes and accessories nobody told us how to wash, which are cleaned apart.
 */
export function washLoads(garments: Garment[]): WashLoad[] {
  const loads = new Map<LoadKind, WashLoad>();
  for (const g of garments) {
    const { care, inferred } = careFor(g);
    const slot = slotOf(g.category);
    const kind: LoadKind =
      inferred && (slot === 'shoes' || slot === 'accessory') ? 'apart' : care.wash === 'machine' ? toneOf(g) : care.wash;
    const load = loads.get(kind) ?? { kind, garments: [], noDryer: [] };
    load.garments.push(g);
    if (care.wash === 'machine') load.temp = Math.min(load.temp ?? 60, care.temp ?? 30) as WashTemp;
    if (care.wash === 'machine' && !care.dryer) load.noDryer.push(g);
    loads.set(kind, load);
  }
  return LOAD_ORDER.map((k) => loads.get(k)).filter((l): l is WashLoad => !!l);
}

/** Out of the washer: what has to be hung up rather than put in the dryer (not the dry cleaner's). */
export function hangToDry<G extends Garment>(garments: G[]): G[] {
  return garments.filter((g) => {
    const { care } = careFor(g);
    return !care.dryer && care.wash !== 'dryClean';
  });
}
