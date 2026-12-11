import type { Dictionary } from './es';

export const fr: Dictionary = {
  meta: {
    title: 'Closeteca : ton dressing dans ton téléphone',
    description: 'Une photo de tes vêtements et Closeteca les range tout seul. Des tenues selon la météo, la lessive à jour et tes amis à portée de main.',
  },
  nav: { features: 'Ce qu’elle fait', pricing: 'Tarifs', language: 'Langue', download: 'Télécharger' },
  hero: {
    title: ['Une photo.', 'Ton dressing', 'se range tout seul.'],
    body: 'Étale tes vêtements sur le lit et prends-les en photo. Closeteca sépare chaque pièce, enlève le fond et la classe avec sa couleur, sa taille et sa marque.',
    bedLabel: 'Des vêtements étalés sur un lit, déjà classés',
    items: [
      { name: 'Marinière', brand: 'Armor-Lux', size: 'M' },
      { name: 'Polo en maille vert', brand: 'Massimo Dutti', size: 'M' },
      { name: 'Jean délavé clair', brand: 'Levi’s', size: 'W32' },
      { name: 'Baskets blanches', brand: 'Veja', size: 'EU 43' },
    ],
  },
  tag: { scan: 'Scanne-moi', platforms: 'iPhone et Android', soon: 'Bientôt sur l’App Store et Google Play' },
  stores: { ios: 'Télécharger dans l’App Store', android: 'Disponible sur Google Play' },
  daily: {
    title: 'Ce qu’elle fait pour toi chaque jour',
    items: [
      { title: 'Quoi mettre aujourd’hui', body: 'Une tenue chaque matin avec ce qui est propre et la météo de ta ville. De la pluie en vue ? Pas de daim.' },
      { title: 'Ta semaine, planifiée', body: 'Sept looks du lundi au dimanche, sans remettre un t-shirt avant qu’il soit passé à la machine.' },
      { title: 'Cherche comme en boutique', body: 'Filtre par prix, ancienneté, taille, couleur, marque ou état. Cette chemise apparaît en deux secondes.' },
      { title: 'Ton style, en chiffres', body: 'Ton ADN de style, ce que tu portes le plus, ce que tu n’as pas touché depuis des mois et ce que te coûte vraiment chaque port.' },
    ],
  },
  laundry: {
    title: 'Chaque pièce sait où elle est',
    body: 'Note ce que tu portes et Closeteca tient le compte : chaque tissu a ses ports avant le panier, et les chemises t’attendent près de la planche à repasser. Le panier se répartit tout seul en machines (blancs, foncés, couleurs, à la main), chacune à sa température.',
    steps: ['Disponible', 'Porté', 'Au panier', 'En lavage', 'À repasser'],
    lineLabel: 'Cycle de la lessive',
  },
  social: {
    title: 'Tes amis aussi ont du goût',
    body: 'Suis tes amis et regarde ce qu’ils portent aujourd’hui. Leur veste te plaît ? Demande-leur d’où elle vient en un geste. Et bientôt, si quelqu’un la vend, tu pourras faire une offre en sachant d’abord si elle te va.',
    question: 'D’où vient le teddy ?',
    answer: 'Pull&Bear, l’an dernier. Je te le vends !',
    offer: 'Ton offre : 32 €',
    fits: 'Il te va',
    privacy: 'Tu choisis quelles pièces chaque personne peut voir. La photo d’origine est effacée dès la fin du scan.',
  },
  pricing: {
    title: 'Gratuit pour commencer',
    note: 'Prix TTC. Résiliable à tout moment.',
    plans: [
      { name: 'Gratuit', price: '0 €', period: '', features: ['Jusqu’à 150 pièces', '10 scans par mois', '3 looks IA par jour', 'Lessive, planning et amis'] },
      { name: 'Pro', price: '4,99 €', period: 'par mois ou 39,99 € par an', features: ['Pièces et scans illimités', 'Styliste IA illimité', 'Planning avec la météo de toute la semaine', 'Statistiques complètes et ton bilan de l’année'], featured: true },
      { name: 'Pro+', price: '9,99 €', period: 'par mois', features: ['Tout ce qu’il y a dans Pro', 'Moins de commission quand tu vends', 'Les dressings de la famille dans un seul compte', 'Les nouveautés avant tout le monde'] },
    ],
  },
  closing: { title: 'Ton dressing tient dans ta poche', body: 'Scanne l’étiquette avec l’appareil photo de ton téléphone pour télécharger Closeteca.' },
  footer: { rights: 'Closeteca', privacy: 'Confidentialité', terms: 'Conditions', deleteAccount: 'Supprimer ton compte' },
  legal: {
    updated: (date: string) => `Dernière mise à jour : ${date}`,
    draft: 'Brouillon en attente de relecture juridique. Les informations entre crochets seront complétées avant le lancement.',
    back: 'Retour à Closeteca',
    onlyIn: 'Ce document n’existe pour l’instant qu’en anglais et en espagnol.',
  },
  profile: {
    metaTitle: (name: string, handle: string) => `${name} (@${handle}) sur Closeteca`,
    metaPublic: (name: string, count: number) =>
      count === 0 ? `${name} est sur Closeteca.` : `Découvre ${count === 1 ? 'la pièce' : `les ${count} pièces`} que ${name} partage sur Closeteca, et d’où ${count === 1 ? 'elle vient' : 'elles viennent'}.`,
    metaPrivate: (name: string) => `${name} garde son dressing privé sur Closeteca.`,
    pieces: (count: number) => (count === 1 ? '1 pièce visible' : `${count} pièces visibles`),
    buyAt: (store: string) => `Acheter chez ${store}`,
    rail: 'Penderie',
    privateTitle: 'Dressing privé',
    privateBody: (name: string) => `${name} ne montre ses vêtements qu’aux personnes abonnées. Demande à t’abonner depuis l’app.`,
    emptyTitle: 'Rien sur la penderie pour l’instant',
    emptyBody: (name: string) => `${name} n’a encore rendu aucune pièce publique.`,
    followTitle: (name: string) => `Suis ${name} sur Closeteca`,
    followBody: 'Regarde ses tenues de chaque jour et demande d’où vient la pièce qui te plaît. Scanne l’étiquette pour télécharger l’app.',
    followMobile: 'Regarde ses tenues de chaque jour et demande d’où vient la pièce qui te plaît.',
    imageAlt: (name: string) => `Des pièces du dressing de ${name} sur Closeteca`,
    missingTitle: 'Ce profil n’existe pas',
    missingBody: 'Le nom d’utilisateur a peut-être changé, ou le lien est mal écrit.',
    home: 'Aller sur Closeteca',
  },
};
