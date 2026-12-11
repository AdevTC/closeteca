import type { Dictionary } from './es';

export const pt: Dictionary = {
  meta: {
    title: 'Closeteca: o teu roupeiro no telemóvel',
    description: 'Tira uma foto à tua roupa e a Closeteca cataloga-a sozinha. Coordenados conforme o tempo, a roupa para lavar em dia e os teus amigos à distância de um toque.',
  },
  nav: { features: 'O que faz', pricing: 'Preços', language: 'Idioma', download: 'Descarregar' },
  hero: {
    title: ['Tira uma foto.', 'O teu roupeiro', 'arruma-se sozinho.'],
    body: 'Estende a roupa na cama e tira-lhe uma foto. A Closeteca separa cada peça, tira-lhe o fundo e guarda-a com a cor, o tamanho e a marca.',
    bedLabel: 'Roupa estendida numa cama, já catalogada',
    items: [
      { name: 'T-shirt às riscas', brand: 'Armor-Lux', size: 'M' },
      { name: 'Polo de malha verde', brand: 'Massimo Dutti', size: 'M' },
      { name: 'Calças de ganga claras', brand: 'Levi’s', size: 'W32' },
      { name: 'Sapatilhas brancas', brand: 'Veja', size: 'EU 43' },
    ],
  },
  tag: { scan: 'Lê-me', platforms: 'iPhone e Android', soon: 'Em breve na App Store e no Google Play' },
  stores: { ios: 'Descarregar na App Store', android: 'Disponível no Google Play' },
  daily: {
    title: 'O que faz por ti todos os dias',
    items: [
      { title: 'O que vestir hoje', body: 'Um coordenado todas as manhãs com o que tens lavado e o tempo da tua cidade. Vem aí chuva? Nada de camurça.' },
      { title: 'A tua semana, planeada', body: 'Sete looks de segunda a domingo, sem repetir uma t-shirt antes de passar pela máquina.' },
      { title: 'Procura como numa loja', body: 'Filtra por preço, antiguidade, tamanho, cor, marca ou estado. Aquela camisa aparece em dois segundos.' },
      { title: 'O teu estilo, em números', body: 'O teu ADN de estilo, o que mais vestes, o que não tocas há meses e quanto te custa de verdade cada vez que vestes uma peça.' },
    ],
  },
  laundry: {
    title: 'Cada peça sabe onde está',
    body: 'Marca o que vestes e a Closeteca faz as contas: cada tecido tem as suas utilizações antes do cesto, e as camisas esperam por ti junto à tábua de engomar. O cesto divide-se sozinho em lavagens (brancos, escuros, cores, à mão), cada uma à sua temperatura.',
    steps: ['Disponível', 'Usado', 'No cesto', 'A lavar', 'Para engomar'],
    lineLabel: 'Ciclo da roupa',
  },
  social: {
    title: 'Os teus amigos também têm bom gosto',
    body: 'Segue os teus amigos e vê o que vestem hoje. Gostas do casaco de alguém? Pergunta de onde é com um toque. E em breve, se alguém o vender, vais poder fazer uma oferta sabendo antes se te serve.',
    question: 'De onde é o casaco college?',
    answer: 'Pull&Bear, do ano passado. Vendo-to!',
    offer: 'A tua oferta: 32 €',
    fits: 'Serve-te',
    privacy: 'Tu decides que peças cada pessoa vê. A foto original é apagada mal o scan termina.',
  },
  pricing: {
    title: 'Grátis para começar',
    note: 'Preços com IVA incluído. Cancela quando quiseres.',
    plans: [
      { name: 'Grátis', price: '0 €', period: '', features: ['Até 150 peças', '10 scans por mês', '3 looks com IA por dia', 'Roupa para lavar, planeador e amigos'] },
      { name: 'Pro', price: '4,99 €', period: 'por mês ou 39,99 € por ano', features: ['Peças e scans sem limite', 'Stylist com IA sem limite', 'Planeador com o tempo da semana inteira', 'Estatísticas completas e o resumo do teu ano'], featured: true },
      { name: 'Pro+', price: '9,99 €', period: 'por mês', features: ['Tudo o que tem o Pro', 'Menos comissão quando vendes', 'Os roupeiros da família numa só conta', 'As novidades antes de toda a gente'] },
    ],
  },
  closing: { title: 'O teu roupeiro cabe no bolso', body: 'Aponta a câmara do telemóvel à etiqueta para descarregar a Closeteca.' },
  footer: { rights: 'Closeteca', privacy: 'Privacidade', terms: 'Condições', deleteAccount: 'Eliminar a tua conta' },
  legal: {
    updated: (date: string) => `Última atualização: ${date}`,
    draft: 'Rascunho por rever por um advogado. Os dados entre parênteses retos serão preenchidos antes do lançamento.',
    back: 'Voltar à Closeteca',
    onlyIn: 'Por agora, este documento só existe em inglês e em espanhol.',
  },
  profile: {
    metaTitle: (name: string, handle: string) => `${name} (@${handle}) na Closeteca`,
    metaPublic: (name: string, count: number) =>
      count === 0 ? `${name} está na Closeteca.` : `Vê ${count === 1 ? 'a peça' : `as ${count} peças`} que ${name} partilha na Closeteca e de onde ${count === 1 ? 'é' : 'são'}.`,
    metaPrivate: (name: string) => `${name} tem o roupeiro privado na Closeteca.`,
    pieces: (count: number) => (count === 1 ? '1 peça à vista' : `${count} peças à vista`),
    buyAt: (store: string) => `Comprar em ${store}`,
    rail: 'Varão do roupeiro',
    privateTitle: 'Roupeiro privado',
    privateBody: (name: string) => `${name} só mostra a roupa a quem segue o perfil. Pede para seguir na app.`,
    emptyTitle: 'Ainda não há nada pendurado',
    emptyBody: (name: string) => `${name} ainda não tornou nenhuma peça pública.`,
    followTitle: (name: string) => `Segue ${name} na Closeteca`,
    followBody: 'Vê o que veste todos os dias e pergunta de onde é aquela peça de que gostas. Aponta a câmara à etiqueta para descarregar a app.',
    followMobile: 'Vê o que veste todos os dias e pergunta de onde é aquela peça de que gostas.',
    imageAlt: (name: string) => `Peças do roupeiro de ${name} na Closeteca`,
    missingTitle: 'Este perfil não existe',
    missingBody: 'Pode ter mudado de nome de utilizador, ou o link está mal escrito.',
    home: 'Ir para a Closeteca',
  },
};
