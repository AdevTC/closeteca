# Closeteca — Sistema de diseño "Selvedge"

La identidad sale del objeto más característico del mundo de la ropa: **el vaquero selvedge**.
Índigo profundo, el hilo rojo del orillo y el latón de los remaches. Nada de crema + terracota,
nada de negro + verde ácido: esto solo puede ser una app de ropa.

## Color

| Token | Oscuro (por defecto) | Claro | Uso |
|---|---|---|---|
| `bg` | `#0E1230` índigo noche | `#F1F2F8` tiza fría | Fondo |
| `surface` | `#171C41` | `#FFFFFF` | Hojas, paneles |
| `surfaceHigh` | `#222856` | `#E6E8F3` | Elementos elevados, campos |
| `text` | `#EEEAE2` algodón crudo | `#141938` tinta índigo | Texto principal |
| `textMuted` | `#9CA1C8` | `#5A6088` | Secundario |
| `accent` | `#E5484D` hilo selvedge | `#C8323C` | Acción principal, foco, la marca |
| `brass` | `#CDAA6B` | `#97763A` | Pro, valor, coste por uso |

Estados de prenda (siempre con icono + texto, nunca solo color): disponible `#5CC79B`,
puesta `#CDAA6B`, cesto `#EBA23A`, lavando `#5AA8EA`, planchar `#B98AF0`, prestada `#F07AA2`,
sastre `#8FA3B8`, guardada `#7D84B3`.

## Tipografía

- **Big Shoulders Display** (700/800): titulares y cifras grandes. Condensada, industrial, como la
  etiqueta tejida de una prenda. Siempre en minúsculas/frase, nunca todo en mayúsculas.
- **Instrument Sans** (400/500/600): todo lo demás. Clara a tamaño pequeño, con carácter.
- Escala: 12 · 14 · 16 · 20 · 28 · 40 · 56. Interlineado 1.45 en cuerpo, 1.0 en display.

## Forma

- Radio según jerarquía: hojas 28, mosaicos de prenda 20, campos 14, chips en píldora.
- Las prendas recortadas flotan sobre la superficie sin borde ni sombra gris: la prenda es la
  protagonista, no la tarjeta.
- **El elemento memorable: la etiqueta colgante (`HangTag`)**. La ficha de cada prenda se presenta
  como una etiqueta de cartón con su ojal y su cordón: marca, talla, precio, usos, coste por uso.
  Es lo único "decorado" de la app; todo lo demás es sobrio.

## Logo e icono

**La etiqueta colgante** de las fichas es también la marca. Es una etiqueta de cartón en algodón
crudo, un poco ladeada, con un ojal de latón y el cordón rojo del orillo, sobre índigo con un tejido
de sarga apenas visible. Lleva la «c» de la marca: la misma letra del logotipo, en Big Shoulders
ExtraBold. Cuenta el nombre: Closeteca es la biblioteca de tu armario, y la etiqueta es la ficha
con la que cada prenda entra en ella.

- **Logotipo:** el icono y "closeteca" en Big Shoulders Display 800, en minúsculas. Hay versión
  sobre índigo y sobre tiza en `docs/brand`, junto con el icono a 1024 px y en SVG. En la web es
  `Wordmark`.
- **Android:** la etiqueta cabe en la zona segura del icono adaptativo. La versión monocromo, para
  los iconos temáticos, recorta la «c» y el ojal.
- **iOS 26:** va como una capa de Icon Composer (`assets/expo.icon`). El sistema pone el cristal,
  el modo oscuro y el tintado.
- **Inicio y web:** la pantalla de inicio es la etiqueta sola sobre `#0E1230`. El favicon es el
  icono en pequeño.
- **De dónde sale:** todo lo genera `apps/mobile/scripts/make-icons.mjs`
  (`npm run icons -w @closeteca/mobile`). Cambia el dibujo allí, no en los PNG.

## Movimiento

Un único momento orquestado: al terminar un escaneo, cada prenda detectada "se levanta" de la foto
y se coloca en la lista de revisión. El resto del movimiento responde a acciones (pulsar, confirmar,
cambiar estado) con hápticos. Se respeta "reducir movimiento".

## Voz

Frases cortas, verbos claros, sin relleno. El botón dice exactamente lo que pasa: "Añadir 5
prendas", "Marcar como puesto", "Mover al cesto". Los vacíos invitan a actuar: "Tu cesto está
vacío. Todo limpio."
