import { describe, expect, it } from 'vitest';

import { familyDef, guessOrder, importKind, looksLikeOrder, ORDER_TEXT_MAX, readPrices, redactOrder, sizeFromLabel } from './index';

const TODAY = '2026-12-11';

const ZARA_ES = `ZARA
Hola Ana,
Gracias por tu compra. Tu pedido nº 40278461230 se ha realizado el 08/12/2026.

Dirección de envío
Ana García López
Calle de Alcalá 123, 4ºB
28009 Madrid
+34 612 345 678

Resumen del pedido
CAMISA OXFORD AZUL
Ref. 4038/112/400
Talla: M
Color: Azul
1 x 29,95 €

PANTALÓN CHINO BEIGE
Talla: 42
29,95 €

ZAPATILLAS DEPORTIVAS BLANCAS
Talla: 42
Cantidad: 1
39,95 €

Subtotal 99,85 €
Envío 0,00 €
Total 99,85 €
Pagado con Visa terminada en 4242
Entrega estimada: 15/12/2026
Sigue tu pedido: https://www.zara.com/es/es/track?order=40278461230&email=ana%40example.com`;

const ASOS_EN = `Hi Sam,
Thanks for your order! Order date: 2026-11-30

Your items
Black Slim Fit Jeans | Size W32 L32 | £35.00
Navy Wool Coat - Size L - £120.00
Striped Breton T-Shirt
Size: XL
£18.00

Delivery: £4.50
Total: £177.50
Your trainers will arrive soon.`;

const ZALANDO_DE = `Hallo Jonas,
vielen Dank für deine Bestellung vom 03.12.2026.

Lieferadresse:
Jonas Müller
Hauptstraße 5
10115 Berlin

Schwarze Lederjacke
Größe: M
Farbe: Schwarz
189,95 €

Strickpullover grau
Größe: S
49,99 €

Gesamtsumme 239,94 €`;

describe('readPrices', () => {
  it('reads prices written the way shops in each country write them', () => {
    expect(readPrices('1 x 29,95 €')).toEqual([{ amount: 29.95, currency: 'EUR' }]);
    expect(readPrices('€1,299.00 and £18')).toEqual([
      { amount: 1299, currency: 'EUR' },
      { amount: 18, currency: 'GBP' },
    ]);
    expect(readPrices('Preis: 1.299,00 EUR')).toEqual([{ amount: 1299, currency: 'EUR' }]);
    expect(readPrices('CHF 49.90')).toEqual([{ amount: 49.9, currency: 'CHF' }]);
    expect(readPrices('Talla 42')).toEqual([]);
  });
});

describe('sizeFromLabel', () => {
  it('reads letters, waists, EU and shoe sizes for the kind of garment', () => {
    expect(sizeFromLabel('m', 'shirt')).toEqual({ system: 'letter', value: 'M' });
    expect(sizeFromLabel('2XL', 'hoodie')).toEqual({ system: 'letter', value: 'XXL' });
    expect(sizeFromLabel('W32 L32', 'jeans')).toEqual({ system: 'waist', value: 'W32 L32' });
    expect(sizeFromLabel('32', 'jeans')).toEqual({ system: 'waist', value: '32' });
    expect(sizeFromLabel('42', 'trousers')).toEqual({ system: 'eu', value: '42' });
    expect(sizeFromLabel('44,5', 'sneakers')).toEqual({ system: 'shoe_eu', value: '44.5' });
    expect(sizeFromLabel('única', 'bag')).toEqual({ system: 'one', value: 'Única' });
    expect(sizeFromLabel('Einheitsgröße', 'cap')).toEqual({ system: 'one', value: 'Einheitsgröße' });
    expect(sizeFromLabel('para', 'shirt')).toBeUndefined();
    expect(sizeFromLabel('12', 'sneakers')).toBeUndefined();
  });
});

describe('guessOrder', () => {
  it('reads each garment of a Spanish order with its size, colour and price', () => {
    const order = guessOrder(ZARA_ES, 'es', TODAY);
    expect(order.store).toBe('Zara');
    expect(order.currency).toBe('EUR');
    expect(order.date).toBe('2026-12-08');
    expect(order.items.map((i) => [i.name, i.category, i.size?.value, i.price])).toEqual([
      ['Camisa oxford azul', 'shirt', 'M', 29.95],
      ['Pantalón chino beige', 'trousers', '42', 29.95],
      ['Zapatillas deportivas blancas', 'sneakers', '42', 39.95],
    ]);
    expect(order.items[2]!.size).toEqual({ system: 'shoe_eu', value: '42' });
    expect(order.items[0]!.colors).toEqual([familyDef('blue').hex]);
  });

  it('reads garments written on one line, and leaves out sentences without a price', () => {
    const order = guessOrder(ASOS_EN, 'en', TODAY);
    expect(order.currency).toBe('GBP');
    expect(order.date).toBe('2026-11-30');
    expect(order.items.map((i) => [i.name, i.category, i.size, i.price])).toEqual([
      ['Black Slim Fit Jeans', 'jeans', { system: 'waist', value: 'W32 L32' }, 35],
      ['Navy Wool Coat', 'coat', { system: 'letter', value: 'L' }, 120],
      ['Striped Breton T-Shirt', 'tshirt', { system: 'letter', value: 'XL' }, 18],
    ]);
    expect(order.items[2]!.pattern).toBe('striped');
  });

  it('reads a German order, colour labels included', () => {
    const order = guessOrder(ZALANDO_DE, 'de', TODAY);
    expect(order.date).toBe('2026-12-03');
    expect(order.items.map((i) => [i.name, i.category, i.size?.value, i.price])).toEqual([
      ['Schwarze Lederjacke', 'jacket', 'M', 189.95],
      ['Strickpullover grau', 'sweater', 'S', 49.99],
    ]);
  });

  it('reads a French order, with no-break spaces in its prices', () => {
    const text = 'Bonjour Léa,\nMerci pour ta commande du 05/12/2026 !\nVeste en jean bleue\nTaille : M\n59,99 €\nRobe à fleurs\nTaille : 38\n1 299,00 €\nTotal : 1 358,99 €';
    const order = guessOrder(text, 'fr', TODAY);
    expect(order.date).toBe('2026-12-05');
    expect(order.items.map((i) => [i.name, i.category, i.size?.value, i.price])).toEqual([
      ['Veste en jean bleue', 'jacket', 'M', 59.99],
      ['Robe à fleurs', 'dress', '38', 1299],
    ]);
  });

  it('lists a garment once when the email repeats it', () => {
    const twice = 'Pedido 123\nCamiseta blanca 12,95 €\n\nDetalles\nCamiseta blanca 12,95 €\nTotal 12,95 €';
    expect(guessOrder(twice, 'es', TODAY).items).toHaveLength(1);
  });

  it('ignores dates after today, such as the delivery estimate', () => {
    expect(guessOrder('Pedido\nEntrega 20/12/2026\nCamiseta 10 €', 'es', TODAY).date).toBeNull();
  });
});

describe('importKind', () => {
  it('tells an order from a product link someone shared', () => {
    expect(importKind(ZARA_ES)).toBe('order');
    expect(importKind(ASOS_EN)).toBe('order');
    expect(importKind('ZARA - CAMISA OXFORD 29,95 € https://www.zara.com/es/es/camisa-oxford-p04038112.html')).toBe('link');
    expect(importKind('https://www2.hm.com/es_es/productpage.1234.html')).toBe('link');
    expect(importKind('hola')).toBeNull();
    expect(looksLikeOrder('Your order\nWool scarf €25')).toBe(true);
  });
});

describe('redactOrder', () => {
  const redacted = redactOrder(ZARA_ES);

  it('takes out the address, the name, the phone, the card and the order number', () => {
    for (const secret of ['Ana García', 'Alcalá', '28009', '612 345 678', '4242', '40278461230', 'Hola Ana']) expect(redacted).not.toContain(secret);
    expect(redacted).toContain('Hola');
  });

  it('keeps the garments, the prices and the links without their query', () => {
    expect(redacted).toContain('CAMISA OXFORD AZUL');
    expect(redacted).toContain('39,95 €');
    expect(redacted).toContain('https://www.zara.com/es/es/track');
    expect(redacted).not.toContain('example.com');
    expect(guessOrder(redacted, 'es', TODAY).items).toHaveLength(3);
  });

  it('hides emails, IBANs and card endings wherever they are', () => {
    const text = 'Confirmación enviada a ana.garcia+tienda@gmail.com\nIBAN ES91 2100 0418 4502 0005 1332\nTarjeta **** 1234\nCard ending in 9876';
    const out = redactOrder(text);
    for (const secret of ['ana.garcia', 'gmail', '2100 0418', '1234', '9876']) expect(out).not.toContain(secret);
  });

  it('stops hiding an address where the order picks up again', () => {
    const text = 'Enviar a: Sam Smith\n221B Baker Street\nGrey hoodie £40\nTotal £40';
    expect(redactOrder(text)).toBe('Grey hoodie £40\nTotal £40');
  });

  it('caps what leaves the phone', () => {
    expect(redactOrder('a'.repeat(ORDER_TEXT_MAX + 500))).toHaveLength(ORDER_TEXT_MAX);
  });
});
