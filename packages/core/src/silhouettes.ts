import type { CategoryId } from './types';

/**
 * Flat garment silhouettes on a 100×100 canvas, shared by the app (react-native-svg) and the
 * website (SVG). `body` is filled, `extra` is a second panel (collar, sole, hood), `details`
 * are stroked seams and `buttons` are small dots.
 */
export type SilhouetteKind = 'tee' | 'polo' | 'shirt' | 'sweater' | 'hoodie' | 'jacket' | 'coat' | 'pants' | 'shorts' | 'skirt' | 'dress' | 'sneaker' | 'boot' | 'loafer' | 'cap' | 'bag';

export const SILHOUETTE_OF: Record<CategoryId, SilhouetteKind> = {
  tshirt: 'tee',
  polo: 'polo',
  shirt: 'shirt',
  sweater: 'sweater',
  hoodie: 'hoodie',
  jacket: 'jacket',
  coat: 'coat',
  jeans: 'pants',
  trousers: 'pants',
  shorts: 'shorts',
  skirt: 'skirt',
  dress: 'dress',
  sneakers: 'sneaker',
  boots: 'boot',
  dress_shoes: 'loafer',
  sandals: 'loafer',
  cap: 'cap',
  bag: 'bag',
  accessory: 'bag',
};

export interface Silhouette { body: string; extra?: string; details: string[]; buttons?: Array<[number, number]> }

export const SILHOUETTES: Record<SilhouetteKind, Silhouette> = {
  tee: {
    body: 'M33 12 L41 9 Q50 17 59 9 L67 12 L88 25 L80 41 L71 36 L71 90 Q50 93 29 90 L29 36 L20 41 L12 25 Z',
    details: ['M41 9 Q50 17 59 9', 'M20 41 L29 36', 'M80 41 L71 36'],
  },
  polo: {
    body: 'M33 12 L41 9 L50 17 L59 9 L67 12 L88 25 L80 41 L71 36 L71 90 Q50 93 29 90 L29 36 L20 41 L12 25 Z',
    extra: 'M41 9 L50 18 L44 24 L37 12 Z M59 9 L50 18 L56 24 L63 12 Z',
    details: ['M50 18 L50 35', 'M20 41 L29 36', 'M80 41 L71 36'],
    buttons: [[50, 25], [50, 31]],
  },
  shirt: {
    body: 'M34 11 L42 8 L50 15 L58 8 L66 11 L84 22 L95 78 L85 82 L73 42 L73 92 Q50 95 27 92 L27 42 L15 82 L5 78 L16 22 Z',
    extra: 'M42 8 L50 17 L45 23 L37 11 Z M58 8 L50 17 L55 23 L63 11 Z',
    details: ['M50 17 L50 93', 'M7 72 L16 75', 'M93 72 L84 75', 'M27 42 L22 26', 'M73 42 L78 26'],
    buttons: [[50, 28], [50, 42], [50, 56], [50, 70], [50, 84]],
  },
  sweater: {
    body: 'M34 12 L42 9 Q50 16 58 9 L66 12 L84 23 L93 76 L83 80 L72 42 L72 88 L28 88 L28 42 L17 80 L7 76 L16 23 Z',
    details: ['M42 9 Q50 16 58 9', 'M28 83 L72 83', 'M8 71 L18 74', 'M92 71 L82 74', 'M40 10 Q50 20 60 10'],
  },
  hoodie: {
    body: 'M34 14 L42 12 Q50 18 58 12 L66 14 L84 25 L93 78 L83 82 L72 44 L72 90 L28 90 L28 44 L17 82 L7 78 L16 25 Z',
    extra: 'M38 15 Q37 2 50 3 Q63 2 62 15 Q57 21 50 21 Q43 21 38 15 Z',
    details: ['M36 62 L64 62 L67 78 L33 78 Z', 'M46 20 L45 34', 'M54 20 L55 34', 'M28 85 L72 85'],
  },
  jacket: {
    body: 'M34 11 L42 8 L50 14 L58 8 L66 11 L85 22 L95 80 L85 83 L74 42 L74 91 L26 91 L26 42 L15 83 L5 80 L15 22 Z',
    extra: 'M42 8 L50 30 L45 34 L35 13 Z M58 8 L50 30 L55 34 L65 13 Z',
    details: ['M50 30 L50 91', 'M31 60 L43 60', 'M57 60 L69 60', 'M26 86 L74 86'],
    buttons: [[53, 46], [53, 62], [53, 78]],
  },
  coat: {
    body: 'M35 8 L43 5 L50 11 L57 5 L65 8 L84 19 L94 84 L84 87 L74 40 L76 97 L24 97 L26 40 L16 87 L6 84 L16 19 Z',
    extra: 'M43 5 L50 30 L44 35 L34 10 Z M57 5 L50 30 L56 35 L66 10 Z',
    details: ['M50 30 L50 97', 'M30 66 L42 66', 'M58 66 L70 66'],
    buttons: [[44, 46], [56, 46], [44, 60], [56, 60]],
  },
  pants: {
    body: 'M30 8 L70 8 L74 94 L55 94 L50 36 L45 94 L26 94 Z',
    details: ['M30 15 L70 15', 'M50 15 L50 34', 'M33 15 Q39 21 37 27', 'M67 15 Q61 21 63 27'],
  },
  shorts: {
    body: 'M28 22 L72 22 L77 66 L54 68 L50 44 L46 68 L23 66 Z',
    details: ['M28 29 L72 29', 'M50 29 L50 42', 'M31 29 Q37 35 35 40', 'M69 29 Q63 35 65 40'],
  },
  skirt: {
    body: 'M33 20 L67 20 L80 82 Q50 88 20 82 Z',
    details: ['M33 27 L67 27', 'M43 27 L38 84', 'M57 27 L62 84'],
  },
  dress: {
    body: 'M38 8 L44 8 Q50 15 56 8 L62 8 L64 30 L60 40 L80 90 Q50 96 20 90 L40 40 L36 30 Z',
    details: ['M40 40 Q50 44 60 40', 'M44 8 Q50 15 56 8'],
  },
  sneaker: {
    body: 'M8 70 L10 56 Q12 46 24 46 L40 42 Q48 54 62 56 L82 60 Q93 62 94 72 L94 74 L8 74 Z',
    extra: 'M6 74 L95 74 Q96 82 88 82 L12 82 Q5 82 6 74 Z',
    details: ['M30 46 L36 54', 'M36 45 L42 53', 'M42 47 L48 55', 'M10 64 Q30 66 50 62'],
  },
  boot: {
    body: 'M30 10 L54 10 L56 58 Q76 60 88 68 Q92 72 90 78 L28 78 Z',
    extra: 'M26 78 L91 78 L91 86 L26 86 Z',
    details: ['M30 16 L54 16', 'M42 10 L42 4 L48 4 L48 10', 'M56 58 Q60 66 70 66'],
  },
  loafer: {
    body: 'M8 68 Q10 54 26 52 L60 54 Q82 56 92 66 L93 74 L8 74 Z',
    extra: 'M7 74 L94 74 L94 80 L7 80 Z',
    details: ['M34 56 Q46 63 60 56', 'M26 52 Q24 60 28 66'],
  },
  cap: {
    body: 'M18 62 Q20 28 52 26 Q80 28 82 60 Z',
    extra: 'M58 58 Q80 55 96 64 Q90 70 70 68 Z',
    details: ['M50 26 Q46 44 48 62', 'M34 32 Q30 46 32 61'],
    buttons: [[51, 27]],
  },
  bag: {
    body: 'M18 40 L82 40 L88 90 L12 90 Z',
    extra: 'M18 40 L82 40 L80 58 Q50 64 20 58 Z',
    details: ['M34 40 Q34 14 50 14 Q66 14 66 40'],
    buttons: [[50, 58]],
  },
};
