import type { Locale } from './types';

/**
 * The example closets are written in Spanish; these are their names and fabrics in the other
 * languages, so someone browsing in German sees "Weiße Sneaker", not "Zapatillas blancas".
 */
const DEMO_TEXT: Record<string, Record<Exclude<Locale, 'es'>, string>> = {
  // Alex (you)
  'Camiseta blanca básica': { en: 'Basic white T-shirt', fr: 'T-shirt blanc basique', it: 'T-shirt bianca basic', de: 'Weißes Basic-T-Shirt', pt: 'T-shirt branca básica' },
  'Camiseta negra pesada': { en: 'Heavyweight black T-shirt', fr: 'T-shirt noir épais', it: 'T-shirt nera pesante', de: 'Schweres schwarzes T-Shirt', pt: 'T-shirt preta grossa' },
  'Camiseta gris melange': { en: 'Grey marl T-shirt', fr: 'T-shirt gris chiné', it: 'T-shirt grigia mélange', de: 'Graumeliertes T-Shirt', pt: 'T-shirt cinzenta mesclada' },
  'Camiseta marino': { en: 'Navy T-shirt', fr: 'T-shirt marine', it: 'T-shirt blu navy', de: 'Marineblaues T-Shirt', pt: 'T-shirt azul-marinho' },
  'Camiseta rayas bretonas': { en: 'Breton stripe T-shirt', fr: 'Marinière', it: 'Maglia alla marinara', de: 'Bretonisches Ringelshirt', pt: 'T-shirt às riscas bretãs' },
  'Camiseta oliva': { en: 'Olive T-shirt', fr: 'T-shirt olive', it: 'T-shirt verde oliva', de: 'Olivgrünes T-Shirt', pt: 'T-shirt verde-azeitona' },
  'Camiseta oversize logo': { en: 'Oversized logo T-shirt', fr: 'T-shirt oversize à logo', it: 'T-shirt oversize con logo', de: 'Oversize-Shirt mit Logo', pt: 'T-shirt oversize com logótipo' },
  'Camiseta crudo': { en: 'Ecru T-shirt', fr: 'T-shirt écru', it: 'T-shirt écru', de: 'T-Shirt in Ecru', pt: 'T-shirt cru' },
  'Camiseta técnica running': { en: 'Running T-shirt', fr: 'T-shirt technique de running', it: 'T-shirt tecnica da running', de: 'Laufshirt', pt: 'T-shirt técnica de corrida' },
  'Camiseta granate': { en: 'Burgundy T-shirt', fr: 'T-shirt bordeaux', it: 'T-shirt bordeaux', de: 'Bordeauxrotes T-Shirt', pt: 'T-shirt grená' },
  'Camiseta verde botella': { en: 'Bottle green T-shirt', fr: 'T-shirt vert bouteille', it: 'T-shirt verde bottiglia', de: 'Flaschengrünes T-Shirt', pt: 'T-shirt verde-garrafa' },
  'Camiseta henley beis': { en: 'Beige henley', fr: 'Henley beige', it: 'Henley beige', de: 'Beiges Henley-Shirt', pt: 'Henley bege' },
  'Vaqueros rectos índigo': { en: 'Indigo straight jeans', fr: 'Jean droit indigo', it: 'Jeans dritti indaco', de: 'Gerade Jeans in Indigo', pt: 'Calças de ganga retas índigo' },
  'Vaqueros negros slim': { en: 'Black slim jeans', fr: 'Jean slim noir', it: 'Jeans slim neri', de: 'Schwarze Slim-Jeans', pt: 'Calças de ganga pretas slim' },
  'Vaqueros lavado claro': { en: 'Light-wash jeans', fr: 'Jean délavé clair', it: 'Jeans lavaggio chiaro', de: 'Helle Jeans', pt: 'Calças de ganga claras' },
  'Chinos beis': { en: 'Beige chinos', fr: 'Chino beige', it: 'Chino beige', de: 'Beige Chino', pt: 'Chinos bege' },
  'Chinos marino': { en: 'Navy chinos', fr: 'Chino marine', it: 'Chino blu navy', de: 'Marineblaue Chino', pt: 'Chinos azul-marinho' },
  'Pantalón de traje gris': { en: 'Grey suit trousers', fr: 'Pantalon de costume gris', it: 'Pantaloni da abito grigi', de: 'Graue Anzughose', pt: 'Calças de fato cinzentas' },
  'Pantalón corto chino': { en: 'Chino shorts', fr: 'Short chino', it: 'Bermuda chino', de: 'Chino-Shorts', pt: 'Calções chino' },
  'Polo piqué blanco': { en: 'White piqué polo', fr: 'Polo piqué blanc', it: 'Polo in piquet bianca', de: 'Weißes Piqué-Polo', pt: 'Polo de piqué branco' },
  'Polo piqué marino': { en: 'Navy piqué polo', fr: 'Polo piqué marine', it: 'Polo in piquet blu navy', de: 'Marineblaues Piqué-Polo', pt: 'Polo de piqué azul-marinho' },
  'Polo punto verde': { en: 'Green knit polo', fr: 'Polo en maille vert', it: 'Polo in maglia verde', de: 'Grünes Strickpolo', pt: 'Polo de malha verde' },
  'Polo granate': { en: 'Burgundy polo', fr: 'Polo bordeaux', it: 'Polo bordeaux', de: 'Bordeauxrotes Polo', pt: 'Polo grená' },
  'Camisa oxford azul': { en: 'Blue oxford shirt', fr: 'Chemise oxford bleue', it: 'Camicia oxford azzurra', de: 'Blaues Oxfordhemd', pt: 'Camisa oxford azul' },
  'Camisa de lino blanca': { en: 'White linen shirt', fr: 'Chemise en lin blanche', it: 'Camicia di lino bianca', de: 'Weißes Leinenhemd', pt: 'Camisa de linho branca' },
  'Jersey de punto crudo': { en: 'Ecru knit sweater', fr: 'Pull en maille écru', it: 'Maglione écru', de: 'Strickpullover in Ecru', pt: 'Camisola de malha cru' },
  'Sudadera gris': { en: 'Grey sweatshirt', fr: 'Sweat gris', it: 'Felpa grigia', de: 'Graues Sweatshirt', pt: 'Sweatshirt cinzenta' },
  'Cazadora vaquera': { en: 'Denim jacket', fr: 'Veste en jean', it: 'Giacca di jeans', de: 'Jeansjacke', pt: 'Casaco de ganga' },
  'Sobrecamisa marrón': { en: 'Brown overshirt', fr: 'Surchemise marron', it: 'Overshirt marrone', de: 'Braunes Overshirt', pt: 'Sobrecamisa castanha' },
  'Abrigo de lana camel': { en: 'Camel wool coat', fr: 'Manteau en laine camel', it: 'Cappotto di lana cammello', de: 'Kamelfarbener Wollmantel', pt: 'Sobretudo de lã camel' },
  'Zapatillas blancas': { en: 'White sneakers', fr: 'Baskets blanches', it: 'Sneakers bianche', de: 'Weiße Sneaker', pt: 'Sapatilhas brancas' },
  'New Balance grises': { en: 'Grey New Balance', fr: 'New Balance grises', it: 'New Balance grigie', de: 'Graue New Balance', pt: 'New Balance cinzentas' },
  'Botas chelsea marrones': { en: 'Brown chelsea boots', fr: 'Chelsea boots marron', it: 'Chelsea boots marroni', de: 'Braune Chelsea-Boots', pt: 'Botas chelsea castanhas' },
  'Mocasines negros': { en: 'Black loafers', fr: 'Mocassins noirs', it: 'Mocassini neri', de: 'Schwarze Loafer', pt: 'Mocassins pretos' },
  'Gorra negra': { en: 'Black cap', fr: 'Casquette noire', it: 'Cappellino nero', de: 'Schwarze Cap', pt: 'Boné preto' },
  // Friends
  'Blazer negra': { en: 'Black blazer', fr: 'Blazer noir', it: 'Blazer nero', de: 'Schwarzer Blazer', pt: 'Blazer preto' },
  'Vestido midi oliva': { en: 'Olive midi dress', fr: 'Robe midi olive', it: 'Vestito midi verde oliva', de: 'Olivgrünes Midikleid', pt: 'Vestido midi verde-azeitona' },
  'Vaqueros wide leg': { en: 'Wide-leg jeans', fr: 'Jean large', it: 'Jeans wide leg', de: 'Weite Jeans', pt: 'Calças de ganga largas' },
  'Camiseta blanca': { en: 'White T-shirt', fr: 'T-shirt blanc', it: 'T-shirt bianca', de: 'Weißes T-Shirt', pt: 'T-shirt branca' },
  'Mocasines burdeos': { en: 'Burgundy loafers', fr: 'Mocassins bordeaux', it: 'Mocassini bordeaux', de: 'Bordeauxrote Loafer', pt: 'Mocassins bordeaux' },
  'Bolso de piel crudo': { en: 'Ecru leather bag', fr: 'Sac en cuir écru', it: 'Borsa in pelle écru', de: 'Ledertasche in Ecru', pt: 'Mala de pele cru' },
  'Sudadera boxy arena': { en: 'Sand boxy sweatshirt', fr: 'Sweat boxy sable', it: 'Felpa boxy color sabbia', de: 'Sandfarbenes Boxy-Sweatshirt', pt: 'Sweatshirt boxy cor de areia' },
  'Cargo negro': { en: 'Black cargo trousers', fr: 'Pantalon cargo noir', it: 'Pantaloni cargo neri', de: 'Schwarze Cargohose', pt: 'Calças cargo pretas' },
  'Samba blancas': { en: 'White Sambas', fr: 'Samba blanches', it: 'Samba bianche', de: 'Weiße Samba', pt: 'Samba brancas' },
  'Chaqueta varsity': { en: 'Varsity jacket', fr: 'Teddy', it: 'Giacca varsity', de: 'College-Jacke', pt: 'Casaco college' },
  'Camiseta gráfica': { en: 'Graphic T-shirt', fr: 'T-shirt imprimé', it: 'T-shirt con stampa', de: 'Print-T-Shirt', pt: 'T-shirt estampada' },
  'Falda midi estampada': { en: 'Printed midi skirt', fr: 'Jupe midi imprimée', it: 'Gonna midi stampata', de: 'Gemusterter Midirock', pt: 'Saia midi estampada' },
  'Camisa de lino rosa': { en: 'Pink linen shirt', fr: 'Chemise en lin rose', it: 'Camicia di lino rosa', de: 'Rosa Leinenhemd', pt: 'Camisa de linho cor-de-rosa' },
  'Botas camperas': { en: 'Western boots', fr: 'Santiags', it: 'Stivali texani', de: 'Westernstiefel', pt: 'Botas à cowboy' },
  'Jersey morado': { en: 'Purple sweater', fr: 'Pull violet', it: 'Maglione viola', de: 'Lila Pullover', pt: 'Camisola roxa' },
  // What the demo scanner finds
  'Camiseta azul cielo': { en: 'Sky blue T-shirt', fr: 'T-shirt bleu ciel', it: 'T-shirt azzurra', de: 'Himmelblaues T-Shirt', pt: 'T-shirt azul-céu' },
  'Bermudas vaqueras': { en: 'Denim shorts', fr: 'Bermuda en jean', it: 'Bermuda di jeans', de: 'Jeans-Bermudas', pt: 'Bermudas de ganga' },
  'Camisa de cuadros': { en: 'Check shirt', fr: 'Chemise à carreaux', it: 'Camicia a quadri', de: 'Kariertes Hemd', pt: 'Camisa aos quadrados' },
  'Jersey marino': { en: 'Navy sweater', fr: 'Pull marine', it: 'Maglione blu navy', de: 'Marineblauer Pullover', pt: 'Camisola azul-marinho' },
  'Zapatillas de lona': { en: 'Canvas sneakers', fr: 'Baskets en toile', it: 'Sneakers di tela', de: 'Canvas-Sneaker', pt: 'Sapatilhas de lona' },
  'Polo amarillo': { en: 'Yellow polo', fr: 'Polo jaune', it: 'Polo gialla', de: 'Gelbes Polo', pt: 'Polo amarelo' },
  'Pantalón de lino': { en: 'Linen trousers', fr: 'Pantalon en lin', it: 'Pantaloni di lino', de: 'Leinenhose', pt: 'Calças de linho' },
  // Sizes
  Única: { en: 'One size', fr: 'Taille unique', it: 'Taglia unica', de: 'Einheitsgröße', pt: 'Tamanho único' },
  // Fabrics
  Algodón: { en: 'Cotton', fr: 'Coton', it: 'Cotone', de: 'Baumwolle', pt: 'Algodão' },
  'Algodón orgánico': { en: 'Organic cotton', fr: 'Coton bio', it: 'Cotone biologico', de: 'Bio-Baumwolle', pt: 'Algodão orgânico' },
  'Algodón pima': { en: 'Pima cotton', fr: 'Coton pima', it: 'Cotone pima', de: 'Pima-Baumwolle', pt: 'Algodão pima' },
  'Denim selvedge': { en: 'Selvedge denim', fr: 'Denim selvedge', it: 'Denim selvedge', de: 'Selvedge-Denim', pt: 'Denim selvedge' },
  'Lana merino': { en: 'Merino wool', fr: 'Laine mérinos', it: 'Lana merino', de: 'Merinowolle', pt: 'Lã merino' },
  Lana: { en: 'Wool', fr: 'Laine', it: 'Lana', de: 'Wolle', pt: 'Lã' },
  Lino: { en: 'Linen', fr: 'Lin', it: 'Lino', de: 'Leinen', pt: 'Linho' },
  'Oxford de algodón': { en: 'Cotton oxford', fr: 'Oxford en coton', it: 'Oxford di cotone', de: 'Baumwoll-Oxford', pt: 'Oxford de algodão' },
  'Piqué de algodón': { en: 'Cotton piqué', fr: 'Piqué de coton', it: 'Piquet di cotone', de: 'Baumwoll-Piqué', pt: 'Piqué de algodão' },
  'Poliéster reciclado': { en: 'Recycled polyester', fr: 'Polyester recyclé', it: 'Poliestere riciclato', de: 'Recyceltes Polyester', pt: 'Poliéster reciclado' },
  'Punto de algodón': { en: 'Cotton knit', fr: 'Maille de coton', it: 'Maglia di cotone', de: 'Baumwollstrick', pt: 'Malha de algodão' },
};

/** Every translation back to its Spanish original: to find a sample text in whatever language. */
const ORIGINALS = new Map<string, string>(Object.entries(DEMO_TEXT).flatMap(([es, other]) => [[es, es] as const, ...Object.values(other).map((t) => [t, es] as const)]));

/** A text of the example closets (a name, a fabric, "Única") in `locale`; any other text comes back as it is. */
export function demoText(text: string, locale: Locale): string {
  return locale === 'es' ? text : (DEMO_TEXT[text]?.[locale] ?? text);
}

/** The Spanish original of a sample text in any language, or undefined if it isn't one. */
export const demoOriginal = (text: string): string | undefined => ORIGINALS.get(text);

/** Every sample text, for the tests: Spanish originals and their translations. */
export const DEMO_TEXTS: Readonly<typeof DEMO_TEXT> = DEMO_TEXT;
