import { describe, expect, it } from 'vitest';

import { isPublicAddress, parsePrice, readProduct } from '../../../supabase/functions/_shared/product.ts';
import { guessFromLink, productUrl, shopLabel, storeName } from './links';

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
