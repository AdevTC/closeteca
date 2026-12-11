import type { Dictionary } from './es';

export const de: Dictionary = {
  meta: {
    title: 'Closeteca: dein Kleiderschrank auf dem Handy',
    description: 'Ein Foto von deiner Kleidung, und Closeteca sortiert sie von selbst. Outfits passend zum Wetter, die Wäsche im Blick und deine Freunde nur einen Tipp entfernt.',
  },
  nav: { features: 'Was sie kann', pricing: 'Preise', language: 'Sprache', download: 'Laden' },
  hero: {
    title: ['Ein Foto.', 'Dein Schrank', 'räumt sich selbst auf.'],
    body: 'Leg deine Kleidung aufs Bett und mach ein Foto. Closeteca trennt jedes Teil, entfernt den Hintergrund und legt es mit Farbe, Größe und Marke ab.',
    bedLabel: 'Kleidung auf einem Bett, schon sortiert',
    items: [
      { name: 'Ringelshirt', brand: 'Armor-Lux', size: 'M' },
      { name: 'Grünes Strickpolo', brand: 'Massimo Dutti', size: 'M' },
      { name: 'Helle Jeans', brand: 'Levi’s', size: 'W32' },
      { name: 'Weiße Sneaker', brand: 'Veja', size: 'EU 43' },
    ],
  },
  tag: { scan: 'Scan mich', platforms: 'iPhone und Android', soon: 'Bald im App Store und bei Google Play' },
  stores: { ios: 'Laden im App Store', android: 'Jetzt bei Google Play' },
  daily: {
    title: 'Was sie jeden Tag für dich tut',
    items: [
      { title: 'Was du heute anziehst', body: 'Jeden Morgen ein Outfit aus dem, was sauber ist, passend zum Wetter in deiner Stadt. Regen im Anmarsch? Kein Wildleder.' },
      { title: 'Deine Woche, geplant', body: 'Sieben Looks von Montag bis Sonntag, ohne ein T-Shirt zu wiederholen, bevor es in der Wäsche war.' },
      { title: 'Such wie im Laden', body: 'Filter nach Preis, Alter, Größe, Farbe, Marke oder Status. Das eine Hemd taucht in zwei Sekunden auf.' },
      { title: 'Dein Stil in Zahlen', body: 'Deine Stil-DNA, was du am meisten trägst, was du seit Monaten nicht angefasst hast und was dich jedes Tragen wirklich kostet.' },
    ],
  },
  laundry: {
    title: 'Jedes Teil weiß, wo es ist',
    body: 'Trag ein, was du anziehst, und Closeteca zählt mit: Jeder Stoff hat seine Tragezahl bis zum Wäschekorb, und die Hemden warten am Bügelbrett auf dich. Der Wäschekorb teilt sich von selbst in Maschinen auf (Weißes, Dunkles, Buntes, Handwäsche), jede bei ihrer Temperatur.',
    steps: ['Verfügbar', 'Getragen', 'Im Wäschekorb', 'In der Wäsche', 'Zum Bügeln'],
    lineLabel: 'Waschkreislauf',
  },
  social: {
    title: 'Deine Freunde haben auch Geschmack',
    body: 'Folge deinen Freunden und sieh, was sie heute tragen. Dir gefällt ihre Jacke? Frag mit einem Tipp, woher sie ist. Und bald kannst du ein Angebot machen, wenn jemand sie verkauft, und weißt vorher, ob sie dir passt.',
    question: 'Woher ist die College-Jacke?',
    answer: 'Pull&Bear, vom letzten Jahr. Willst du sie?',
    offer: 'Dein Angebot: 32 €',
    fits: 'Passt dir',
    privacy: 'Du entscheidest, welche Teile jede Person sieht. Das Originalfoto wird gelöscht, sobald der Scan fertig ist.',
  },
  pricing: {
    title: 'Kostenlos starten',
    note: 'Preise inklusive MwSt. Jederzeit kündbar.',
    plans: [
      { name: 'Kostenlos', price: '0 €', period: '', features: ['Bis zu 150 Teile', '10 Scans im Monat', '3 KI-Looks am Tag', 'Wäsche, Planer und Freunde'] },
      { name: 'Pro', price: '4,99 €', period: 'im Monat oder 39,99 € im Jahr', features: ['Unbegrenzt Teile und Scans', 'Unbegrenzter KI-Stylist', 'Planer mit dem Wetter der ganzen Woche', 'Alle Statistiken und dein Jahresrückblick'], featured: true },
      { name: 'Pro+', price: '9,99 €', period: 'im Monat', features: ['Alles aus Pro', 'Weniger Gebühren beim Verkaufen', 'Die Schränke der Familie in einem Konto', 'Neues vor allen anderen'] },
    ],
  },
  closing: { title: 'Dein Schrank passt in die Hosentasche', body: 'Scanne das Etikett mit der Handykamera, um Closeteca zu laden.' },
  footer: { rights: 'Closeteca', privacy: 'Datenschutz', terms: 'Nutzungsbedingungen', deleteAccount: 'Konto löschen' },
  legal: {
    updated: (date: string) => `Zuletzt aktualisiert: ${date}`,
    draft: 'Entwurf, noch nicht juristisch geprüft. Die Angaben in eckigen Klammern werden vor dem Start ergänzt.',
    back: 'Zurück zu Closeteca',
    onlyIn: 'Dieses Dokument gibt es vorerst nur auf Englisch und Spanisch.',
  },
  profile: {
    metaTitle: (name: string, handle: string) => `${name} (@${handle}) auf Closeteca`,
    metaPublic: (name: string, count: number) =>
      count === 0 ? `${name} ist auf Closeteca.` : `Sieh dir ${count === 1 ? 'das Teil' : `die ${count} Teile`} an, ${count === 1 ? 'das' : 'die'} ${name} auf Closeteca zeigt, und woher ${count === 1 ? 'es ist' : 'sie sind'}.`,
    metaPrivate: (name: string) => `${name} hält den eigenen Schrank auf Closeteca privat.`,
    pieces: (count: number) => (count === 1 ? '1 Teil zu sehen' : `${count} Teile zu sehen`),
    buyAt: (store: string) => `Bei ${store} kaufen`,
    rail: 'Kleiderstange',
    privateTitle: 'Privater Schrank',
    privateBody: (name: string) => `${name} zeigt die eigene Kleidung nur Leuten, die folgen. Frag in der App, ob du folgen darfst.`,
    emptyTitle: 'Noch hängt nichts auf der Stange',
    emptyBody: (name: string) => `${name} hat noch kein Teil öffentlich gemacht.`,
    followTitle: (name: string) => `Folge ${name} auf Closeteca`,
    followBody: 'Sieh, was jeden Tag getragen wird, und frag, woher das Teil ist, das dir gefällt. Scanne das Etikett, um die App zu laden.',
    followMobile: 'Sieh, was jeden Tag getragen wird, und frag, woher das Teil ist, das dir gefällt.',
    imageAlt: (name: string) => `Teile aus dem Schrank von ${name} auf Closeteca`,
    missingTitle: 'Dieses Profil gibt es nicht',
    missingBody: 'Vielleicht wurde der Nutzername geändert, oder der Link ist falsch geschrieben.',
    home: 'Zu Closeteca',
  },
};
