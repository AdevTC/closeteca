// An order confirmation email, pasted or shared as text: the clothes in it, each with its size and
// price, plus the shop and the day it was ordered.
//
// Before the text leaves the phone, `redactOrder` takes out what says who you are (address, email,
// phone, card, greeting). The import-order Edge Function reads the rest with Claude; `guessOrder`
// reads it here, line by line, for the demo and guests.

import { MESSAGES } from './i18n/messages';
import { garmentInText, plainWords, productUrl, storeInText, type WordsGarment } from './links';
import { sizeFromLabel } from './sizes';
import type { ISODate, Locale, SizeSpec } from './types';

/** The most text an order may have once redacted; an email's text is a few kB. */
export const ORDER_TEXT_MAX = 30_000;
/** The most garments taken from one order. */
export const ORDER_MAX_ITEMS = 40;

export interface Money {
  amount: number;
  /** ISO 4217: EUR, GBP, USD, CHF. */
  currency: string;
}

const SYMBOLS: Record<string, string> = { '€': 'EUR', EUR: 'EUR', '£': 'GBP', GBP: 'GBP', $: 'USD', USD: 'USD', CHF: 'CHF' };
// Thousands split by a dot, a comma, an apostrophe (Swiss) or a no-break space (French).
const AMOUNT = String.raw`(?:\d{1,3}(?:[.,'  ]\d{3})+|\d+)(?:[.,]\d{1,2})?(?!\d)`;
const SYMBOL = String.raw`€|£|\$|EUR|GBP|USD|CHF`;
const PRICE = new RegExp(String.raw`(?:(${SYMBOL})\s?(${AMOUNT}))|(?:(${AMOUNT})\s?(${SYMBOL}))`, 'gi');

/** "1.299,00" → 1299, "1,299.00" → 1299, "29,95" → 29.95, "12.500" → 12500. */
function parseAmount(text: string): number {
  const last = Math.max(text.lastIndexOf(','), text.lastIndexOf('.'));
  const decimals = last >= 0 && text.length - last - 1 <= 2 ? text.slice(last + 1) : '';
  const whole = (decimals ? text.slice(0, last) : text).replace(/[.,'  ]/g, '');
  return Number(`${whole}.${decimals || '0'}`);
}

/** Every price in a line, in order: "29,95 €", "€29.95", "EUR 29,95", "CHF 49.90". */
export function readPrices(line: string): Money[] {
  return [...line.matchAll(PRICE)].map((m) => ({
    amount: parseAmount((m[2] ?? m[3])!),
    currency: SYMBOLS[(m[1] ?? m[4])!.toUpperCase()]!,
  }));
}

/** Lowercase, without accents: how the patterns below are written. */
const flat = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/ß/g, 'ss');

/** Lines about the order, not a garment in it: totals, shipping, taxes, discounts, payment. */
const NOT_ITEMS = new Set([
  ...['subtotal', 'total', 'totale', 'gesamt', 'gesamtbetrag', 'gesamtsumme', 'zwischensumme', 'summe', 'importe'],
  ...['envio', 'gastos', 'shipping', 'delivery', 'livraison', 'spedizione', 'versand', 'versandkosten', 'lieferung', 'portes', 'entrega', 'envoi'],
  ...['iva', 'vat', 'tax', 'taxes', 'impuestos', 'tva', 'mwst', 'ust', 'imposto', 'impostos'],
  ...['descuento', 'discount', 'remise', 'reduction', 'sconto', 'rabatt', 'desconto', 'cupon', 'coupon', 'gutschein', 'promo', 'promocion'],
  ...['pago', 'payment', 'paiement', 'pagamento', 'zahlung', 'zahlungsart', 'reembolso', 'refund', 'remboursement', 'rimborso', 'erstattung', 'devolucion', 'return', 'retour', 'reso'],
]);

/** Words that say a text is an order: pedido, order, commande, ordine, Bestellung, encomenda… */
const ORDER_WORDS = new Set([
  ...['pedido', 'pedidos', 'order', 'orders', 'commande', 'commandes', 'ordine', 'ordini', 'bestellung', 'bestellungen', 'bestellnummer', 'encomenda', 'encomendas'],
  ...['compra', 'purchase', 'achat', 'acquisto', 'kauf', 'recibo', 'receipt', 'factura', 'invoice', 'facture', 'fattura', 'rechnung', 'fatura'],
]);

const GROSSE = 'gr(?:ö|oe|o)(?:ss|ß)e';
/** "Talla: M", "Size 42", "Taille unique", "Gr. W32 L34", "Größe: Einheitsgröße": the size is the capture. */
const SIZE_LABEL = new RegExp(
  // A separator between label and size, so "Tallas" isn't size S; "Gr" only abbreviated ("Gr. M"), so "grau" isn't size "au".
  String.raw`(?:^|[\s(|,;/-])(?:(?:talla|size|taille|taglia|${GROSSE}|tamanho)(?:\s*[.:\-]\s*|\s+)|(?:tam|gr)\s*[.:]\s*)([uú]nica|talla [uú]nica|one size|taille unique|taglia unica|einheits${GROSSE}|tamanho [uú]nico|w\d{2}(?:\s?l\d{2})?|[a-z0-9]{1,4}(?:[.,]5)?)(?![\p{L}\d])`,
  'iu',
);
/** "Color: azul marino", "Farbe: Schwarz": the colour's words are the capture. */
const COLOUR_LABEL = /(?:^|[\s(|,;/-])(?:color|colour|couleur|colore|farbe|cor)\s*[:\-]\s*([^|;,()\d]+)/iu;
/** A line that is only a label of the garment above: "Talla: M", "Color: azul", "Cantidad: 1". */
const LABEL_LINE = new RegExp(
  String.raw`^[\s\-–•*]*(?:talla|size|taille|taglia|${GROSSE}|tamanho|color|colour|couleur|colore|farbe|cor|cantidad|qty|quantity|quantité|quantità|menge|anzahl|quantidade|ref|art)(?![\p{L}])`,
  'iu',
);
const QUANTITY = /(^\s*\d{1,2}\s*[x×]\s+)|(\s+[x×]\s*\d{1,2}\s*$)|((?:cant|cantidad|qty|quantity|quantite|quantita|menge|anzahl|quantidade|qte|uds?)\s*\.?\s*:?\s*\d{1,2})/giu;
const REFERENCE = /\b(?:ref|art|sku|referencia|reference|artikelnummer|art-nr|codigo)\s*\.?\s*(?:n[ºo°.]\s*)?:?\s*[\w./-]+/giu;

export interface OrderItem extends WordsGarment {
  name: string;
  size?: SizeSpec;
  /** The price of one, when the order says it. */
  price?: number;
  currency?: string;
}

export interface OrderGuess {
  store: string | null;
  currency: string | null;
  /** The day it was ordered, when the text says so. */
  date: ISODate | null;
  items: OrderItem[];
}

interface Block {
  line: string;
  extra: string[];
  prices: Money[];
}

/** A line that names a garment of the order: short, not a total, not a label of the one before. */
function isItemLine(line: string): boolean {
  const words = plainWords(line);
  if (!words.length || words.length > 14) return false;
  if (words.some((w) => NOT_ITEMS.has(w)) || LABEL_LINE.test(line)) return false;
  return garmentInText(line.replace(/https?:\/\/\S+/g, ' ')) !== null;
}

/** The garments of an order, each with the few lines after it (size, colour, price). */
function blocks(text: string): Block[] {
  const out: Block[] = [];
  let current: Block | null = null;
  let since = 0;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    if (isItemLine(line)) {
      current = { line, extra: [], prices: readPrices(line) };
      out.push(current);
      since = 0;
      continue;
    }
    if (!current || ++since > 5) continue;
    if (plainWords(line).some((w) => NOT_ITEMS.has(w))) {
      current = null;
      continue;
    }
    current.extra.push(line);
    if (!current.prices.length) current.prices = readPrices(line);
  }
  return out;
}

function cleanName(line: string): string {
  const name = line
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(PRICE, ' ')
    .replace(QUANTITY, ' ')
    .replace(REFERENCE, ' ')
    .replace(new RegExp(SIZE_LABEL.source, 'giu'), ' ')
    .replace(new RegExp(COLOUR_LABEL.source, 'giu'), ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s\-–—|·:,.]+|[\s\-–—|·:,.]+$/g, '')
    .slice(0, 80);
  const shouted = name === name.toUpperCase() && /\p{L}{3}/u.test(name);
  const cased = shouted ? name.toLowerCase() : name;
  return cased.charAt(0).toUpperCase() + cased.slice(1);
}

function readItem(block: Block, locale: Locale): OrderItem {
  const all = [block.line, ...block.extra];
  const colour = all.map((l) => l.match(COLOUR_LABEL)?.[1]).find(Boolean) ?? '';
  const garment = garmentInText(`${block.line} ${colour}`)!;
  const size = all.map((l) => l.match(SIZE_LABEL)?.[1]).map((s) => (s ? sizeFromLabel(s, garment.category) : undefined)).find(Boolean);
  const price = block.prices[0];
  return {
    ...garment,
    name: cleanName(block.line) || MESSAGES[locale].category[garment.category],
    ...(size ? { size } : {}),
    ...(price ? { price: price.amount, currency: price.currency } : {}),
  };
}

/** The day the order was placed: the earliest date in it that isn't after today. */
function orderDate(text: string, today: ISODate): ISODate | null {
  const found: string[] = [];
  for (const m of text.matchAll(/\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2})\b/g)) found.push(`${m[3]}-${m[2]!.padStart(2, '0')}-${m[1]!.padStart(2, '0')}`);
  for (const m of text.matchAll(/\b(20\d{2})-(\d{2})-(\d{2})\b/g)) found.push(`${m[1]}-${m[2]}-${m[3]}`);
  const valid = found.filter((d) => {
    const [y, mo, day] = d.split('-').map(Number) as [number, number, number];
    const date = new Date(Date.UTC(y, mo - 1, day));
    return date.getUTCMonth() === mo - 1 && date.getUTCDate() === day && d <= today;
  });
  return valid.sort()[0] ?? null;
}

/**
 * The clothes in an order's text, read without AI: each line that names a garment, with the size,
 * colour and price in the lines after it. The demo's stand-in for import-order.
 */
export function guessOrder(text: string, locale: Locale, today: ISODate): OrderGuess {
  const seen = new Set<string>();
  const items: OrderItem[] = [];
  // Only garments with a price: a sentence that mentions clothes ("your trainers ship today") has none.
  for (const block of blocks(text).filter((b) => b.prices.length > 0)) {
    const item = readItem(block, locale);
    // Emails often list the order twice (a summary, then the details).
    const key = `${flat(item.name)}|${item.size?.value ?? ''}|${item.price ?? ''}`;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
    if (items.length === ORDER_MAX_ITEMS) break;
  }
  const currencies = items.map((i) => i.currency).filter((c): c is string => !!c);
  const currency = currencies.sort((a, b) => currencies.filter((c) => c === b).length - currencies.filter((c) => c === a).length)[0] ?? null;
  return { store: storeInText(text), currency, date: orderDate(text, today), items };
}

/**
 * Whether pasted text is an order rather than one product's link: at least one garment with a
 * price, and either the word "order" (in any of the app's languages) or a second priced garment.
 */
export function looksLikeOrder(text: string): boolean {
  const priced = blocks(text).filter((b) => b.prices.length > 0).length;
  if (!priced) return false;
  if (priced >= 2) return true;
  const words = new Set(plainWords(text));
  return [...ORDER_WORDS].some((w) => words.has(w));
}

/** What the import sheet does with pasted text: read an order, import a product link, or nothing yet. */
export function importKind(text: string): 'order' | 'link' | null {
  if (looksLikeOrder(text)) return 'order';
  return productUrl(text) ? 'link' : null;
}

const HIDDEN = '•••';

/** Headings of an address block, in the app's languages: what follows them is who and where you are. */
const ADDRESS_HEADING =
  /^[\s*#>|-]*(direccion|direccion de (envio|entrega|facturacion)|datos de (envio|entrega|facturacion)|enviar a|enviado a|shipping address|delivery address|billing address|ship to|shipped to|deliver(ed)? to|adresse|adresse de (livraison|facturation)|livre a|livraison a|indirizzo|indirizzo di (spedizione|consegna|fatturazione)|spedito a|consegna a|lieferadresse|rechnungsadresse|versandadresse|lieferanschrift|lieferung an|empfanger|morada|morada de (entrega|faturacao)|endereco|endereco de (entrega|faturacao)|entregar a|destinatario)\b/;
const GREETING = /^(\s*)(hola|buenas|hi|hello|hey|dear|bonjour|salut|ciao|gentile|caro|cara|hallo|liebe|lieber|sehr geehrte[rs]?|ola|olá|querid[oa]|estimad[oa]|cher|chere|chère)\b.*$/iu;

/**
 * The order's text without what says who you are: address blocks, the greeting's name, emails,
 * phone and long reference numbers, card endings, IBANs and the query part of links (where
 * tracking links carry your email). Capped at ORDER_TEXT_MAX.
 */
export function redactOrder(text: string): string {
  const kept: string[] = [];
  let skipping = 0;
  for (const line of text.replace(/\r\n?/g, '\n').split('\n')) {
    if (skipping > 0) {
      // An address ends at a blank line, or where the order starts again (a price, a heading).
      const words = plainWords(line);
      if (!line.trim() || readPrices(line).length || words.some((w) => NOT_ITEMS.has(w) || ORDER_WORDS.has(w))) skipping = 0;
      else {
        skipping--;
        continue;
      }
    }
    if (ADDRESS_HEADING.test(flat(line))) {
      skipping = 6;
      continue;
    }
    kept.push(line.replace(GREETING, (_, space: string, word: string) => `${space}${word}`));
  }
  return kept
    .join('\n')
    .replace(/https?:\/\/[^\s<>"']+/gi, (url) => url.replace(/[?#].*$/, ''))
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, HIDDEN)
    .replace(/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}(?:\s?[A-Z0-9]{1,3})?\b/g, HIDDEN)
    .replace(/(?:[*x•·]{2,}[\s-]?)+\d{2,4}\b/gi, HIDDEN)
    .replace(/\b(terminada en|acabada en|ending in|ends in|se terminant par|terminant par|che termina con|termina con|endet auf|endend auf|terminado em|termina em)\s*\d{2,4}\b/giu, `$1 ${HIDDEN}`)
    .replace(/(?<![\d.,])\+?\d(?:[\s().-]?\d){8,}(?![\d.,]*\d)/g, HIDDEN)
    .replace(/\n{3,}/g, '\n\n')
    .trim()
    .slice(0, ORDER_TEXT_MAX);
}
