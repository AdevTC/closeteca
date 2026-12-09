import { category } from './taxonomy';
import type { Garment, GarmentStatus } from './types';

/** Things a person can do to a garment's laundry/availability state. */
export type LaundryAction =
  | 'wear'
  | 'toBasket'
  | 'startWash'
  | 'finishWash'
  | 'iron'
  | 'lend'
  | 'giveBack'
  | 'toTailor'
  | 'fromTailor'
  | 'store'
  | 'unstore'
  | 'markClean';

/** Statuses in which the garment is physically in the closet and wearable. */
export const WEARABLE: readonly GarmentStatus[] = ['available', 'worn'];

/** Statuses that make up the "laundry" view, in the order clothes move through them. */
export const LAUNDRY_FLOW: readonly GarmentStatus[] = ['basket', 'washing', 'ironing'];

export function isWearable(g: Pick<Garment, 'status'>): boolean {
  return WEARABLE.includes(g.status);
}

export function wearsBeforeWash(g: Pick<Garment, 'category' | 'wearsBeforeWash'>): number {
  return g.wearsBeforeWash ?? category(g.category).wearsBeforeWash;
}

export function needsIroning(g: Pick<Garment, 'category' | 'needsIroning'>): boolean {
  return g.needsIroning ?? category(g.category).ironing;
}

/** Remaining wears before the garment needs a wash. */
export function wearsLeft(g: Pick<Garment, 'category' | 'wearsBeforeWash' | 'wearsSinceWash'>): number {
  return Math.max(0, wearsBeforeWash(g) - g.wearsSinceWash);
}

/** Which actions make sense from the current state (drives the action sheet). */
export function availableActions(g: Pick<Garment, 'status' | 'category' | 'needsIroning'>): LaundryAction[] {
  switch (g.status) {
    case 'available':
      return ['wear', 'toBasket', 'lend', 'toTailor', 'store'];
    case 'worn':
      return ['wear', 'toBasket', 'markClean', 'lend'];
    case 'basket':
      return ['startWash', 'markClean'];
    case 'washing':
      return ['finishWash'];
    case 'ironing':
      return ['iron'];
    case 'lent':
      return ['giveBack'];
    case 'tailor':
      return ['fromTailor'];
    case 'stored':
      return ['unstore'];
  }
}

export class InvalidTransitionError extends Error {
  constructor(
    readonly from: GarmentStatus,
    readonly action: LaundryAction,
  ) {
    super(`Cannot "${action}" a garment that is "${from}"`);
  }
}

export interface TransitionOptions {
  lentTo?: string;
  now?: Date;
}

/**
 * Pure state transition. Returns a new garment; never mutates.
 * Wearing past the threshold drops the garment straight into the basket.
 */
export function transition<G extends Garment>(g: G, action: LaundryAction, opts: TransitionOptions = {}): G {
  if (!availableActions(g).includes(action)) throw new InvalidTransitionError(g.status, action);
  const updatedAt = (opts.now ?? new Date()).toISOString();
  const next = (patch: Partial<Garment>): G => ({ ...g, ...patch, updatedAt });

  switch (action) {
    case 'wear': {
      const wears = g.wearsSinceWash + 1;
      return next({ wearsSinceWash: wears, status: wears >= wearsBeforeWash(g) ? 'basket' : 'worn' });
    }
    case 'toBasket':
      return next({ status: 'basket' });
    case 'startWash':
      return next({ status: 'washing' });
    case 'finishWash':
      return next({ status: needsIroning(g) ? 'ironing' : 'available', wearsSinceWash: 0 });
    case 'iron':
    case 'markClean':
      return next({ status: 'available', wearsSinceWash: 0 });
    case 'lend':
      return next({ status: 'lent', lentTo: opts.lentTo });
    case 'giveBack':
      return next({ status: 'basket', lentTo: undefined });
    case 'toTailor':
      return next({ status: 'tailor' });
    case 'fromTailor':
    case 'unstore':
      return next({ status: 'available' });
    case 'store':
      return next({ status: 'stored' });
  }
}

/** Bulk helper for the laundry screen: "wash everything in the basket". */
export function transitionMany<G extends Garment>(items: G[], ids: Set<string>, action: LaundryAction, opts?: TransitionOptions): G[] {
  return items.map((g) => (ids.has(g.id) && availableActions(g).includes(action) ? transition(g, action, opts) : g));
}

export interface LaundrySummary {
  basket: number;
  washing: number;
  ironing: number;
  wearable: number;
  unavailable: number;
}

export function laundrySummary(items: Pick<Garment, 'status'>[]): LaundrySummary {
  const s: LaundrySummary = { basket: 0, washing: 0, ironing: 0, wearable: 0, unavailable: 0 };
  for (const g of items) {
    if (g.status === 'basket') s.basket++;
    else if (g.status === 'washing') s.washing++;
    else if (g.status === 'ironing') s.ironing++;
    if (isWearable(g)) s.wearable++;
    else s.unavailable++;
  }
  return s;
}
