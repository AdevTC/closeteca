// Limits of an imported order, as ORDER_TEXT_MAX and ORDER_MAX_ITEMS in @closeteca/core
// (backend-parity.test.ts checks they agree).

/** The most text an order may have: the phone never sends more. */
export const ORDER_TEXT_MAX = 30_000;
/** The most garments taken from one order. */
export const ORDER_MAX_ITEMS = 40;
