import { hexToRgb, nearestFamily, rgbToHex } from './colors';
import { demoOriginal, demoText } from './demo-text';
import { rng } from './outfits';
import { category } from './taxonomy';
import type {
  CategoryId,
  Formality,
  Garment,
  GarmentStatus,
  ISODate,
  Locale,
  Pattern,
  Profile,
  SizeSpec,
  StyleArchetype,
  WearLog,
} from './types';

export function createId(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export function isoDate(d: Date): ISODate {
  return d.toISOString().slice(0, 10);
}

export function addDays(date: ISODate, days: number): ISODate {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return isoDate(d);
}

interface Seed {
  name: string;
  cat: CategoryId;
  hex: string;
  hex2?: string;
  pattern?: Pattern;
  brand: string;
  price: number;
  /** Months since purchase. */
  age: number;
  size: SizeSpec;
  styles: StyleArchetype[];
  formality?: Formality;
  material?: string;
  status?: GarmentStatus;
  url?: string;
  favorite?: boolean;
}

const L = (value: string): SizeSpec => ({ system: 'letter', value });
const W = (value: string): SizeSpec => ({ system: 'waist', value });
const S = (value: string): SizeSpec => ({ system: 'shoe_eu', value });

/**
 * The founder's example closet: 12 t-shirts, 7 trousers, 4 polos, 2 shirts,
 * plus the shoes and outerwear that make outfits possible.
 */
const MY_CLOSET: Seed[] = [
  // 12 t-shirts
  { name: 'Camiseta blanca básica', cat: 'tshirt', hex: '#F4F3EF', brand: 'Uniqlo', price: 14.9, age: 14, size: L('M'), styles: ['minimal'], material: 'Algodón', favorite: true },
  { name: 'Camiseta negra pesada', cat: 'tshirt', hex: '#1B1B1D', brand: 'COS', price: 29, age: 8, size: L('M'), styles: ['minimal', 'streetwear'], material: 'Algodón orgánico' },
  { name: 'Camiseta gris melange', cat: 'tshirt', hex: '#9C9EA3', brand: 'Uniqlo', price: 14.9, age: 20, size: L('M'), styles: ['minimal', 'sporty'], material: 'Algodón' },
  { name: 'Camiseta marino', cat: 'tshirt', hex: '#202B4F', brand: 'Massimo Dutti', price: 25.95, age: 6, size: L('M'), styles: ['classic', 'smart_casual'], material: 'Algodón pima' },
  { name: 'Camiseta rayas bretonas', cat: 'tshirt', hex: '#F3F0E8', hex2: '#1F2A4D', pattern: 'striped', brand: 'Armor Lux', price: 55, age: 26, size: L('M'), styles: ['preppy', 'classic'], material: 'Algodón', favorite: true },
  { name: 'Camiseta oliva', cat: 'tshirt', hex: '#5F6236', brand: 'Pull&Bear', price: 12.99, age: 4, size: L('M'), styles: ['workwear', 'streetwear'] },
  { name: 'Camiseta oversize logo', cat: 'tshirt', hex: '#E9E4D8', hex2: '#C73A3A', pattern: 'printed', brand: 'Carhartt WIP', price: 45, age: 11, size: L('L'), styles: ['streetwear'] },
  { name: 'Camiseta crudo', cat: 'tshirt', hex: '#ECE3CF', brand: 'Zara', price: 15.95, age: 2, size: L('M'), styles: ['minimal'], status: 'basket' },
  { name: 'Camiseta técnica running', cat: 'tshirt', hex: '#3C7BD9', brand: 'Nike', price: 35, age: 16, size: L('M'), styles: ['sporty'], formality: 1, material: 'Poliéster reciclado' },
  { name: 'Camiseta granate', cat: 'tshirt', hex: '#6B2030', brand: 'Zara', price: 12.95, age: 30, size: L('M'), styles: ['classic'], status: 'basket' },
  { name: 'Camiseta verde botella', cat: 'tshirt', hex: '#24553F', brand: 'Uniqlo', price: 14.9, age: 9, size: L('M'), styles: ['minimal', 'workwear'] },
  { name: 'Camiseta henley beis', cat: 'tshirt', hex: '#CDB892', brand: 'Massimo Dutti', price: 29.95, age: 13, size: L('M'), styles: ['smart_casual', 'workwear'], status: 'washing' },

  // 7 trousers
  { name: 'Vaqueros rectos índigo', cat: 'jeans', hex: '#2F4A73', pattern: 'denim', brand: "Levi's", price: 110, age: 22, size: W('32'), styles: ['classic', 'workwear'], material: 'Denim selvedge', favorite: true },
  { name: 'Vaqueros negros slim', cat: 'jeans', hex: '#232327', pattern: 'denim', brand: 'Zara', price: 29.95, age: 10, size: W('32'), styles: ['minimal', 'streetwear'] },
  { name: 'Vaqueros lavado claro', cat: 'jeans', hex: '#7E9CC0', pattern: 'denim', brand: 'Pull&Bear', price: 29.99, age: 5, size: W('31'), styles: ['streetwear'] },
  { name: 'Chinos beis', cat: 'trousers', hex: '#C8B48C', brand: 'Massimo Dutti', price: 49.95, age: 15, size: { system: 'eu', value: '42' }, styles: ['smart_casual', 'preppy'], status: 'ironing' },
  { name: 'Chinos marino', cat: 'trousers', hex: '#1F2A4D', brand: 'Uniqlo', price: 39.9, age: 7, size: { system: 'eu', value: '42' }, styles: ['smart_casual', 'classic'] },
  { name: 'Pantalón de traje gris', cat: 'trousers', hex: '#55585F', brand: 'Suitsupply', price: 99, age: 28, size: { system: 'eu', value: '48' }, styles: ['classic'], formality: 5, material: 'Lana' },
  { name: 'Pantalón corto chino', cat: 'shorts', hex: '#7A7F55', brand: 'COS', price: 45, age: 18, size: L('M'), styles: ['smart_casual'] },

  // 4 polos
  { name: 'Polo piqué blanco', cat: 'polo', hex: '#F6F5F1', brand: 'Lacoste', price: 95, age: 24, size: L('M'), styles: ['preppy', 'classic'], material: 'Piqué de algodón' },
  { name: 'Polo piqué marino', cat: 'polo', hex: '#1D2747', brand: 'Ralph Lauren', price: 109, age: 19, size: L('M'), styles: ['preppy'], favorite: true },
  { name: 'Polo punto verde', cat: 'polo', hex: '#2F5D4A', brand: 'Massimo Dutti', price: 45.95, age: 3, size: L('M'), styles: ['smart_casual'], material: 'Punto de algodón' },
  { name: 'Polo granate', cat: 'polo', hex: '#702635', brand: 'Fred Perry', price: 90, age: 34, size: L('M'), styles: ['preppy', 'streetwear'] },

  // 2 shirts
  { name: 'Camisa oxford azul', cat: 'shirt', hex: '#A9C1DE', brand: 'Massimo Dutti', price: 49.95, age: 12, size: L('M'), styles: ['classic', 'smart_casual'], material: 'Oxford de algodón', favorite: true },
  { name: 'Camisa de lino blanca', cat: 'shirt', hex: '#F2F0EA', brand: 'Zara', price: 35.95, age: 17, size: L('M'), styles: ['minimal', 'smart_casual'], material: 'Lino', status: 'lent' },

  // Layers
  { name: 'Jersey de punto crudo', cat: 'sweater', hex: '#E6DCC6', pattern: 'knit', brand: 'COS', price: 79, age: 13, size: L('M'), styles: ['minimal', 'classic'], material: 'Lana merino', status: 'basket' },
  { name: 'Sudadera gris', cat: 'hoodie', hex: '#8C8F95', brand: 'Champion', price: 60, age: 27, size: L('L'), styles: ['sporty', 'streetwear'] },
  { name: 'Cazadora vaquera', cat: 'jacket', hex: '#4D6E99', pattern: 'denim', brand: "Levi's", price: 100, age: 40, size: L('M'), styles: ['workwear', 'streetwear'] },
  { name: 'Sobrecamisa marrón', cat: 'jacket', hex: '#6D4B31', brand: 'Carhartt WIP', price: 139, age: 9, size: L('M'), styles: ['workwear'] },
  { name: 'Abrigo de lana camel', cat: 'coat', hex: '#B08A5B', brand: 'Massimo Dutti', price: 199, age: 23, size: L('M'), styles: ['classic'], formality: 4, material: 'Lana' },

  // Shoes
  { name: 'Zapatillas blancas', cat: 'sneakers', hex: '#F4F4F1', brand: 'Veja', price: 140, age: 16, size: S('43'), styles: ['minimal', 'streetwear'], favorite: true },
  { name: 'New Balance grises', cat: 'sneakers', hex: '#9A9CA2', brand: 'New Balance', price: 130, age: 6, size: S('43'), styles: ['streetwear', 'sporty'] },
  { name: 'Botas chelsea marrones', cat: 'boots', hex: '#5A3B26', brand: 'Clarks', price: 160, age: 25, size: S('43'), styles: ['classic', 'workwear'] },
  { name: 'Mocasines negros', cat: 'dress_shoes', hex: '#18181A', brand: 'Bowen', price: 189, age: 31, size: S('43'), styles: ['classic'], formality: 5 },

  { name: 'Gorra negra', cat: 'cap', hex: '#1E1E21', brand: 'New Era', price: 32, age: 12, size: { system: 'one', value: 'Única' }, styles: ['streetwear', 'sporty'] },
];

/** A sample piece, named in `locale` (the seeds are written in Spanish). */
export function seedToGarment(seed: Seed, today: ISODate, index: number, locale: Locale = 'es'): Garment {
  const def = category(seed.cat);
  const purchaseDate = addDays(today, -Math.round(seed.age * 30.4));
  const colors = [{ hex: seed.hex, family: seed.pattern === 'denim' ? ('denim' as const) : nearestFamily(seed.hex) }];
  if (seed.hex2) colors.push({ hex: seed.hex2, family: nearestFamily(seed.hex2) });
  return {
    id: `demo_${index.toString().padStart(2, '0')}`,
    name: demoText(seed.name, locale),
    category: seed.cat,
    brand: seed.brand,
    colors,
    pattern: seed.pattern ?? 'solid',
    material: seed.material && demoText(seed.material, locale),
    seasons: def.defaultSeasons,
    formality: seed.formality ?? def.defaultFormality,
    styles: seed.styles,
    size: seed.size.system === 'one' ? { ...seed.size, value: demoText(seed.size.value, locale) } : seed.size,
    fit: 'true',
    purchase: { price: seed.price, currency: 'EUR', date: purchaseDate, store: seed.brand, url: seed.url },
    status: seed.status ?? 'available',
    wearsSinceWash: seed.status === 'basket' ? def.wearsBeforeWash : 0,
    lentTo: seed.status === 'lent' ? 'Lucía' : undefined,
    visibility: 'friends',
    favorite: seed.favorite,
    createdAt: `${purchaseDate}T10:00:00.000Z`,
    updatedAt: `${today}T08:00:00.000Z`,
  };
}

export function demoCloset(today: ISODate, locale: Locale = 'es'): Garment[] {
  return MY_CLOSET.map((s, i) => seedToGarment(s, today, i, locale));
}

/**
 * The example closet in another language: renames the names, fabrics and sizes that are still as the
 * sample wrote them, in any language, and leaves alone whatever the user typed. Same array if nothing
 * changes.
 */
export function localizeDemo(garments: Garment[], locale: Locale): Garment[] {
  const say = (text: string) => {
    const original = demoOriginal(text);
    return original === undefined ? text : demoText(original, locale);
  };
  let changed = false;
  const out = garments.map((g) => {
    const name = say(g.name);
    const material = g.material && say(g.material);
    const size = g.size?.system === 'one' ? { ...g.size, value: say(g.size.value) } : g.size;
    if (name === g.name && material === g.material && size?.value === g.size?.value) return g;
    changed = true;
    return { ...g, name, material, size };
  });
  return changed ? out : garments;
}

/** ~5 weeks of plausible outfits so stats, streaks and "forgotten" look alive. */
export function demoWearLogs(garments: Garment[], today: ISODate): WearLog[] {
  const random = rng(42);
  const by = (pred: (g: Garment) => boolean) => garments.filter(pred);
  const tops = by((g) => ['tshirt', 'polo', 'shirt'].includes(g.category) && g.status !== 'lent');
  // A few tops are "forgotten": never picked in the log.
  // By their Spanish names, whatever language the closet is in.
  const named = (g: Garment) => demoOriginal(g.name) ?? g.name;
  const favouredTops = tops.filter((g) => !['Polo granate', 'Camiseta oversize logo', 'Camiseta técnica running'].includes(named(g)));
  const bottoms = by((g) => ['jeans', 'trousers'].includes(g.category) && named(g) !== 'Pantalón de traje gris');
  const shoes = by((g) => ['sneakers', 'boots'].includes(g.category));
  const layers = by((g) => ['sweater', 'jacket', 'coat', 'hoodie'].includes(g.category));

  const logs: WearLog[] = [];
  for (let back = 34; back >= 1; back--) {
    if (random() < 0.12) continue; // some days nobody logs anything
    const date = addDays(today, -back);
    const pick = <T>(xs: T[]) => xs[Math.floor(random() * xs.length)]!;
    const ids = [pick(favouredTops).id, pick(bottoms).id, pick(shoes).id];
    if (random() < 0.55) ids.push(pick(layers).id);
    logs.push({ id: `log_${date}`, date, garmentIds: ids });
  }
  return logs;
}

export const DEMO_PROFILE: Profile = {
  name: 'Alex',
  handle: 'alex',
  avatarHue: 352,
  city: 'Madrid',
  sizePassport: [
    { slot: 'top', size: { system: 'letter', value: 'M' } },
    { slot: 'top', brand: 'Carhartt WIP', size: { system: 'letter', value: 'L' }, fit: 'true' },
    { slot: 'bottom', size: { system: 'waist', value: '32' } },
    { slot: 'outer', size: { system: 'letter', value: 'M' } },
    { slot: 'shoes', size: { system: 'shoe_eu', value: '43' } },
  ],
};

export interface DemoFriend {
  id: string;
  name: string;
  handle: string;
  avatarHue: number;
  styleKey: StyleArchetype;
  closet: Garment[];
  /** Today's outfit, by garment id. */
  wornToday: string[];
}

export interface DemoListing {
  id: string;
  friendId: string;
  garment: Garment;
  price: number;
  condition: 'likeNew' | 'good';
}

const FRIENDS: Array<{ id: string; name: string; handle: string; hue: number; style: StyleArchetype; closet: Seed[]; today: number[] }> = [
  {
    id: 'f_lucia',
    name: 'Lucía',
    handle: 'lucia.vg',
    today: [0, 3, 2, 4],
    hue: 210,
    style: 'minimal',
    closet: [
      { name: 'Blazer negra', cat: 'jacket', hex: '#1C1C1F', brand: 'Mango', price: 69.99, age: 8, size: L('S'), styles: ['classic', 'minimal'], formality: 4, url: 'https://shop.mango.com' },
      { name: 'Vestido midi oliva', cat: 'dress', hex: '#5D6138', brand: 'COS', price: 115, age: 5, size: { system: 'eu', value: '36' }, styles: ['minimal'] },
      { name: 'Vaqueros wide leg', cat: 'jeans', hex: '#6F8DB5', pattern: 'denim', brand: 'Zara', price: 35.95, age: 3, size: W('27'), styles: ['streetwear'] },
      { name: 'Camiseta blanca', cat: 'tshirt', hex: '#F5F4F0', brand: 'Arket', price: 19, age: 10, size: L('S'), styles: ['minimal'] },
      { name: 'Mocasines burdeos', cat: 'dress_shoes', hex: '#5E1C2A', brand: 'Bimba y Lola', price: 145, age: 4, size: S('38'), styles: ['classic'] },
      { name: 'Bolso de piel crudo', cat: 'bag', hex: '#E7DCC4', brand: 'Massimo Dutti', price: 89.95, age: 12, size: { system: 'one', value: 'Única' }, styles: ['minimal'] },
    ],
  },
  {
    id: 'f_marcos',
    name: 'Marcos',
    handle: 'marcos.fits',
    today: [0, 1, 2],
    hue: 32,
    style: 'streetwear',
    closet: [
      { name: 'Sudadera boxy arena', cat: 'hoodie', hex: '#CBB894', brand: 'Stüssy', price: 140, age: 6, size: L('M'), styles: ['streetwear'] },
      { name: 'Cargo negro', cat: 'trousers', hex: '#202024', brand: 'Carhartt WIP', price: 119, age: 9, size: { system: 'eu', value: '42' }, styles: ['streetwear', 'workwear'] },
      { name: 'Samba blancas', cat: 'sneakers', hex: '#F2F1EC', hex2: '#1B1B1D', brand: 'Adidas', price: 120, age: 7, size: S('43'), styles: ['streetwear'], url: 'https://www.adidas.es' },
      { name: 'Chaqueta varsity', cat: 'jacket', hex: '#1F3D2E', hex2: '#EFE6D2', brand: 'Pull&Bear', price: 59.99, age: 14, size: L('M'), styles: ['streetwear', 'preppy'] },
      { name: 'Camiseta gráfica', cat: 'tshirt', hex: '#2B2B2F', hex2: '#E5484D', pattern: 'printed', brand: 'Bershka', price: 17.99, age: 2, size: L('M'), styles: ['streetwear'] },
    ],
  },
  {
    id: 'f_nora',
    name: 'Nora',
    handle: 'nora.closet',
    today: [1, 0, 2],
    hue: 290,
    style: 'bohemian',
    closet: [
      { name: 'Falda midi estampada', cat: 'skirt', hex: '#C9703F', hex2: '#E9D9B5', pattern: 'printed', brand: 'Sézane', price: 120, age: 11, size: { system: 'eu', value: '38' }, styles: ['bohemian'] },
      { name: 'Camisa de lino rosa', cat: 'shirt', hex: '#E7A9B9', brand: 'Massimo Dutti', price: 49.95, age: 5, size: L('M'), styles: ['bohemian', 'smart_casual'] },
      { name: 'Botas camperas', cat: 'boots', hex: '#7A5232', brand: 'Sendra', price: 260, age: 30, size: S('39'), styles: ['bohemian', 'workwear'] },
      { name: 'Jersey morado', cat: 'sweater', hex: '#6D4AA8', pattern: 'knit', brand: '& Other Stories', price: 79, age: 13, size: L('M'), styles: ['bohemian'] },
    ],
  },
];

export function demoFriends(today: ISODate, locale: Locale = 'es'): DemoFriend[] {
  return FRIENDS.map((f) => {
    const closet = f.closet.map((s, i) => ({ ...seedToGarment(s, today, i, locale), id: `${f.id}_${i}`, visibility: 'public' as const }));
    const wornToday = f.today.map((i) => closet[i]!.id);
    return { id: f.id, name: f.name, handle: f.handle, avatarHue: f.hue, styleKey: f.style, closet, wornToday };
  });
}

export function demoListings(friends: DemoFriend[]): DemoListing[] {
  const take = (friendId: string, index: number, price: number, condition: DemoListing['condition']): DemoListing | undefined => {
    const friend = friends.find((f) => f.id === friendId);
    const garment = friend?.closet[index];
    return garment ? { id: `l_${garment.id}`, friendId, garment, price, condition } : undefined;
  };
  return [
    take('f_marcos', 3, 35, 'good'),
    take('f_marcos', 2, 70, 'likeNew'),
    take('f_lucia', 0, 40, 'likeNew'),
    take('f_nora', 3, 45, 'good'),
    take('f_marcos', 0, 85, 'likeNew'),
  ].filter((l): l is DemoListing => !!l);
}

/** What the demo scanner "finds" in a photo. Rotates so repeated scans feel different. */
/** Where a garment is at home, so it can turn up in a photo of a pile of clothes. */
const AT_HOME: readonly GarmentStatus[] = ['available', 'worn', 'basket', 'ironing'];

/**
 * A believable scan. Given the closet, one of the garments found is one you already have, seen
 * again with slightly different colours, as happens when you scan a chair full of clothes.
 */
export function demoScanResult(seed: number, today: ISODate, closet: readonly Garment[] = [], locale: Locale = 'es'): Garment[] {
  const pool: Seed[] = [
    { name: 'Camiseta azul cielo', cat: 'tshirt', hex: '#8DB6E0', brand: 'Uniqlo', price: 14.9, age: 0, size: L('M'), styles: ['minimal'] },
    { name: 'Bermudas vaqueras', cat: 'shorts', hex: '#5E7FA9', pattern: 'denim', brand: "Levi's", price: 60, age: 0, size: W('32'), styles: ['streetwear'] },
    { name: 'Camisa de cuadros', cat: 'shirt', hex: '#8B2F33', hex2: '#1F2A4D', pattern: 'checked', brand: 'Pendleton', price: 89, age: 0, size: L('M'), styles: ['workwear'] },
    { name: 'Jersey marino', cat: 'sweater', hex: '#1E2850', pattern: 'knit', brand: 'Uniqlo', price: 39.9, age: 0, size: L('M'), styles: ['classic', 'preppy'] },
    { name: 'Zapatillas de lona', cat: 'sneakers', hex: '#EDE7D9', brand: 'Converse', price: 75, age: 0, size: S('43'), styles: ['streetwear', 'minimal'] },
    { name: 'Polo amarillo', cat: 'polo', hex: '#E6C34A', brand: 'Lacoste', price: 95, age: 0, size: L('M'), styles: ['preppy'] },
    { name: 'Pantalón de lino', cat: 'trousers', hex: '#D9CBAE', brand: 'Zara', price: 35.95, age: 0, size: { system: 'eu', value: '42' }, styles: ['smart_casual', 'bohemian'] },
  ];
  const random = rng(seed);
  const home = closet.filter((g) => AT_HOME.includes(g.status));
  const count = 3 + Math.floor(random() * 3) - (home.length ? 1 : 0);
  const shuffled = [...pool].sort(() => random() - 0.5).slice(0, count);
  const found: Garment[] = shuffled.map((s, i) => {
    const g = seedToGarment(s, today, i, locale);
    return { ...g, id: createId('g'), purchase: { ...g.purchase, date: undefined, price: undefined }, createdAt: new Date().toISOString(), visibility: 'private' as const };
  });
  const known = home[Math.floor(random() * home.length)];
  if (known) {
    const nudge = (hex: string) => rgbToHex(...(hexToRgb(hex).map((v) => v + Math.round((random() - 0.5) * 12)) as [number, number, number]));
    const now = new Date().toISOString();
    found.splice(Math.floor(random() * (found.length + 1)), 0, {
      id: createId('g'),
      name: known.name,
      category: known.category,
      brand: known.brand,
      colors: known.colors.map((c) => ({ ...c, hex: nudge(c.hex) })),
      pattern: known.pattern,
      material: known.material,
      seasons: known.seasons,
      formality: known.formality,
      styles: known.styles,
      status: 'available',
      wearsSinceWash: 0,
      visibility: 'private',
      createdAt: now,
      updatedAt: now,
    });
  }
  return found;
}
