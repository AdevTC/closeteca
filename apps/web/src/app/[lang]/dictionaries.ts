export const LOCALES = ['es', 'en'] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = 'es';

export const hasLocale = (value: string): value is Locale => (LOCALES as readonly string[]).includes(value);

const es = {
  meta: {
    title: 'Closeteca: tu armario en el móvil',
    description: 'Haz una foto a tu ropa y Closeteca la cataloga sola. Outfits según el tiempo, la colada al día y tus amigos a un toque.',
  },
  nav: { features: 'Qué hace', pricing: 'Precios', otherLanguage: 'English', download: 'Descargar' },
  hero: {
    title: ['Haz una foto.', 'Tu armario', 'se ordena solo.'],
    body: 'Extiende la ropa sobre la cama y hazle una foto. Closeteca separa cada prenda, le quita el fondo y la guarda con su color, su talla y su marca.',
    bedLabel: 'Ropa extendida sobre la cama, ya catalogada',
    items: [
      { name: 'Camiseta marinera', brand: 'Armor-Lux', size: 'M' },
      { name: 'Polo punto verde', brand: 'Massimo Dutti', size: 'M' },
      { name: 'Vaqueros lavado claro', brand: 'Levi’s', size: 'W32' },
      { name: 'Zapatillas blancas', brand: 'Veja', size: 'EU 43' },
    ],
  },
  tag: { scan: 'Escanéame', platforms: 'iPhone y Android', soon: 'Muy pronto en App Store y Google Play' },
  stores: { ios: 'Descargar en el App Store', android: 'Disponible en Google Play' },
  daily: {
    title: 'Lo que hace por ti cada día',
    items: [
      { title: 'Qué ponerte hoy', body: 'Un outfit cada mañana con lo que tienes limpio y el tiempo que hace en tu ciudad. Si va a llover, nada de ante.' },
      { title: 'Tu semana, planificada', body: 'Siete looks de lunes a domingo sin repetir camiseta antes de que pase por la lavadora.' },
      { title: 'Busca como en una tienda', body: 'Filtra por precio, antigüedad, talla, color, marca o estado. Esa camisa aparece en dos segundos.' },
      { title: 'Tu estilo, en datos', body: 'Tu ADN de estilo, lo que más te pones, lo que llevas meses sin tocar y cuánto te cuesta cada puesta.' },
    ],
  },
  laundry: {
    title: 'Cada prenda sabe dónde está',
    body: 'Marca lo que te pones y Closeteca lleva la cuenta: cada tela tiene sus puestas antes de ir al cesto, y las camisas te esperan en la tabla de planchar.',
    steps: ['Disponible', 'Puesta', 'En el cesto', 'Lavando', 'Para planchar'],
    lineLabel: 'Ciclo de la colada',
  },
  social: {
    title: 'Tus amigos también tienen buen gusto',
    body: 'Sigue a tus amigos y mira qué llevan hoy. ¿Te gusta su chaqueta? Pregúntales de dónde es con un toque. Y muy pronto, si alguien la vende, podrás hacerle una oferta sabiendo antes si te queda bien.',
    question: '¿De dónde es la chaqueta varsity?',
    answer: 'Pull&Bear, del año pasado. ¡Te la vendo!',
    offer: 'Tu oferta: 32 €',
    fits: 'Te queda bien',
    privacy: 'Tú decides qué prendas ve cada persona. La foto original se borra al terminar el escaneo.',
  },
  pricing: {
    title: 'Gratis para empezar',
    note: 'Precios con IVA incluido. Cancela cuando quieras.',
    plans: [
      { name: 'Gratis', price: '0 €', period: '', features: ['Hasta 150 prendas', '10 escaneos al mes', '3 looks con IA al día', 'Colada, planificador y amigos'] },
      { name: 'Pro', price: '4,99 €', period: 'al mes o 39,99 € al año', features: ['Prendas y escaneos sin límite', 'Estilista IA sin límite', 'Planificador con el tiempo de toda la semana', 'Estadísticas completas y tu resumen del año'], featured: true },
      { name: 'Pro+', price: '9,99 €', period: 'al mes', features: ['Todo lo de Pro', 'Menos comisión al vender', 'Armarios de la familia en una cuenta', 'Novedades antes que nadie'] },
    ],
  },
  closing: { title: 'Tu armario cabe en el bolsillo', body: 'Escanea la etiqueta con la cámara del móvil para descargar Closeteca.' },
  footer: { rights: 'Closeteca', privacy: 'Privacidad', terms: 'Condiciones', deleteAccount: 'Eliminar tu cuenta' },
  legal: {
    updated: (date: string) => `Última actualización: ${date}`,
    draft: 'Borrador pendiente de revisión legal. Los datos entre corchetes se completarán antes del lanzamiento.',
    back: 'Volver a Closeteca',
  },
  profile: {
    metaTitle: (name: string, handle: string) => `${name} (@${handle}) en Closeteca`,
    metaPublic: (name: string, count: number) =>
      count === 0 ? `${name} está en Closeteca.` : `Mira ${count === 1 ? 'la prenda' : `las ${count} prendas`} que ${name} comparte en Closeteca y de dónde son.`,
    metaPrivate: (name: string) => `${name} tiene su armario en privado en Closeteca.`,
    pieces: (count: number) => (count === 1 ? '1 prenda a la vista' : `${count} prendas a la vista`),
    buyAt: (store: string) => `Comprar en ${store}`,
    rail: 'Barra del armario',
    privateTitle: 'Armario privado',
    privateBody: (name: string) => `${name} solo enseña su ropa a las personas que le siguen. Pide seguirle desde la app.`,
    emptyTitle: 'Todavía no hay nada colgado',
    emptyBody: (name: string) => `${name} aún no ha hecho pública ninguna prenda.`,
    followTitle: (name: string) => `Sigue a ${name} en Closeteca`,
    followBody: 'Mira qué se pone cada día y pregúntale de dónde es esa prenda que te gusta. Escanea la etiqueta para descargar la app.',
    followMobile: 'Mira qué se pone cada día y pregúntale de dónde es esa prenda que te gusta.',
    imageAlt: (name: string) => `Prendas del armario de ${name} en Closeteca`,
    missingTitle: 'Este perfil no existe',
    missingBody: 'Puede que haya cambiado de nombre de usuario o que el enlace esté mal escrito.',
    home: 'Ir a Closeteca',
  },
};

export type Dictionary = typeof es;

const en: Dictionary = {
  meta: {
    title: 'Closeteca: your closet on your phone',
    description: 'Take one photo of your clothes and Closeteca catalogues them for you. Outfits for the weather, laundry on track and your friends one tap away.',
  },
  nav: { features: 'What it does', pricing: 'Pricing', otherLanguage: 'Español', download: 'Download' },
  hero: {
    title: ['Take one photo.', 'Your closet', 'sorts itself.'],
    body: 'Lay your clothes on the bed and snap them. Closeteca separates every piece, removes the background and files it with its colour, size and brand.',
    bedLabel: 'Clothes laid out on a bed, already catalogued',
    items: [
      { name: 'Breton tee', brand: 'Armor-Lux', size: 'M' },
      { name: 'Green knit polo', brand: 'Massimo Dutti', size: 'M' },
      { name: 'Light-wash jeans', brand: 'Levi’s', size: 'W32' },
      { name: 'White sneakers', brand: 'Veja', size: 'EU 43' },
    ],
  },
  tag: { scan: 'Scan me', platforms: 'iPhone and Android', soon: 'Coming soon to the App Store and Google Play' },
  stores: { ios: 'Download on the App Store', android: 'Get it on Google Play' },
  daily: {
    title: 'What it does for you every day',
    items: [
      { title: 'What to wear today', body: 'An outfit every morning from what is clean and the weather in your city. Rain on the way? No suede.' },
      { title: 'Your week, planned', body: 'Seven looks, Monday to Sunday, without repeating a tee before it has been through the wash.' },
      { title: 'Search like a shop', body: 'Filter by price, age, size, colour, brand or status. That shirt shows up in two seconds.' },
      { title: 'Your style, in numbers', body: 'Your style DNA, what you wear most, what you have not touched in months and what each wear really costs.' },
    ],
  },
  laundry: {
    title: 'Every piece knows where it is',
    body: 'Log what you wear and Closeteca keeps count: each fabric gets its wears before the basket, and shirts wait for you by the ironing board.',
    steps: ['Available', 'Worn', 'In the basket', 'Washing', 'To iron'],
    lineLabel: 'Laundry cycle',
  },
  social: {
    title: 'Your friends have good taste too',
    body: 'Follow your friends and see what they are wearing today. Love their jacket? Ask where it is from in one tap. And soon, if someone sells it, you will be able to make an offer knowing first whether it fits.',
    question: 'Where is the varsity jacket from?',
    answer: 'Pull&Bear, last year. Want it?',
    offer: 'Your offer: €32',
    fits: 'Fits you',
    privacy: 'You choose which pieces each person can see. The original photo is deleted as soon as the scan is done.',
  },
  pricing: {
    title: 'Free to start',
    note: 'Prices include VAT. Cancel any time.',
    plans: [
      { name: 'Free', price: '€0', period: '', features: ['Up to 150 pieces', '10 scans a month', '3 AI looks a day', 'Laundry, planner and friends'] },
      { name: 'Pro', price: '€4.99', period: 'a month or €39.99 a year', features: ['Unlimited pieces and scans', 'Unlimited AI stylist', 'Planner with the whole week’s weather', 'Full stats and your year in review'], featured: true },
      { name: 'Pro+', price: '€9.99', period: 'a month', features: ['Everything in Pro', 'Lower fees when you sell', 'Family closets in one account', 'New features first'] },
    ],
  },
  closing: { title: 'Your closet fits in your pocket', body: 'Scan the tag with your phone camera to download Closeteca.' },
  footer: { rights: 'Closeteca', privacy: 'Privacy', terms: 'Terms', deleteAccount: 'Delete your account' },
  legal: {
    updated: (date: string) => `Last updated: ${date}`,
    draft: 'Draft pending legal review. Details in brackets will be filled in before launch.',
    back: 'Back to Closeteca',
  },
  profile: {
    metaTitle: (name: string, handle: string) => `${name} (@${handle}) on Closeteca`,
    metaPublic: (name: string, count: number) =>
      count === 0 ? `${name} is on Closeteca.` : `See the ${count === 1 ? 'piece' : `${count} pieces`} ${name} shares on Closeteca, and where they are from.`,
    metaPrivate: (name: string) => `${name} keeps their closet private on Closeteca.`,
    pieces: (count: number) => (count === 1 ? '1 piece on show' : `${count} pieces on show`),
    buyAt: (store: string) => `Buy at ${store}`,
    rail: 'Closet rail',
    privateTitle: 'Private closet',
    privateBody: (name: string) => `${name} only shows their clothes to people who follow them. Ask to follow from the app.`,
    emptyTitle: 'Nothing on the rail yet',
    emptyBody: (name: string) => `${name} has not made any piece public yet.`,
    followTitle: (name: string) => `Follow ${name} on Closeteca`,
    followBody: 'See what they wear each day and ask where that piece you like is from. Scan the tag to download the app.',
    followMobile: 'See what they wear each day and ask where that piece you like is from.',
    imageAlt: (name: string) => `Pieces from ${name}’s closet on Closeteca`,
    missingTitle: 'This profile does not exist',
    missingBody: 'They may have changed their username, or the link may be mistyped.',
    home: 'Go to Closeteca',
  },
};

const DICTIONARIES: Record<Locale, Dictionary> = { es, en };

export function getDictionary(locale: Locale): Dictionary {
  return DICTIONARIES[locale];
}
