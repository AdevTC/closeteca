// A product link pasted from a shop: find it in whatever was pasted, clean it, name the shop, and
// guess the garment from the words in the link and what the shop shared with it.
//
// supabase/functions/_shared/product.ts keeps a copy of `productUrl` and `storeName` for the
// Edge Function (Deno can't import this package); backend-parity.test.ts checks they agree.

import { COLOR_FAMILIES } from './colors';
import { MESSAGES } from './i18n/messages';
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

const plain = (word: string) =>
  word
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');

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

/**
 * A German colour with the endings it takes before a noun: schwarz, schwarze, schwarzen… Shops
 * that drop the umlaut write it out ("gruen", "muetze"), so both spellings are listed.
 */
const inflected = (...colours: string[]) => colours.flatMap((c) => [c, `${c}e`, `${c}en`, `${c}er`]);

// Strong nouns name the garment; weak ones ("oxford", "vaquero") only when nothing else does.
// Each list runs Spanish, English, French, Italian, German, Portuguese; a word shared by several
// languages appears once. Words that mean something else in another language's slugs ("pull" in
// "pull-on", "rock" in "rock-tee", "cintura" in "cintura alta") are weak.
const CATEGORY_WORDS = lexicon<CategoryId>([
  ['tshirt', ['camiseta', 'tshirt', 'tee', 'maglietta', 'magliette']],
  ['polo', ['polo', 'poloshirt']],
  ['shirt', ['camisa', 'shirt', 'blusa', 'blouse', 'overshirt', 'sobrecamisa', 'chemise', 'chemisier', 'camicia', 'camicie', 'camicetta', 'camicette', 'hemd', 'hemden', 'bluse', 'blusen']],
  ['sweater', ['jersey', 'jerseis', 'sweater', 'jumper', 'cardigan', 'rebeca', 'pullover', 'maglione', 'maglioni', 'pulli', 'strickjacke', 'camisola']],
  ['hoodie', ['sudadera', 'hoodie', 'sweatshirt', 'felpa', 'felpe', 'kapuzenpullover']],
  ['jacket', ['chaqueta', 'cazadora', 'americana', 'blazer', 'jacket', 'bomber', 'chaleco', 'gilet', 'vest', 'veste', 'blouson', 'giacca', 'giacche', 'giubbotto', 'giubbotti', 'giubbino', 'jacke', 'jacken', 'sakko', 'weste', 'casaco', 'blusao', 'colete']],
  ['coat', ['abrigo', 'coat', 'parka', 'gabardina', 'trench', 'plumifero', 'puffer', 'anorak', 'manteau', 'manteaux', 'doudoune', 'caban', 'cappotto', 'cappotti', 'piumino', 'piumini', 'impermeabile', 'mantel', 'maentel', 'daunenjacke', 'trenchcoat', 'sobretudo', 'gabardine']],
  ['jeans', ['jean']],
  ['trousers', ['pantalon', 'trouser', 'pant', 'chino', 'jogger', 'legging', 'jogging', 'pantalone', 'pantaloni', 'hose', 'hosen', 'calca']],
  ['shorts', ['short', 'bermuda', 'pantaloncini', 'calcao', 'calcoes']],
  ['skirt', ['falda', 'skirt', 'jupe', 'gonna', 'gonne', 'saia']],
  ['dress', ['vestido', 'dress', 'mono', 'jumpsuit', 'robe', 'combinaison', 'vestito', 'vestiti', 'abito', 'abiti', 'kleid', 'kleider', 'overall', 'macacao']],
  ['sneakers', ['zapatilla', 'deportiva', 'sneaker', 'trainer', 'basket', 'turnschuh', 'turnschuhe', 'laufschuh', 'laufschuhe', 'sportschuh', 'sportschuhe', 'ginnastica', 'sapatilha', 'tenis']],
  ['boots', ['bota', 'botin', 'boot', 'botte', 'bottine', 'stivale', 'stivali', 'stivaletto', 'stivaletti', 'stiefel', 'stiefelette', 'botim', 'botins']],
  ['dress_shoes', ['zapato', 'mocasin', 'loafer', 'derby', 'blucher', 'mocassin', 'richelieu', 'mocassino', 'mocassini', 'stringata', 'stringate', 'halbschuh', 'halbschuhe', 'slipper', 'sapato', 'mocassim']],
  ['sandals', ['sandalia', 'sandal', 'chancla', 'flipflop', 'alpargata', 'espadrille', 'sandale', 'tong', 'sandalo', 'sandali', 'ciabatta', 'ciabatte', 'infradito', 'espadrillas', 'zehentrenner', 'pantolette', 'chinelo']],
  ['cap', ['gorra', 'cap', 'gorro', 'beanie', 'sombrero', 'hat', 'casquette', 'bonnet', 'chapeau', 'chapeaux', 'cappello', 'cappelli', 'cappellino', 'berretto', 'berretti', 'mutze', 'muetze', 'kappe', 'hut']],
  ['bag', ['bolso', 'bolsa', 'bag', 'mochila', 'backpack', 'tote', 'bandolera', 'rinonera', 'sac', 'sacoche', 'pochette', 'borsa', 'borse', 'zaino', 'zaini', 'marsupio', 'tracolla', 'tasche', 'taschen', 'rucksack', 'beutel', 'mala', 'pochete']],
  ['accessory', ['cinturon', 'belt', 'bufanda', 'scarf', 'scarves', 'gafas', 'sunglasses', 'corbata', 'calcetin', 'sock', 'guante', 'glove', 'ceinture', 'echarpe', 'foulard', 'lunettes', 'cravate', 'chaussette', 'gant', 'sciarpa', 'sciarpe', 'occhiali', 'cravatta', 'calzino', 'calzini', 'guanto', 'guanti', 'gurtel', 'guertel', 'schal', 'sonnenbrille', 'krawatte', 'socke', 'socken', 'handschuh', 'handschuhe', 'cinto', 'cachecol', 'oculos', 'gravata', 'meia', 'luva', 'pantyhose', 'tights', 'collant', 'collants', 'strumpfhose', 'strumpfhosen', 'medias']],
]);
const WEAK_CATEGORY = lexicon<CategoryId>([
  ['dress_shoes', ['oxford', 'shoe', 'chaussure', 'scarpa', 'scarpe', 'schuh', 'schuhe']],
  ['jeans', ['vaquero', 'denim']],
  ['sweater', ['pull', 'maglia', 'malha']],
  ['hoodie', ['sweat']],
  ['skirt', ['rock', 'rocke', 'roecke']],
  ['cap', ['bone']],
  ['accessory', ['cintura']],
]);

/** Every word that only names this kind of garment, in any language: camiseta, tee, maglietta… */
export function categoryNouns(category: CategoryId): Set<string> {
  return new Set([...CATEGORY_WORDS, ...WEAK_CATEGORY].filter(([, c]) => c === category).map(([w]) => w));
}

/**
 * German writes a garment as one word whose last part names it: Lederjacke, Jogginghose, Minirock.
 * Whole words above win, so "Strickjacke" stays a cardigan and "Handschuh" a glove.
 */
const COMPOUND_HEADS: Array<[string, CategoryId]> = [
  ['jacke', 'jacket'],
  ['jacken', 'jacket'],
  ['weste', 'jacket'],
  ['mantel', 'coat'],
  ['coat', 'coat'],
  ['hose', 'trousers'],
  ['hosen', 'trousers'],
  ['kleid', 'dress'],
  ['kleider', 'dress'],
  ['rock', 'skirt'],
  ['hemd', 'shirt'],
  ['bluse', 'shirt'],
  ['pullover', 'sweater'],
  ['pulli', 'sweater'],
  ['sneaker', 'sneakers'],
  ['sneakers', 'sneakers'],
  ['stiefel', 'boots'],
  ['stiefelette', 'boots'],
  ['schuh', 'dress_shoes'],
  ['schuhe', 'dress_shoes'],
  ['sandale', 'sandals'],
  ['sandalen', 'sandals'],
  ['mutze', 'cap'],
  ['muetze', 'cap'],
  ['tasche', 'bag'],
  ['taschen', 'bag'],
  ['socken', 'accessory'],
];

function categoryOf(word: string): CategoryId | undefined {
  const whole = CATEGORY_WORDS.get(word);
  if (whole) return whole;
  return COMPOUND_HEADS.find(([head]) => word.length >= head.length + 3 && word.endsWith(head))?.[1];
}

const PATTERN_WORDS = lexicon<Pattern>([
  ['denim', ['denim', 'vaquero', 'vaquera', 'jean', 'ganga']],
  ['striped', ['raya', 'rayada', 'rayado', 'stripe', 'striped', 'marinera', 'breton', 'raye', 'rayee', 'rayure', 'mariniere', 'riga', 'righe', 'rigato', 'rigata', 'gestreift', 'gestreifte', 'gestreiftes', 'streifen', 'ringel', 'riscas', 'riscado', 'riscada', 'listrado', 'listrada']],
  ['checked', ['cuadro', 'check', 'checked', 'plaid', 'tartan', 'gingham', 'vichy', 'pata', 'carreaux', 'ecossais', 'quadri', 'quadretti', 'scozzese', 'kariert', 'karierte', 'kariertes', 'karo', 'xadrez', 'quadrado']],
  ['knit', ['punto', 'knit', 'knitted', 'canale', 'rib', 'ribbed', 'trenzado', 'cable', 'maille', 'tricot', 'cotele', 'torsade', 'maglia', 'maglieria', 'trecce', 'costine', 'strick', 'gestrickt', 'grobstrick', 'malha', 'canelado']],
  ['printed', ['estampado', 'estampada', 'print', 'printed', 'floral', 'flor', 'flower', 'grafico', 'graphic', 'imprime', 'imprimee', 'fleuri', 'fleurie', 'fleurs', 'stampa', 'stampato', 'stampata', 'fiori', 'floreale', 'bedruckt', 'bedrucktes', 'blumen', 'gemustert', 'flores']],
]);

/** German puts the pattern in front: Jeansjacke, Strickpullover, Streifenshirt. */
const PATTERN_PREFIXES: Array<[string, Pattern]> = [
  ['jeans', 'denim'],
  ['denim', 'denim'],
  ['strick', 'knit'],
  ['streifen', 'striped'],
  ['ringel', 'striped'],
  ['karo', 'checked'],
  ['blumen', 'printed'],
];

function patternOf(word: string): Pattern | undefined {
  const whole = PATTERN_WORDS.get(word);
  if (whole) return whole;
  return PATTERN_PREFIXES.find(([prefix]) => word.length >= prefix.length + 3 && word.startsWith(prefix))?.[1];
}

const COLOR_WORDS = lexicon<ColorFamily>([
  ['black', ['negro', 'negra', 'black', 'noir', 'noire', 'nero', 'nera', 'neri', 'nere', ...inflected('schwarz'), 'preto', 'preta']],
  ['white', ['blanco', 'blanca', 'white', 'blanc', 'blanche', 'bianco', 'bianca', 'bianchi', 'bianche', ...inflected('weiss'), 'branco', 'branca']],
  ['grey', ['gris', 'grey', 'gray', 'antracita', 'charcoal', 'marengo', 'anthracite', 'grigio', 'grigia', 'grigi', 'grigie', 'antracite', ...inflected('grau', 'hellgrau', 'dunkelgrau'), 'anthrazit', 'cinzento', 'cinzenta', 'cinza']],
  ['navy', ['marino', 'navy', 'marine', ...inflected('marineblau', 'dunkelblau'), 'marinho']],
  ['blue', ['azul', 'blue', 'celeste', 'cobalto', 'bleu', 'bleue', 'ciel', 'blu', 'azzurro', 'azzurra', ...inflected('blau', 'hellblau')]],
  ['beige', ['beige', 'camel', 'arena', 'sand', 'tostado', 'stone', 'piedra', 'sable', 'cammello', 'sabbia', 'bege', 'areia']],
  ['cream', ['crudo', 'cruda', 'ecru', 'cream', 'crema', 'hueso', 'ivory', 'marfil', 'creme', 'ivoire', 'panna', 'avorio', 'elfenbein', 'cru', 'marfim']],
  ['brown', ['marron', 'brown', 'chocolate', 'tabaco', 'cuero', 'tan', 'brun', 'chocolat', 'cognac', 'tabac', 'marrone', 'marroni', 'cioccolato', 'cuoio', ...inflected('braun'), 'castanho', 'castanha']],
  ['olive', ['caqui', 'khaki', 'kaki', 'olive', 'oliva', 'cachi', 'oliv', 'azeitona', 'militar', 'militare', 'militaire']],
  ['green', ['verde', 'green', 'botella', 'vert', 'verte', 'verdi', 'bottiglia', ...inflected('grun', 'dunkelgrun', 'gruen', 'dunkelgruen', 'hellgruen')]],
  ['red', ['rojo', 'roja', 'red', 'rouge', 'rosso', 'rossa', 'rossi', 'rosse', ...inflected('rot'), 'vermelho', 'vermelha']],
  ['burgundy', ['burdeos', 'burgundy', 'granate', 'wine', 'vino', 'bordeaux', 'bordo', ...inflected('weinrot'), 'vinho']],
  ['pink', ['rosa', 'pink', 'rose']],
  ['purple', ['morado', 'morada', 'lila', 'purple', 'violeta', 'malva', 'lilac', 'violet', 'violette', 'mauve', 'lilas', 'viola', 'lilla', 'violett', 'roxo', 'roxa']],
  ['yellow', ['amarillo', 'amarilla', 'yellow', 'mostaza', 'mustard', 'jaune', 'moutarde', 'giallo', 'gialla', 'senape', ...inflected('gelb'), 'senf', 'amarelo', 'amarela', 'mostarda']],
  ['orange', ['naranja', 'orange', 'teja', 'coral', 'arancione', 'arancio', 'laranja']],
]);

/** Path words that are never part of a garment's name. */
const NOISE = new Set([
  ...['es', 'en', 'eu', 'us', 'uk', 'gb', 'fr', 'de', 'it', 'pt', 'html', 'htm', 'php', 'aspx', 'p', 'dp', 'gp', 'ref', 'www', 'online'],
  ...['product', 'products', 'producto', 'productos', 'produit', 'produits', 'prodotto', 'prodotti', 'produkt', 'produkte', 'produto', 'produtos', 'item', 'items', 'artikel'],
  ...['shop', 'tienda', 'store', 'boutique', 'negozio', 'loja'],
  ...['man', 'men', 'mens', 'woman', 'women', 'womens', 'hombre', 'mujer', 'homme', 'femme', 'uomo', 'donna', 'herren', 'damen', 'homem', 'mulher'],
  ...['kids', 'nino', 'nina', 'ninos', 'enfant', 'enfants', 'bambino', 'bambina', 'bambini', 'kinder', 'crianca'],
  ...['ropa', 'clothing', 'moda', 'mode', 'vetement', 'vetements', 'abbigliamento', 'kleidung', 'bekleidung', 'roupa'],
  ...['detail', 'detalle', 'buy', 'comprar', 'acheter', 'acquista', 'kaufen', 'new', 'nuevo', 'nouveau', 'nuovo', 'neu', 'novo'],
]);

/** The words for a plain jacket, which knitted means a cardigan (unlike a knitted blazer). */
const KNITS_INTO_CARDIGAN = new Set(['chaqueta', 'chaquetas', 'jacket', 'jackets', 'veste', 'vestes', 'giacca', 'giacche', 'jacke', 'jacken', 'casaco', 'casacos']);

/** "azul marino", "navy blue", "verde oliva": the shade wins over the plain colour beside it. */
const SHADE: Partial<Record<ColorFamily, ColorFamily>> = { blue: 'navy', green: 'olive' };

function colourFamilies(tokens: string[]): ColorFamily[] {
  const found = tokens.map((w) => COLOR_WORDS.get(w));
  const kept = found.filter((f, i): f is ColorFamily => {
    if (f === undefined) return false;
    const shade = SHADE[f];
    return !shade || (found[i - 1] !== shade && found[i + 1] !== shade);
  });
  return [...new Set(kept)];
}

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
    .replace(/tee[\s_-]shirt/g, 'tshirt')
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
    .find((part) => words(part).some((w) => categoryOf(w) !== undefined || WEAK_CATEGORY.has(w)));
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
  const { category, pattern, colors } = describeWords([...(title ? words(title) : []), ...segments.flat()]);

  // Without a shared title, the name is the wordiest segment of the path, minus ids and shop words.
  const named = segments
    .map((ws) => ws.filter((w) => !/\d/.test(w) && !NOISE.has(w)))
    .reduce<string[]>((best, ws) => (ws.length > best.length ? ws : best), [])
    .slice(0, 5);
  const name = (title ?? (named.length >= 2 ? named.join(' ') : MESSAGES[locale].category[category])).slice(0, 80);

  return { url, name: name.charAt(0).toUpperCase() + name.slice(1), category, pattern, colors, store };
}

export interface WordsGarment {
  category: CategoryId;
  pattern: Pattern;
  /** One or two colours as #RRGGBB. */
  colors: string[];
}

/** What a garment's words say about it: kind, pattern and colours, with sensible defaults. */
function describeWords(all: string[]): WordsGarment {
  const noun = all.find((w) => categoryOf(w) !== undefined);
  const strong = noun === undefined ? undefined : categoryOf(noun);
  const weak = all.map((w) => WEAK_CATEGORY.get(w)).find((c) => c !== undefined);
  const pattern = all.map(patternOf).find((p) => p !== undefined) ?? 'solid';
  let category: CategoryId = strong ?? weak ?? 'tshirt';
  if (category === 'trousers' && pattern === 'denim') category = 'jeans';
  // A knitted jacket is a cardigan: chaqueta de punto, veste en maille, casaco de malha.
  if (category === 'jacket' && pattern === 'knit' && noun && KNITS_INTO_CARDIGAN.has(noun)) category = 'sweater';

  const families = colourFamilies(all).slice(0, 2);
  if (!families.length) families.push(pattern === 'denim' || category === 'jeans' ? 'denim' : 'grey');
  const colors = families.map((f) => COLOR_FAMILIES.find((d) => d.id === f)!.hex);
  return { category, pattern: category === 'jeans' ? 'denim' : pattern, colors };
}

/**
 * A garment named in a line of text ("Camisa Oxford azul", "2 x Socken schwarz"): its kind,
 * pattern and colours. Null when no word in it names something to wear.
 */
export function garmentInText(text: string): WordsGarment | null {
  const all = words(text);
  if (!all.some((w) => categoryOf(w) !== undefined || WEAK_CATEGORY.has(w))) return null;
  return describeWords(all);
}

/** The words of a text without accents or case, the way the lexicons above spell them. */
export const plainWords = (text: string): string[] => words(text);

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** A known shop named in text, by a link to it or its own name ("Zara", "MASSIMO DUTTI"). */
export function storeInText(text: string): string | null {
  for (const link of text.match(/https?:\/\/[^\s<>"'«»]+/gi) ?? []) {
    const url = productUrl(link);
    const known = url ? STORES[shopLabel(url)] : undefined;
    if (known) return known;
  }
  const flat = ` ${words(text).join(' ')} `;
  for (const name of new Set(Object.values(STORES))) {
    const named = words(name).join(' ');
    // Short names (COS, Gap, H&M) count only as the shop writes them: "gap" or "cos" in a sentence don't.
    const found = named.length >= 4 ? flat.includes(` ${named} `) : new RegExp(`(^|[^\\p{L}])${escape(name)}(?![\\p{L}])`, 'u').test(text);
    if (found) return name;
  }
  return null;
}
