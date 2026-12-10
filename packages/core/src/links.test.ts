import { describe, expect, it } from 'vitest';

import { isPublicAddress, parsePrice, readProduct } from '../../../supabase/functions/_shared/product.ts';
import { COLOR_FAMILIES } from './colors';
import { guessFromLink, productUrl, readsOnDevice, shopLabel, staysInShop, storeName } from './links';
import type { Locale } from './types';

describe('productUrl', () => {
  it('finds the link in what a shop app shares', () => {
    expect(productUrl('Mira esto en ZARA: https://www.zara.com/es/es/chaqueta-p0123.html?v1=99 ¡Me encanta!')).toBe('https://www.zara.com/es/es/chaqueta-p0123.html?v1=99');
  });

  it('drops tracking but keeps what picks the product', () => {
    expect(productUrl('https://www.hm.com/es_es/productpage.1234.html?colour=2&utm_source=ig&fbclid=x#reviews')).toBe('https://www.hm.com/es_es/productpage.1234.html?colour=2');
  });

  it('accepts a bare shop address and trims trailing punctuation', () => {
    expect(productUrl('mango.com/es/hombre/camisas/camisa-lino_123.html')).toBe('https://mango.com/es/hombre/camisas/camisa-lino_123.html');
    expect(productUrl('(https://www.cos.com/es/item.html).')).toBe('https://www.cos.com/es/item.html');
  });

  it('refuses anything that is not a public website', () => {
    for (const text of ['hola', 'ftp://zara.com/x', 'http://localhost:3000/x', 'http://127.0.0.1/x', 'http://0x7f.1/x', 'https://zara.com:8443/x', 'https://user:pw@zara.com/x', 'http://intranet/x', 'https://printer.local/x', 'http://[::1]/x']) {
      expect(productUrl(text), text).toBeNull();
    }
  });
});

describe('storeName', () => {
  it('names known shops by their brand, whatever the country domain', () => {
    expect(storeName('https://www2.hm.com/es_es/x.html')).toBe('H&M');
    expect(storeName('https://www.amazon.co.uk/dp/B0')).toBe('Amazon');
    expect(storeName('https://shop.mango.com/es/x')).toBe('Mango');
    expect(storeName('https://www.zalando.es/x')).toBe('Zalando');
    expect(shopLabel('https://www.elcorteingles.es/moda/x')).toBe('elcorteingles');
  });

  it('falls back to the site name, then the domain', () => {
    expect(storeName('https://www.thenorthface.es/x', 'The North Face')).toBe('The North Face');
    expect(storeName('https://www.thenorthface.es/x')).toBe('Thenorthface');
  });
});

describe('readsOnDevice', () => {
  it('reads on the phone the shops that turn our server away', () => {
    expect(readsOnDevice('https://www.zara.com/es/es/camiseta-p04087450.html')).toBe(true);
    expect(readsOnDevice('ZARA - CAMISETA https://www.zara.com/share/-p04087450.html')).toBe(true);
    expect(readsOnDevice('https://www2.hm.com/es_es/productpage.1382069001.html')).toBe(true);
    expect(readsOnDevice('https://shop.mango.com/es/es/p/x/37067808')).toBe(true);
    expect(readsOnDevice('https://www.amazon.co.uk/dp/B0')).toBe(true);
  });

  it('leaves the rest to the server', () => {
    expect(readsOnDevice('https://www.zalando.es/camiseta.html')).toBe(false);
    expect(readsOnDevice('https://www.nike.com/es/t/x')).toBe(false);
    expect(readsOnDevice('una camiseta negra')).toBe(false);
    expect(readsOnDevice('http://192.168.1.10/zara')).toBe(false);
  });
});

describe('staysInShop', () => {
  const start = 'https://www.zara.com/es/es/camiseta-p04087450.html';

  it("follows the shop's own pages and redirects", () => {
    expect(staysInShop(start, 'https://www.zara.com/es/es/camiseta-p04087450.html?v1=545425958')).toBe(true);
    expect(staysInShop('https://hm.com/es_es/productpage.1.html', 'https://www2.hm.com/es_es/productpage.1.html')).toBe(true);
  });

  it('refuses other sites, app links and local addresses', () => {
    expect(staysInShop(start, 'https://evil.example.org/zara.com')).toBe(false);
    expect(staysInShop(start, 'https://www.zara.com.evil.io/')).toBe(false);
    expect(staysInShop(start, 'intent://scan/#Intent;scheme=zxing;end')).toBe(false);
    expect(staysInShop(start, 'market://details?id=com.inditex.zara')).toBe(false);
    expect(staysInShop(start, 'http://192.168.1.1/')).toBe(false);
    expect(staysInShop(start, 'about:blank')).toBe(false);
    expect(staysInShop(start, 'see https://www.zara.com/es/')).toBe(false);
  });
});

describe('guessFromLink', () => {
  it('reads a Spanish slug: noun first, pattern and colour words', () => {
    const g = guessFromLink('https://www.zara.com/es/es/chaqueta-vaquera-oversize-p08574402.html', 'es');
    expect(g).toMatchObject({ category: 'jacket', pattern: 'denim', store: 'Zara', name: 'Chaqueta vaquera oversize' });
  });

  it('reads an English slug', () => {
    const g = guessFromLink('https://www.uniqlo.com/uk/en/products/E455498-000/striped-oxford-shirt-navy', 'en');
    expect(g).toMatchObject({ category: 'shirt', pattern: 'striped', name: 'Striped oxford shirt navy' });
    expect(g?.colors).toEqual(['#1F2A4D']);
  });

  it('turns denim trousers into jeans and T-shirts into tshirt', () => {
    expect(guessFromLink('https://x.com/es/pantalon-vaquero-recto.html', 'es')?.category).toBe('jeans');
    expect(guessFromLink('https://x.com/en/organic-t-shirt-white', 'en')).toMatchObject({ category: 'tshirt', colors: ['#F5F5F2'] });
  });

  it('takes the name from what the shop app shared, without the shop', () => {
    const g = guessFromLink('ZARA - CHAQUETA BOMBER NEGRA https://www.zara.com/es/es/-p08574402.html?v1=1', 'es');
    expect(g).toMatchObject({ name: 'Chaqueta bomber negra', category: 'jacket', colors: ['#1C1C1E'], url: 'https://www.zara.com/es/es/-p08574402.html?v1=1' });
    expect(guessFromLink('Mira esto en H&M: Camisa de lino a rayas https://www2.hm.com/es_es/productpage.1234567001.html', 'es')).toMatchObject({
      name: 'Camisa de lino a rayas',
      category: 'shirt',
      pattern: 'striped',
      store: 'H&M',
    });
  });

  it('falls back to the category name when nothing says more', () => {
    expect(guessFromLink('https://www.hm.com/es_es/productpage.1234567001.html', 'es')).toMatchObject({ name: 'Camiseta', category: 'tshirt', colors: ['#8E9096'] });
  });

  it('reads slugs in French, Italian, German and Portuguese', () => {
    const family = (text: string, locale: Locale) => guessFromLink(text, locale)!.colors.map((hex) => COLOR_FAMILIES.find((f) => f.hex === hex)?.id);
    expect(guessFromLink('https://www.sezane.com/fr/product/collection/robe-fleurie-rose', 'fr')).toMatchObject({ category: 'dress', pattern: 'printed', name: 'Robe fleurie rose' });
    expect(guessFromLink('https://www.zalando.fr/levis-501-jean-droit-bleu-le221n0.html', 'fr')).toMatchObject({ category: 'jeans', pattern: 'denim' });
    expect(guessFromLink('https://www.example.it/stivaletti-in-pelle-marroni', 'it')).toMatchObject({ category: 'boots' });
    expect(guessFromLink('https://www.example.it/scarpe-da-ginnastica-bianche', 'it')?.category).toBe('sneakers');
    expect(family('https://www.ovs.it/it/uomo/pantaloni-chino-blu-navy-123.html', 'it')).toEqual(['navy']);
    expect(guessFromLink('https://www.example.pt/calcoes-de-banho-azul-marinho', 'pt')?.category).toBe('shorts');
    expect(guessFromLink('https://www.zara.com/pt/pt/calcas-de-ganga-straight-p123.html', 'pt')).toMatchObject({ category: 'jeans', pattern: 'denim' });
    expect(family('https://www.example.pt/camisola-gola-alta-preta', 'pt')).toEqual(['black']);
  });

  it('reads German compounds by their last part, and the pattern by their first', () => {
    expect(guessFromLink('https://www.aboutyou.de/p/only/lederjacke-schwarz-123', 'de')).toMatchObject({ category: 'jacket', pattern: 'solid' });
    expect(guessFromLink('https://www.zalando.de/levis-jeansjacke-blau-le222.html', 'de')).toMatchObject({ category: 'jacket', pattern: 'denim' });
    expect(guessFromLink('https://www.example.de/damen-jeanshose-blau', 'de')?.category).toBe('jeans');
    expect(guessFromLink('https://www.example.de/minirock-kariert-rot', 'de')).toMatchObject({ category: 'skirt', pattern: 'checked' });
    // Whole words win over their last part: a Strickjacke is a cardigan, a Daunenjacke a coat.
    expect(guessFromLink('https://www.example.de/strickjacke-beige', 'de')?.category).toBe('sweater');
    expect(guessFromLink('https://www.example.de/daunenjacke-marineblau', 'de')?.category).toBe('coat');
    expect(guessFromLink('https://www.example.de/handschuhe-leder', 'de')?.category).toBe('accessory');
    expect(guessFromLink('https://www.example.de/herren-strickpullover-dunkelgruen-123', 'de')).toMatchObject({ category: 'sweater', pattern: 'knit', colors: [COLOR_FAMILIES.find((f) => f.id === 'green')!.hex] });
    expect(guessFromLink('https://www.example.de/weiße-sneaker', 'de')).toMatchObject({ category: 'sneakers', colors: [COLOR_FAMILIES.find((f) => f.id === 'white')!.hex] });
  });

  it('calls a knitted jacket a cardigan, but not a knitted blazer', () => {
    expect(guessFromLink('https://www.zara.com/es/es/chaqueta-de-punto-p1.html', 'es')?.category).toBe('sweater');
    expect(guessFromLink('https://www.example.pt/casaco-de-malha-cinzento', 'pt')?.category).toBe('sweater');
    expect(guessFromLink('https://www.zara.com/es/es/americana-de-punto-p1.html', 'es')?.category).toBe('jacket');
  });

  it('takes "azul marino" and "verde oliva" as one colour', () => {
    const family = (text: string) => guessFromLink(text, 'es')!.colors.map((hex) => COLOR_FAMILIES.find((f) => f.hex === hex)?.id);
    expect(family('https://www.zara.com/es/es/camisa-azul-marino-p1.html')).toEqual(['navy']);
    expect(family('https://www.zara.com/es/es/pantalon-verde-oliva-p1.html')).toEqual(['olive']);
    expect(family('https://www.asos.com/x/shorts-navy-blue/prd/1')).toEqual(['navy']);
    expect(family('https://www.zara.com/es/es/camisa-rayas-azul-blanco-p1.html')).toEqual(['blue', 'white']);
  });

  it('keeps words that mean something else elsewhere from naming the garment', () => {
    expect(guessFromLink('https://www.asos.com/x/pull-on-shorts-navy/prd/1', 'en')?.category).toBe('shorts');
    expect(guessFromLink('https://www.example.com/rock-band-t-shirt-black', 'en')?.category).toBe('tshirt');
    expect(guessFromLink('https://www.example.es/vaquero-cintura-alta', 'es')?.category).toBe('jeans');
  });

  it('falls back to the category name in the reader’s language', () => {
    expect(guessFromLink('https://www.hm.com/de_de/productpage.1234567001.html', 'de')?.name).toBe('T-Shirt');
    expect(guessFromLink('https://www.hm.com/pt_pt/productpage.1234567001.html', 'pt')?.name).toBe('T-shirt');
  });

  it('is null without a link', () => expect(guessFromLink('chaqueta negra', 'es')).toBeNull());
});

describe('readProduct', () => {
  const page = (head: string) => `<!doctype html><html><head>${head}</head><body></body></html>`;

  it('prefers the JSON-LD product, even inside a @graph', () => {
    const html = page(`
      <title>Ignore me | Shop</title>
      <script type="application/ld+json">{"@context":"https://schema.org","@graph":[{"@type":"WebPage"},
        {"@type":["Product"],"name":"Chaqueta denim &amp; borrego","brand":{"@type":"Brand","name":"ZARA"},
         "image":[{"@type":"ImageObject","url":"/img/1.jpg"},"https://cdn.shop.com/2.jpg"],"color":"Azul",
         "offers":{"@type":"AggregateOffer","offers":[{"price":"59,95","priceCurrency":"eur"}]}}]}</script>
      <meta property="og:image" content="https://cdn.shop.com/og.jpg">`);
    expect(readProduct(html, 'https://www.zara.com/es/x.html')).toMatchObject({
      title: 'Chaqueta denim & borrego',
      brand: 'ZARA',
      images: ['https://www.zara.com/img/1.jpg', 'https://cdn.shop.com/2.jpg', 'https://cdn.shop.com/og.jpg'],
      price: 59.95,
      currency: 'EUR',
      color: 'Azul',
    });
  });

  it('falls back to Open Graph and product meta tags, attributes in any order', () => {
    const html = page(`
      <meta content="Camisa de lino" property="og:title" />
      <meta property='og:image' content='//cdn.mango.com/camisa.jpg?w=800&amp;q=80'>
      <meta property="product:price:amount" content="1.299,00">
      <meta property="product:price:currency" content="EUR">
      <meta property="og:site_name" content="MANGO">
      <script type="application/ld+json">{ broken json</script>`);
    expect(readProduct(html, 'https://shop.mango.com/es/x')).toMatchObject({
      title: 'Camisa de lino',
      images: ['https://cdn.mango.com/camisa.jpg?w=800&q=80'],
      price: 1299,
      currency: 'EUR',
      siteName: 'MANGO',
      brand: null,
    });
  });

  it('reads what the phone copies from a page: the title, meta tags and JSON-LD, nothing else', () => {
    // As the hidden browser on the phone writes it (lib/page-reader.tsx): Zara, after its JSON-LD.
    const zara = [
      '<title>CAMISETA TANK RIB BÁSICA - Blanco | ZARA España</title>',
      '<meta property="og:title" content="CAMISETA TANK RIB BÁSICA">',
      '<meta property="og:site_name" content="ZARA">',
      '<script type="application/ld+json">{"@type":"ProductGroup","name":"CAMISETA TANK RIB BÁSICA","brand":{"@type":"Brand","name":"ZARA"},"material":"algodón/elastano","description":"Cuello redondo <\\/script> amplio","image":["https://static.zara.net/p.jpg?w=560"],"hasVariant":[{"@type":"Product","offers":{"price":12.95,"priceCurrency":"EUR"}}]}</script>',
    ].join('\n');
    expect(readProduct(zara, 'https://www.zara.com/es/es/camiseta-tank-rib-basica-p04087450.html')).toMatchObject({
      title: 'CAMISETA TANK RIB BÁSICA',
      brand: 'ZARA',
      material: 'algodón/elastano',
      description: 'Cuello redondo amplio',
      images: ['https://static.zara.net/p.jpg?w=560'],
      siteName: 'ZARA',
    });
    // Mango publishes no JSON-LD: Open Graph and itemprop price tags.
    const mango = [
      '<title>Jeans rectos strass | MANGO España (Península y Baleares)</title>',
      '<meta property="og:title" content="Jeans rectos strass | MANGO España (Península y Baleares)">',
      '<meta property="og:image" content="https://media.mango.com/is/image/punto/37067808-TS-002?wid=1024">',
      '<meta itemprop="priceCurrency" content="EUR">',
      '<meta itemprop="price" content="59.99">',
    ].join('\n');
    expect(readProduct(mango, 'https://shop.mango.com/es/es/p/mujer/vaqueros/balloon/jeans-rectos-strass/37067808/TS/00')).toMatchObject({
      title: 'Jeans rectos strass | MANGO España (Península y Baleares)',
      images: ['https://media.mango.com/is/image/punto/37067808-TS-002?wid=1024'],
      price: 59.99,
      currency: 'EUR',
    });
  });

  it('uses the <title> when there is nothing else, and never invents a price', () => {
    expect(readProduct(page('<title> Botas Chelsea \n de piel </title>'), 'https://x.es/')).toMatchObject({ title: 'Botas Chelsea de piel', images: [], price: null, currency: null });
  });

  it('parses prices however the shop writes them', () => {
    expect(parsePrice('29,95 €')).toBe(29.95);
    expect(parsePrice('$1,299.50')).toBe(1299.5);
    expect(parsePrice(49)).toBe(49);
    expect(parsePrice('0')).toBeNull();
    expect(parsePrice('gratis')).toBeNull();
  });
});

describe('isPublicAddress', () => {
  it('refuses private, loopback and link-local addresses', () => {
    for (const ip of ['10.0.0.8', '127.0.0.1', '169.254.169.254', '172.20.1.1', '192.168.1.1', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
  });

  it('accepts public ones', () => {
    for (const ip of ['151.101.1.69', '8.8.8.8', '2a04:4e42::645']) expect(isPublicAddress(ip), ip).toBe(true);
  });
});
