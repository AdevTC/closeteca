import { addDays } from './demo';
import { formatSize } from './sizes';
import { daysSince, type WearIndex } from './stats';
import type { ExitReason, Garment, GarmentStatus, ISODate, Retirement } from './types';

/**
 * The clean-out review ("¿Le das salida?"): garments you haven't worn in six months get asked
 * whether they still earn their place. You keep them (and aren't asked again for six months),
 * store them for the season, sell them or give them away. Garments that leave keep their history
 * in a list of their own.
 */

export const EXIT_REASONS: readonly ExitReason[] = ['sold', 'donated', 'gifted', 'recycled'];

/** Six months without wearing it. */
export const IDLE_DAYS = 180;
/** "I'll keep it" quiets the question for another six months. */
export const KEEP_DAYS = 180;

/** Out of the closet for now, so not a question of wearing it. */
const AWAY: readonly GarmentStatus[] = ['stored', 'lent', 'tailor'];

/** Days since you last wore it; never worn, since you bought it or added it. */
export function idleDays(g: Garment, index: WearIndex, today: ISODate): number {
  const since = index.last.get(g.id) ?? g.purchase?.date ?? g.createdAt.slice(0, 10);
  return Math.max(0, daysSince(since, today) ?? 0);
}

/** Garments to ask about, the longest forgotten first. */
export function exitCandidates(garments: Garment[], index: WearIndex, today: ISODate, days = IDLE_DAYS): Garment[] {
  return garments
    .filter((g) => !g.retired && !AWAY.includes(g.status) && !(g.keepUntil && g.keepUntil > today) && idleDays(g, index, today) >= days)
    .map((g) => ({ g, idle: idleDays(g, index, today) }))
    .sort((a, b) => b.idle - a.idle || a.g.name.localeCompare(b.g.name))
    .map(({ g }) => g);
}

/** "I'll keep it": not asked about again for six months. */
export const keepFor = (today: ISODate): Pick<Garment, 'keepUntil'> => ({ keepUntil: addDays(today, KEEP_DAYS) });

/** The garment as it leaves the closet: no longer lent or planned to wear, the reason kept. */
export function retire(g: Garment, retirement: Retirement): Garment {
  const price = retirement.reason === 'sold' && retirement.price !== undefined && retirement.price >= 0 ? Math.round(retirement.price * 100) / 100 : undefined;
  return {
    ...g,
    retired: { date: retirement.date, reason: retirement.reason, ...(price !== undefined ? { price } : {}) },
    status: g.status === 'lent' ? 'available' : g.status,
    lentTo: undefined,
    keepUntil: undefined,
  };
}

/** Back in the closet (it was a mistake, or it came back). */
export function unretire(g: Garment): Garment {
  const { retired: _gone, ...rest } = g;
  return rest;
}

export type Condition = 'new' | 'like_new' | 'good';

/** How a buyer would describe it, from how often you wore it. */
export function conditionFor(wears: number): Condition {
  if (wears <= 0) return 'new';
  return wears <= 5 ? 'like_new' : 'good';
}

export interface PriceRange {
  low: number;
  high: number;
  currency: string;
}

/** Share of the price it paid that second-hand clothes usually fetch, by condition. */
const RESALE_SHARE: Record<Condition, number> = { new: 0.6, like_new: 0.45, good: 0.3 };

/**
 * A fair second-hand price: a share of what you paid by condition (from the wears, or as you
 * describe it), 15 % less for each full year since you bought it, never under 15 % of the price.
 * Undefined without a price.
 */
export function suggestedPrice(g: Garment, wears: number, today: ISODate, condition = conditionFor(wears)): PriceRange | undefined {
  const paid = g.purchase?.price;
  if (paid === undefined || !(paid > 0)) return undefined;
  const years = Math.floor((daysSince(g.purchase?.date ?? g.createdAt.slice(0, 10), today) ?? 0) / 365);
  const share = Math.max(0.15, RESALE_SHARE[condition] * 0.85 ** Math.max(0, years));
  const mid = paid * share;
  const low = Math.max(1, Math.round(mid * 0.85));
  const high = Math.max(low + 1, Math.round(mid * 1.15));
  return { low, high, currency: g.purchase?.currency ?? 'EUR' };
}

/** A translation function: the app passes its own; keys are in the i18n dictionaries. */
export type Translate = (key: string, vars?: Record<string, string | number>) => string;

export interface ListingDraft {
  title: string;
  description: string;
  condition: Condition;
  price?: PriceRange;
}

const plain = (s: string) =>
  s
    .toLocaleLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

/**
 * A ready-to-paste ad for a second-hand app (Vinted, Wallapop…): title with the brand and size,
 * and a description with the condition, size, colours, fabric and shop. Nothing personal: no
 * notes, no wear count, no price paid.
 */
export function listingDraft(g: Garment, wears: number, today: ISODate, t: Translate, condition = conditionFor(wears)): ListingDraft {
  const size = formatSize(g.size);
  const brandInName = !!g.brand && plain(g.name).includes(plain(g.brand));
  const title = [g.name, g.brand && !brandInName ? g.brand : '', size ? t('sell.titleSize', { size }) : ''].filter(Boolean).join(' ');

  const colours = [...new Set(g.colors.map((c) => c.family))].map((f) => t(`color.${f}`));
  const fit = g.fit === 'small' || g.fit === 'large' ? ` ${t(`sell.fit_${g.fit}`)}` : '';
  const store = g.purchase?.store;
  const lines = [
    t(`sell.condition_${condition}`),
    g.brand ? t('sell.brandLine', { brand: g.brand }) : '',
    size ? t('sell.sizeLine', { size }) + fit : '',
    colours.length ? t('sell.colourLine', { colours: colours.join(', ') }) : '',
    g.material ? t('sell.materialLine', { material: g.material }) : '',
    store && (!g.brand || plain(store) !== plain(g.brand)) ? t('sell.storeLine', { store }) : '',
  ].filter(Boolean);

  return { title, description: lines.join('\n'), condition, price: suggestedPrice(g, wears, today, condition) };
}

export interface ExitSummary {
  count: number;
  byReason: Record<ExitReason, number>;
  /** Money from sales, per currency. */
  earned: Record<string, number>;
}

/** What left the closet: how many for each reason and what the sales brought in. */
export function exitSummary(retired: Garment[]): ExitSummary {
  const byReason: Record<ExitReason, number> = { sold: 0, donated: 0, gifted: 0, recycled: 0 };
  const earned: Record<string, number> = {};
  let count = 0;
  for (const g of retired) {
    if (!g.retired) continue;
    count++;
    byReason[g.retired.reason]++;
    if (g.retired.reason === 'sold' && g.retired.price !== undefined) {
      const currency = g.purchase?.currency ?? 'EUR';
      earned[currency] = Math.round(((earned[currency] ?? 0) + g.retired.price) * 100) / 100;
    }
  }
  return { count, byReason, earned };
}

/** A price as typed: "25", "24,90" or "24.90"; undefined when empty, negative or not a number. */
export function parsePrice(text: string): number | undefined {
  const typed = text.trim().replace(',', '.');
  if (!typed) return undefined;
  const value = Number(typed);
  return Number.isFinite(value) && value >= 0 ? value : undefined;
}
