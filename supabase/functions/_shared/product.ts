// Reading a shop's product page: the link checks, the shop's name and the product data the page
// publishes for search engines and link previews (JSON-LD and Open Graph). Plain TypeScript with no
// imports, so the core test suite can run it under Node. `productUrl` and `storeName` mirror
// packages/core/src/links.ts; backend-parity.test.ts fails if they drift apart.

const TRACKING = /^(utm_[a-z]+|fbclid|gclid|dclid|gbraid|wbraid|msclkid|mc_cid|mc_eid|igshid|srsltid|_ga|_gl|ref|ref_src|si)$/i;

/** The first web link in pasted text, cleaned; null unless it points at a public website. */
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
  if (!isPublicUrl(url)) return null;
  for (const key of [...url.searchParams.keys()]) if (TRACKING.test(key)) url.searchParams.delete(key);
  url.hash = '';
  return url.toString();
}

/** A website on the public internet by its address alone: no IPs, local names or odd ports. */
export function isPublicUrl(url: URL): boolean {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return false;
  if (url.username || url.password || url.port) return false;
  const host = url.hostname.toLowerCase();
  if (!/^[a-z0-9.-]+$/.test(host) || !host.includes('.') || /^[\d.]+$/.test(host)) return false;
  return !/(^|\.)(localhost|local|internal|lan|home|arpa|test|invalid|example)$/.test(host);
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

export function storeName(url: string, siteName?: string | null): string {
  const label = shopLabel(url);
  const known = STORES[label];
  if (known) return known;
  const site = siteName?.trim();
  if (site && site.length <= 30) return site;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/**
 * Whether a resolved address is on the public internet. A shop's domain could point at a private
 * address to make us fetch something internal; those are refused.
 */
export function isPublicAddress(ip: string): boolean {
  const v4 = ip.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (v4) {
    const [a, b] = [Number(v4[1]), Number(v4[2])];
    if (a === 0 || a === 10 || a === 127 || a >= 224) return false;
    if (a === 100 && b >= 64 && b <= 127) return false;
    if (a === 169 && b === 254) return false;
    if (a === 172 && b >= 16 && b <= 31) return false;
    if (a === 192 && (b === 168 || b === 0)) return false;
    if (a === 198 && (b === 18 || b === 19)) return false;
    return true;
  }
  const v6 = ip.toLowerCase();
  if (v6 === '::' || v6 === '::1') return false;
  if (v6.startsWith('::ffff:')) return isPublicAddress(v6.slice(7));
  return !/^(fc|fd|fe8|fe9|fea|feb|ff)/.test(v6);
}

export interface ProductPage {
  title: string | null;
  description: string | null;
  brand: string | null;
  /** Absolute image URLs, best first. */
  images: string[];
  price: number | null;
  currency: string | null;
  color: string | null;
  material: string | null;
  /** The shop's own name for itself (og:site_name). */
  siteName: string | null;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

function decode(text: string): string {
  return text
    .replace(/&#x([0-9a-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&([a-z]+);/gi, (whole, name: string) => ENTITIES[name.toLowerCase()] ?? whole);
}

function clean(value: unknown, max = 300): string | null {
  if (typeof value !== 'string') return null;
  const text = decode(value).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  return text ? text.slice(0, max) : null;
}

/** "29,95 €", "1.299,00", "29.95" → 29.95; null for anything that isn't a sensible price. */
export function parsePrice(value: unknown): number | null {
  if (typeof value === 'number') return value > 0 && value < 100000 ? Math.round(value * 100) / 100 : null;
  if (typeof value !== 'string') return null;
  let digits = value.replace(/[^\d.,]/g, '');
  const comma = digits.lastIndexOf(',');
  const dot = digits.lastIndexOf('.');
  if (comma > dot) digits = digits.replace(/\./g, '').replace(',', '.');
  else if (comma !== -1 && dot === -1) digits = digits.replace(',', '.');
  else digits = digits.replace(/,/g, '');
  return digits ? parsePrice(Number(digits)) : null;
}

function absolute(src: string | null, base: string): string | null {
  if (!src) return null;
  try {
    const url = new URL(src, base);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

type Json = Record<string, unknown>;
const isObject = (v: unknown): v is Json => typeof v === 'object' && v !== null && !Array.isArray(v);
const list = (v: unknown): unknown[] => (Array.isArray(v) ? v : v === undefined || v === null ? [] : [v]);
const typeOf = (node: Json) => list(node['@type']).map((t) => String(t).toLowerCase());

/** Every Product (or ProductGroup) node in the page's JSON-LD, wherever it's nested. */
function productNodes(html: string): Json[] {
  const found: Json[] = [];
  const visit = (node: unknown, depth: number) => {
    if (depth > 6) return;
    if (Array.isArray(node)) return node.forEach((n) => visit(n, depth + 1));
    if (!isObject(node)) return;
    if (typeOf(node).some((t) => t === 'product' || t === 'productgroup')) found.push(node);
    for (const key of ['@graph', 'mainEntity', 'itemListElement', 'item', 'hasVariant']) if (key in node) visit(node[key], depth + 1);
  };
  for (const [, body] of html.matchAll(/<script[^>]+type\s*=\s*["']?application\/ld\+json["']?[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      visit(JSON.parse(body!.trim()), 0);
    } catch {
      // Shops sometimes publish broken JSON-LD; the meta tags still help.
    }
  }
  return found;
}

function imageUrls(value: unknown): string[] {
  return list(value).flatMap((v) => (typeof v === 'string' ? [v] : isObject(v) ? list(v.url ?? v.contentUrl).filter((u): u is string => typeof u === 'string') : []));
}

/** Meta tags by property, name or itemprop, first value wins. */
function metaTags(html: string): Map<string, string> {
  const tags = new Map<string, string>();
  for (const [tag] of html.matchAll(/<meta\b[^>]*>/gi)) {
    const attrs = new Map<string, string>();
    for (const [, name, double, single, bare] of tag!.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi)) {
      attrs.set(name!.toLowerCase(), double ?? single ?? bare ?? '');
    }
    const key = (attrs.get('property') ?? attrs.get('name') ?? attrs.get('itemprop'))?.toLowerCase();
    const content = attrs.get('content');
    if (key && content !== undefined && !tags.has(key)) tags.set(key, content);
  }
  return tags;
}

/** What a product page says about its product. Nothing here is trusted beyond being text. */
export function readProduct(html: string, pageUrl: string): ProductPage {
  const nodes = productNodes(html);
  const meta = metaTags(html);
  const first = <T>(pick: (node: Json) => T | null | undefined): T | null => {
    for (const node of nodes) {
      const value = pick(node);
      if (value !== null && value !== undefined && value !== '') return value;
    }
    return null;
  };
  const offers = (node: Json) => list(node.offers).filter(isObject).flatMap((o) => [o, ...list(o.offers).filter(isObject)]);

  const brand = first((n) => (isObject(n.brand) ? clean(n.brand.name, 60) : clean(n.brand, 60))) ?? clean(meta.get('product:brand') ?? meta.get('og:brand'), 60);
  const images = [
    ...nodes.flatMap((n) => imageUrls(n.image)),
    meta.get('og:image:secure_url'),
    meta.get('og:image'),
    meta.get('twitter:image'),
    meta.get('twitter:image:src'),
  ]
    .map((src) => absolute(src ? decode(src) : null, pageUrl))
    .filter((u): u is string => u !== null);

  const price =
    first((n) => offers(n).map((o) => parsePrice(o.price ?? o.lowPrice ?? (isObject(o.priceSpecification) ? o.priceSpecification.price : undefined))).find((p) => p !== null)) ??
    parsePrice(meta.get('product:price:amount') ?? meta.get('og:price:amount') ?? meta.get('price'));
  const currency =
    first((n) => offers(n).map((o) => clean(o.priceCurrency ?? (isObject(o.priceSpecification) ? o.priceSpecification.priceCurrency : undefined), 3)).find((c) => c !== null)) ??
    clean(meta.get('product:price:currency') ?? meta.get('og:price:currency') ?? meta.get('pricecurrency'), 3);

  return {
    title: first((n) => clean(n.name, 200)) ?? clean(meta.get('og:title'), 200) ?? clean(meta.get('twitter:title'), 200) ?? clean(html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1], 200),
    description: first((n) => clean(n.description, 600)) ?? clean(meta.get('og:description') ?? meta.get('description'), 600),
    brand,
    images: [...new Set(images)].slice(0, 4),
    price,
    currency: currency && /^[A-Z]{3}$/i.test(currency) ? currency.toUpperCase() : null,
    color: first((n) => clean(n.color, 60)),
    material: first((n) => clean(n.material, 60)),
    siteName: clean(meta.get('og:site_name'), 60),
  };
}
