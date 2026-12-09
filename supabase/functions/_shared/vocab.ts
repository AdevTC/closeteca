// Closed vocabularies the AI must answer in. Mirrors packages/core/src/types.ts; the core test
// suite fails if the two drift apart. Plain TypeScript with no imports, so Node can read it too.

export const CATEGORY_IDS = [
  'tshirt', 'polo', 'shirt', 'sweater', 'hoodie', 'jacket', 'coat',
  'jeans', 'trousers', 'shorts', 'skirt', 'dress',
  'sneakers', 'boots', 'dress_shoes', 'sandals',
  'cap', 'bag', 'accessory',
] as const;

export const PATTERNS = ['solid', 'striped', 'checked', 'printed', 'denim', 'knit'] as const;

export const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;

export const STYLES = ['minimal', 'streetwear', 'classic', 'smart_casual', 'sporty', 'preppy', 'workwear', 'bohemian'] as const;

export const OCCASIONS = ['everyday', 'work', 'date', 'party', 'sport', 'travel', 'formal'] as const;

export const STATUSES = ['available', 'worn', 'basket', 'washing', 'ironing', 'lent', 'tailor', 'stored'] as const;

/** Statuses you can still put on today. */
export const WEARABLE_STATUSES = ['available', 'worn'] as const;

export type CategoryId = (typeof CATEGORY_IDS)[number];
