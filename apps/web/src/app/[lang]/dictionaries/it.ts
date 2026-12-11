import type { Dictionary } from './es';

export const it: Dictionary = {
  meta: {
    title: 'Closeteca: il tuo armadio nel telefono',
    description: 'Una foto ai tuoi vestiti e Closeteca li cataloga da sola. Outfit in base al meteo, il bucato in ordine e i tuoi amici a portata di tocco.',
  },
  nav: { features: 'Cosa fa', pricing: 'Prezzi', language: 'Lingua', download: 'Scarica' },
  hero: {
    title: ['Scatta una foto.', 'Il tuo armadio', 'si ordina da solo.'],
    body: 'Stendi i vestiti sul letto e fotografali. Closeteca separa ogni capo, toglie lo sfondo e lo archivia con il suo colore, la sua taglia e la sua marca.',
    bedLabel: 'Vestiti stesi su un letto, già catalogati',
    items: [
      { name: 'Maglia alla marinara', brand: 'Armor-Lux', size: 'M' },
      { name: 'Polo in maglia verde', brand: 'Massimo Dutti', size: 'M' },
      { name: 'Jeans lavaggio chiaro', brand: 'Levi’s', size: 'W32' },
      { name: 'Sneakers bianche', brand: 'Veja', size: 'EU 43' },
    ],
  },
  tag: { scan: 'Scansionami', platforms: 'iPhone e Android', soon: 'Presto su App Store e Google Play' },
  stores: { ios: 'Scarica su App Store', android: 'Disponibile su Google Play' },
  daily: {
    title: 'Cosa fa per te ogni giorno',
    items: [
      { title: 'Cosa mettere oggi', body: 'Un outfit ogni mattina con quello che hai di pulito e il meteo della tua città. Arriva la pioggia? Niente scamosciato.' },
      { title: 'La tua settimana, pianificata', body: 'Sette look dal lunedì alla domenica, senza ripetere una maglietta prima che sia passata in lavatrice.' },
      { title: 'Cerca come in un negozio', body: 'Filtra per prezzo, età, taglia, colore, marca o stato. Quella camicia salta fuori in due secondi.' },
      { title: 'Il tuo stile, in numeri', body: 'Il tuo DNA di stile, quello che indossi di più, quello che non tocchi da mesi e quanto ti costa davvero ogni volta che lo metti.' },
    ],
  },
  laundry: {
    title: 'Ogni capo sa dov’è',
    body: 'Segna quello che indossi e Closeteca tiene il conto: ogni tessuto ha i suoi utilizzi prima del cesto, e le camicie ti aspettano vicino all’asse da stiro. Il cesto si divide da solo in lavatrici (bianchi, scuri, colorati, a mano), ognuna alla sua temperatura.',
    steps: ['Disponibile', 'Indossato', 'Nel cesto', 'In lavatrice', 'Da stirare'],
    lineLabel: 'Ciclo del bucato',
  },
  social: {
    title: 'Anche i tuoi amici hanno buon gusto',
    body: 'Segui i tuoi amici e guarda cosa indossano oggi. Ti piace la loro giacca? Chiedi da dove viene con un tocco. E presto, se qualcuno la vende, potrai fare un’offerta sapendo prima se ti sta bene.',
    question: 'Da dove viene il bomber college?',
    answer: 'Pull&Bear, dell’anno scorso. Te lo vendo!',
    offer: 'La tua offerta: 32 €',
    fits: 'Ti sta bene',
    privacy: 'Scegli tu quali capi vede ogni persona. La foto originale viene cancellata appena finisce la scansione.',
  },
  pricing: {
    title: 'Gratis per iniziare',
    note: 'Prezzi IVA inclusa. Disdici quando vuoi.',
    plans: [
      { name: 'Gratis', price: '0 €', period: '', features: ['Fino a 150 capi', '10 scansioni al mese', '3 look con IA al giorno', 'Bucato, planner e amici'] },
      { name: 'Pro', price: '4,99 €', period: 'al mese o 39,99 € all’anno', features: ['Capi e scansioni illimitati', 'Stylist IA illimitato', 'Planner con il meteo di tutta la settimana', 'Statistiche complete e il tuo anno in sintesi'], featured: true },
      { name: 'Pro+', price: '9,99 €', period: 'al mese', features: ['Tutto quello che c’è in Pro', 'Commissioni più basse quando vendi', 'Gli armadi della famiglia in un solo account', 'Le novità prima di tutti'] },
    ],
  },
  closing: { title: 'Il tuo armadio sta in tasca', body: 'Inquadra l’etichetta con la fotocamera del telefono per scaricare Closeteca.' },
  footer: { rights: 'Closeteca', privacy: 'Privacy', terms: 'Condizioni', deleteAccount: 'Elimina il tuo account' },
  legal: {
    updated: (date: string) => `Ultimo aggiornamento: ${date}`,
    draft: 'Bozza in attesa di revisione legale. I dati tra parentesi quadre saranno completati prima del lancio.',
    back: 'Torna a Closeteca',
    onlyIn: 'Per ora questo documento esiste solo in inglese e in spagnolo.',
  },
  profile: {
    metaTitle: (name: string, handle: string) => `${name} (@${handle}) su Closeteca`,
    metaPublic: (name: string, count: number) =>
      count === 0 ? `${name} è su Closeteca.` : `Guarda ${count === 1 ? 'il capo' : `i ${count} capi`} che ${name} condivide su Closeteca e da dove ${count === 1 ? 'viene' : 'vengono'}.`,
    metaPrivate: (name: string) => `${name} tiene il suo armadio privato su Closeteca.`,
    pieces: (count: number) => (count === 1 ? '1 capo in vista' : `${count} capi in vista`),
    buyAt: (store: string) => `Compra da ${store}`,
    rail: 'Stender dell’armadio',
    privateTitle: 'Armadio privato',
    privateBody: (name: string) => `${name} mostra i suoi vestiti solo ai suoi follower. Chiedi di seguire il profilo dall’app.`,
    emptyTitle: 'Ancora niente sullo stender',
    emptyBody: (name: string) => `${name} non ha ancora reso pubblico nessun capo.`,
    followTitle: (name: string) => `Segui ${name} su Closeteca`,
    followBody: 'Guarda cosa indossa ogni giorno e chiedi da dove viene il capo che ti piace. Inquadra l’etichetta per scaricare l’app.',
    followMobile: 'Guarda cosa indossa ogni giorno e chiedi da dove viene il capo che ti piace.',
    imageAlt: (name: string) => `Capi dell’armadio di ${name} su Closeteca`,
    missingTitle: 'Questo profilo non esiste',
    missingBody: 'Forse ha cambiato nome utente, o il link è scritto male.',
    home: 'Vai a Closeteca',
  },
};
