// A product link pasted from a shop: find it in whatever was pasted, clean it, name the shop, and
// guess the garment from the words in the link and what the shop shared with it.
//
// supabase/functions/_shared/product.ts keeps a copy of `productUrl` and `storeName` for the
// Edge Function (Deno can't import this package); backend-parity.test.ts checks they agree.

import { COLOR_FAMILIES } from './colors';
import { en } from './i18n/en';
import { es } from './i18n/es';
import type { CategoryId, ColorFamily, Locale, Pattern } from './types';

/** Query parameters that only track where you came from; they never change the product. */
const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|mc_cid|mc_eid|igshid|srsltid|_ga|_gl|ref|ref_src|si)$/i;

/**
 * The first web link in pasted text ("Mira esto en Zara: https://…"), or a bare "shop.com/…",
 * cleaned of tracking and fragments. Null when there is none, or it points at an address that
 * isn't a public website (an IP, localhost, a port).
 */
export function productUrl(text: string): string | null {
  const trimmed = text.trim();
  const found = trimmed.match(/https?:\/\/[^\s<>"'«»]+/i)?.[0] ?? (/^[a-z0-9-]+(\.[a-z0-9-]+)+\/\S*$/i.test(trimmed) ? `https://${trimmed}` : null);
  if (!found) return null;
  let url: URL;
  try {
    url = new URL(found.replace(/[).,;:!?»]+$/, ''));
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (url.username || url.password || url.port) return null;
  const host = url.hostname.toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(host) || !host.includes('.') || /^[\d.]+$/.test(host)) return null;
  if (/(^|\.)(localhost|local|internal|lan|home|arpa|test|invalid|example)$/.test(host)) return null;
  for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
  url.hash = '';
  return url.toString();
}

const STORES: Record<string, string> = {
  adidas: 'adidas',
  amazon: 'Amazon',
  arket: 'Arket',
  asos: 'ASOS',
  bershka: 'Bershka',
  converse: 'Converse',
  cortefiel: 'Cortefiel',
  cos: 'COS',
  cosstores: 'COS',
  decathlon: 'Decathlon',
  ecoalf: 'Ecoalf',
  elcorteingles: 'El Corte Inglés',
  farfetch: 'Farfetch',
  gap: 'Gap',
  hm: 'H&M',
  lacoste: 'Lacoste',
  lefties: 'Lefties',
  levi: "Levi's",
  mango: 'Mango',
  massimodutti: 'Massimo Dutti',
  mrporter: 'Mr Porter',
  newbalance: 'New Balance',
  nike: 'Nike',
  oysho: 'Oysho',
  patagonia: 'Patagonia',
  primark: 'Primark',
  pullandbear: 'Pull&Bear',
  ralphlauren: 'Ralph Lauren',
  shein: 'SHEIN',
  springfield: 'Springfield',
  ssense: 'SSENSE',
  stradivarius: 'Stradivarius',
  uniqlo: 'Uniqlo',
  vans: 'Vans',
  vinted: 'Vinted',
  wallapop: 'Wallapop',
  zalando: 'Zalando',
  zara: 'Zara',
};

/** "www2.hm.com" → "hm", "www.amazon.co.uk" → "amazon". */
export function shopLabel(url: string): string {
  const parts = new URL(url).hostname.toLowerCase().split('.');
  const secondLevel = parts.length > 2 && parts.at(-1)!.length === 2 && ['co', 'com', 'org', 'net', 'gob', 'ac'].includes(parts.at(-2)!);
  return parts.at(secondLevel ? -3 : -2) ?? parts[0]!;
}

/** The shop's everyday name: known shops by their brand, others by the site's own name or domain. */
export function storeName(url: string, siteName?: string | null): string {
  const label = shopLabel(url);
  const known = STORES[label];
  if (known) return known;
  const site = siteName?.trim();
  if (site && site.length <= 30) return site;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Shops that turn away any reader that isn't a browser: our server gets a 403, a 429, a bot check
 * or no answer at all (measured in December 2026). Their product pages are read on the phone
 * instead, in a hidden browser, as if you had opened the link.
 */
const BROWSER_ONLY = new Set([
  'adidas',
  'amazon',
  'arket',
  'asos',
  'bershka',
  'converse',
  'cos',
  'cosstores',
  'decathlon',
  'elcorteingles',
  'farfetch',
  'hm',
  'lacoste',
  'lefties',
  'levi',
  'mango',
  'massimodutti',
  'mrporter',
  'newbalance',
  'oysho',
  'pullandbear',
  'ralphlauren',
  'springfield',
  'stradivarius',
  'uniqlo',
  'vans',
  'zara',
]);

/** Whether a product link is read on the phone: its shop doesn't let our server read it. */
export function readsOnDevice(link: string): boolean {
  const url = productUrl(link);
  return url !== null && BROWSER_ONLY.has(shopLabel(url));
}

/**
 * Whether the phone's hidden browser may follow the page from `start` to `next`: only within the
 * same shop and the public web. Anywhere else (another site, an app link, a local address) is
 * refused, so a page can't take it somewhere you didn't ask to go.
 */
export function staysInShop(start: string, next: string): boolean {
  const from = productUrl(start);
  const to = /^https?:\/\//i.test(next) ? productUrl(next) : null;
  return from !== null && to !== null && shopLabel(from) === shopLabel(to);
}

const plain = (word: string) => word.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Words in a slug, singular and plural, mapped to what they mean. */
function lexicon<T>(entries: Array<[T, string[]]>): Map<string, T> {
  const map = new Map<string, T>();
  for (const [value, words] of entries) {
    for (const w of words) {
      map.set(w, value);
      if (!map.has(`${w}s`)) map.set(`${w}s`, value);
      if (!map.has(`${w}es`)) map.set(`${w}es`, value);
    }
  }
  return map;
}

// Strong nouns name the garment; weak ones ("oxford", "vaquero") only when nothing else does.
const CATEGORY_WORDS = lexicon<CategoryId>([
  ['tshirt', ['camiseta', 'tshirt', 'tee']],
  ['polo', ['polo']],
  ['shirt', ['camisa', 'shirt', 'blusa', 'blouse', 'overshirt', 'sobrecamisa']],
  ['sweater', ['jersey', 'jerseis', 'sweater', 'jumper', 'cardigan', 'rebeca', 'pullover']],
  ['hoodie', ['sudadera', 'hoodie', 'sweatshirt']],
  ['jacket', ['chaqueta', 'cazadora', 'americana', 'blazer', 'jacket', 'bomber', 'chaleco', 'gilet', 'vest']],
  ['coat', ['abrigo', 'coat', 'parka', 'gabardina', 'trench', 'plumifero', 'puffer', 'anorak']],
  ['jeans', ['jean']],
  ['trousers', ['pantalon', 'trouser', 'pant', 'chino', 'jogger', 'legging']],
  ['shorts', ['short', 'bermuda']],
  ['skirt', ['falda', 'skirt']],
  ['dress', ['vestido', 'dress', 'mono', 'jumpsuit']],
  ['sneakers', ['zapatilla', 'deportiva', 'sneaker', 'trainer']],
  ['boots', ['bota', 'botin', 'boot']],
  ['dress_shoes', ['zapato', 'mocasin', 'loafer', 'derby', 'blucher']],
  ['sandals', ['sandalia', 'sandal', 'chancla', 'flipflop', 'alpargata', 'espadrille']],
  ['cap', ['gorra', 'cap', 'gorro', 'beanie', 'sombrero', 'hat']],
  ['bag', ['bolso', 'bag', 'mochila', 'backpack', 'tote', 'bandolera', 'rinonera']],
  ['accessory', ['cinturon', 'belt', 'bufanda', 'scarf', 'scarves', 'gafas', 'sunglasses', 'corbata', 'calcetin', 'sock', 'guante', 'glove']],
]);
const WEAK_CATEGORY = lexicon<CategoryId>([
  ['dress_shoes', ['oxford', 'shoe']],
  ['jeans', ['vaquero', 'denim']],
]);

const PATTERN_WORDS = lexicon<Pattern>([
  ['denim', ['denim', 'vaquero', 'vaquera', 'jean']],
  ['striped', ['raya', 'rayada', 'rayado', 'stripe', 'striped', 'marinera', 'breton']],
  ['checked', ['cuadro', 'check', 'checked', 'plaid', 'tartan', 'gingham', 'vichy', 'pata']],
  ['knit', ['punto', 'knit', 'knitted', 'canale', 'rib', 'ribbed', 'trenzado', 'cable']],
  ['printed', ['estampado', 'estampada', 'print', 'printed', 'floral', 'flor', 'flower', 'grafico', 'graphic']],
]);

const COLOR_WORDS = lexicon<ColorFamily>([
  ['black', ['negro', 'negra', 'black']],
  ['white', ['blanco', 'blanca', 'white']],
  ['grey', ['gris', 'grey', 'gray', 'antracita', 'charcoal', 'marengo']],
  ['navy', ['marino', 'navy']],
  ['blue', ['azul', 'blue', 'celeste', 'cobalto']],
  ['beige', ['beige', 'camel', 'arena', 'sand', 'tostado', 'stone', 'piedra']],
  ['cream', ['crudo', 'cruda', 'ecru', 'cream', 'crema', 'hueso', 'ivory', 'marfil']],
  ['brown', ['marron', 'brown', 'chocolate', 'tabaco', 'cuero', 'tan']],
  ['olive', ['caqui', 'khaki', 'kaki', 'olive', 'oliva']],
  ['green', ['verde', 'green', 'botella']],
  ['red', ['rojo', 'roja', 'red']],
  ['burgundy', ['burdeos', 'burgundy', 'granate', 'wine', 'vino']],
  ['pink', ['rosa', 'pink']],
  ['purple', ['morado', 'morada', 'lila', 'purple', 'violeta', 'malva', 'lilac']],
  ['yellow', ['amarillo', 'amarilla', 'yellow', 'mostaza', 'mustard']],
  ['orange', ['naranja', 'orange', 'teja', 'coral']],
]);

/** Path words that are never part of a garment's name. */
const NOISE = new Set(['es', 'en', 'eu', 'us', 'uk', 'gb', 'fr', 'de', 'it', 'pt', 'html', 'htm', 'php', 'aspx', 'product', 'products', 'producto', 'productos', 'item', 'items', 'p', 'dp', 'gp', 'ref', 'www', 'shop', 'tienda', 'store', 'man', 'men', 'mens', 'woman', 'women', 'womens', 'hombre', 'mujer', 'kids', 'nino', 'nina', 'ninos', 'ropa', 'clothing', 'moda', 'detail', 'detalle', 'buy', 'comprar', 'new', 'nuevo', 'online']);

export interface LinkGuess {
  url: string;
  name: string;
  category: CategoryId;
  pattern: Pattern;
  colors: string[];
  store: string;
}

const words = (text: string) =>
  plain(text)
    .replace(/t[\s_-]?shirt/g, 'tshirt')
    .replace(/sweat[\s_-]shirt/g, 'sweatshirt')
    .replace(/flip[\s_-]flop/g, 'flipflop')
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length > 1);

/**
 * The product's name in what a shop app shares next to the link ("ZARA - CHAQUETA DENIM
 * https://…"): the part that names a garment, without the shop. Null when there's none.
 */
function sharedTitle(text: string, store: string): string | null {
  const shop = new Set(words(store));
  const isShop = (token: string) => words(token).length > 0 && words(token).every((w) => shop.has(w));
  const title = text
    .replace(/https?:\/\/\S+/gi, ' ')
    .split(/[:|\n]|\s[-–—]\s/)
    .map((part) => part.split(/\s+/).filter((token) => token && !isShop(token)).join(' '))
    .filter((part) => words(part).length >= 1 && words(part).length <= 8)
    .find((part) => words(part).some((w) => CATEGORY_WORDS.has(w) || WEAK_CATEGORY.has(w)));
  if (!title) return null;
  return title === title.toUpperCase() ? title.toLowerCase() : title;
}

/**
 * What a pasted link says about its product, from the words the shop's app shared with it and the
 * link's own path ("zara.com/es/es/chaqueta-vaquera-p0123.html" → a denim jacket from Zara). The
 * demo's stand-in for reading the page, and the fallback when a shop won't let its page be read.
 * Null when there's no link in the text.
 */
export function guessFromLink(text: string, locale: Locale): LinkGuess | null {
  const url = productUrl(text);
  if (!url) return null;
  const store = storeName(url);
  let path = new URL(url).pathname;
  try {
    path = decodeURIComponent(path);
  } catch {
    // Keep the raw path when it isn't valid percent-encoding.
  }
  const segments = path.split('/').map(words);
  const title = sharedTitle(text, store);
  const all = [...(title ? words(title) : []), ...segments.flat()];

  const strong = all.map((w) => CATEGORY_WORDS.get(w)).find((c) => c !== undefined);
  const weak = all.map((w) => WEAK_CATEGORY.get(w)).find((c) => c !== undefined);
  const pattern = all.map((w) => PATTERN_WORDS.get(w)).find((p) => p !== undefined) ?? 'solid';
  let category: CategoryId = strong ?? weak ?? 'tshirt';
  if (category === 'trousers' && pattern === 'denim') category = 'jeans';

  const families = [...new Set(all.map((w) => COLOR_WORDS.get(w)).filter((c): c is ColorFamily => c !== undefined))].slice(0, 2);
  if (!families.length) families.push(pattern === 'denim' || category === 'jeans' ? 'denim' : 'grey');
  const colors = families.map((f) => COLOR_FAMILIES.find((d) => d.id === f)!.hex);

  // Without a shared title, the name is the wordiest segment of the path, minus ids and shop words.
  const named = segments
    .map((ws) => ws.filter((w) => !/\d/.test(w) && !NOISE.has(w)))
    .reduce<string[]>((best, ws) => (ws.length > best.length ? ws : best), [])
    .slice(0, 5);
  const dictionary = locale === 'en' ? en : es;
  const name = (title ?? (named.length >= 2 ? named.join(' ') : dictionary.category[category])).slice(0, 80);

  return {
    url,
    name: name.charAt(0).toUpperCase() + name.slice(1),
    category,
    pattern: category === 'jeans' ? 'denim' : pattern,
    colors,
    store,
  };
}
