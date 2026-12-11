import type { PushPrefs } from './activity';
import type { PlanTier } from './plans';

/** ISO date (YYYY-MM-DD) */
export type ISODate = string;
/** ISO timestamp */
export type ISODateTime = string;

export type Locale = 'es' | 'en' | 'fr' | 'it' | 'de' | 'pt';

/** Where a garment sits on the body. Drives outfit composition. */
export type Slot = 'top' | 'bottom' | 'onepiece' | 'outer' | 'shoes' | 'accessory';

export type CategoryId =
  | 'tshirt'
  | 'polo'
  | 'shirt'
  | 'sweater'
  | 'hoodie'
  | 'jacket'
  | 'coat'
  | 'jeans'
  | 'trousers'
  | 'shorts'
  | 'skirt'
  | 'dress'
  | 'sneakers'
  | 'boots'
  | 'dress_shoes'
  | 'sandals'
  | 'cap'
  | 'bag'
  | 'accessory';

export type Pattern = 'solid' | 'striped' | 'checked' | 'printed' | 'denim' | 'knit';

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';

/** 1 = very casual (gym), 5 = formal (suit). */
export type Formality = 1 | 2 | 3 | 4 | 5;

export type StyleArchetype =
  | 'minimal'
  | 'streetwear'
  | 'classic'
  | 'smart_casual'
  | 'sporty'
  | 'preppy'
  | 'workwear'
  | 'bohemian';

/**
 * Lifecycle of a garment. `available` is the only state that can be picked by the outfit engine.
 *   available → worn (still wearable until wearsBeforeWash) → basket → washing → ironing? → available
 */
export type GarmentStatus =
  | 'available'
  | 'worn'
  | 'basket'
  | 'washing'
  | 'ironing'
  | 'lent'
  | 'tailor'
  | 'stored';

export type SizeSystem = 'letter' | 'eu' | 'us' | 'uk' | 'it' | 'fr' | 'waist' | 'shoe_eu' | 'shoe_us' | 'shoe_uk' | 'one';

export interface SizeSpec {
  system: SizeSystem;
  /** "M", "42", "W32 L32", "44.5" … */
  value: string;
}

export type Fit = 'small' | 'true' | 'large';

export interface GarmentColor {
  hex: string;
  /** Key into the color family list, e.g. "navy". */
  family: ColorFamily;
}

export type ColorFamily =
  | 'black'
  | 'white'
  | 'grey'
  | 'navy'
  | 'blue'
  | 'denim'
  | 'green'
  | 'olive'
  | 'brown'
  | 'beige'
  | 'cream'
  | 'red'
  | 'burgundy'
  | 'pink'
  | 'purple'
  | 'yellow'
  | 'orange'
  | 'multi';

export type Visibility = 'private' | 'friends' | 'public';

export interface Purchase {
  price?: number;
  currency?: string;
  date?: ISODate;
  store?: string;
  url?: string;
}

/** How the label says to wash it. */
export type WashMethod = 'machine' | 'hand' | 'dryClean';
export type WashTemp = 30 | 40 | 60;

export interface Care {
  wash: WashMethod;
  /** Machine only: the most the label allows, in °C. */
  temp?: WashTemp;
  /** Whether it can go in the tumble dryer. */
  dryer: boolean;
}

/** Why a garment left the closet. */
export type ExitReason = 'sold' | 'donated' | 'gifted' | 'recycled';

/** A garment you no longer have: it leaves the closet but keeps its history (wears, cost). */
export interface Retirement {
  date: ISODate;
  reason: ExitReason;
  /** What it sold for, in the purchase currency (EUR without one). */
  price?: number;
}

export interface Garment {
  id: string;
  name: string;
  category: CategoryId;
  brand?: string;
  colors: GarmentColor[];
  pattern: Pattern;
  material?: string;
  seasons: Season[];
  formality: Formality;
  styles: StyleArchetype[];
  size?: SizeSpec;
  fit?: Fit;
  purchase?: Purchase;
  /** Transparent cutout. When missing, the UI draws the garment from its attributes. */
  imageUri?: string;
  /** Object path of the cut-out in the private 'garments' bucket, once it lives on the server. */
  imagePath?: string;
  /** Colour and texture signature of the cut-out, for spotting duplicates (see signature.ts). */
  imageSignature?: string;
  status: GarmentStatus;
  /** Wears since last wash. */
  wearsSinceWash: number;
  /** Override of the category default. */
  wearsBeforeWash?: number;
  needsIroning?: boolean;
  lentTo?: string;
  visibility: Visibility;
  favorite?: boolean;
  notes?: string;
  /** As the label says; when missing, care.ts works it out from the material and the category. */
  care?: Care;
  /** "I'll keep it" in the clean-out review: not asked about again until this day. */
  keepUntil?: ISODate;
  /** Set when it left the closet; such garments are kept apart, in the history. */
  retired?: Retirement;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
}

export interface WearLog {
  id: string;
  date: ISODate;
  garmentIds: string[];
  outfitId?: string;
}

export interface Outfit {
  id: string;
  garmentIds: string[];
  name?: string;
  occasion?: Occasion;
  createdAt: ISODateTime;
  source: 'engine' | 'ai' | 'manual';
}

export type Occasion = 'everyday' | 'work' | 'date' | 'party' | 'sport' | 'travel' | 'formal';

export interface PlannedDay {
  date: ISODate;
  garmentIds: string[];
  occasion?: Occasion;
  locked?: boolean;
}

/** Per-brand size memory: "In Zara I'm an M in tops". */
export interface SizePassportEntry {
  brand?: string;
  slot: Slot;
  size: SizeSpec;
  fit?: Fit;
}

export interface Profile {
  name: string;
  handle: string;
  avatarHue: number;
  city?: string;
  sizePassport: SizePassportEntry[];
  /** Followers need your approval. Default true. */
  isPrivate?: boolean;
  /** Visibility for newly added garments. Default 'friends' (approved followers). */
  closetVisibility?: Visibility;
  /** Set by moderators: the social features are off; the closet keeps working. */
  suspendedAt?: string;
  /** Which activity reaches your phone. Default: everything but likes. */
  pushPrefs?: PushPrefs;
  /** Set by the server (subscriptions). Default 'free'. */
  plan?: PlanTier;
  /** When a paid plan ends; none while it renews. */
  planExpiresAt?: string;
  /** The version of the terms this account accepted (TERMS_VERSION). Set by the server only. */
  termsVersion?: string;
}

export type WeatherCondition = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface WeatherSnapshot {
  date: ISODate;
  tempMax: number;
  tempMin: number;
  /** Probability of precipitation, 0–100. */
  precipitation: number;
  condition: WeatherCondition;
}
