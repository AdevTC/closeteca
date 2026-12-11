/** The landing in Spanish: the original every other language is typed against. */
export const es = {
  meta: {
    title: 'Closeteca: tu armario en el móvil',
    description: 'Haz una foto a tu ropa y Closeteca la cataloga sola. Outfits según el tiempo, la colada al día y tus amigos a un toque.',
  },
  nav: { features: 'Qué hace', pricing: 'Precios', language: 'Idioma', download: 'Descargar' },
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
    body: 'Marca lo que te pones y Closeteca lleva la cuenta: cada tela tiene sus puestas antes de ir al cesto, y las camisas te esperan en la tabla de planchar. El cesto se reparte solo en coladas (blancos, oscuros, colores, a mano), cada una a su temperatura.',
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
    onlyIn: 'Por ahora, este documento solo está en español y en inglés.',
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
