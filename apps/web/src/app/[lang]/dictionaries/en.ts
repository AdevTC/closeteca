import type { Dictionary } from './es';

export const en: Dictionary = {
  meta: {
    title: 'Closeteca: your closet on your phone',
    description: 'Take one photo of your clothes and Closeteca catalogues them for you. Outfits for the weather, laundry on track and your friends one tap away.',
  },
  nav: { features: 'What it does', pricing: 'Pricing', language: 'Language', download: 'Download' },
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
    body: 'Log what you wear and Closeteca keeps count: each fabric gets its wears before the basket, and shirts wait for you by the ironing board. The basket sorts itself into loads (whites, darks, colours, hand wash), each at its own temperature.',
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
    onlyIn: 'For now, this document is only in English and Spanish.',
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
