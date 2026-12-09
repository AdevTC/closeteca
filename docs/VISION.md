# Closeteca — Visión de producto

> **Todo tu armario. Una foto.**
> *Your whole closet. One photo.*

## El nombre

**Closeteca** = *closet* (armario) + *-teca*, el sufijo de biblioteca, pinacoteca o discoteca: el
sitio donde se guarda y se ordena una colección. Es tu armario convertido en una colección
catalogada, cada prenda con su ficha, como los libros de una biblioteca. En español se entiende sin
explicarlo (y en italiano y portugués, que usan el mismo sufijo); en inglés, "closet" se entiende
solo. Se dice igual en los dos idiomas: "clo-se-TE-ca".

El logo es la etiqueta colgante de la app (`HangTag`, ver DESIGN.md): la etiqueta es la ficha con
la que cada prenda entra en la colección.

Antes se llamaba Vaultrobe. Lo cambiamos el 9 de diciembre de 2026 porque ya había otra app de
armario virtual con ese nombre y con el `.com`. Cómo se comprobó que Closeteca está libre:
LAUNCH.md, paso 0.

Pendiente por tu parte antes de lanzar: comprar `closeteca.com`, registrar la marca en la
EUIPO/OEPM y reservar el nombre en App Store Connect y Google Play Console.

## El problema

Tienes 12 camisetas, 7 pantalones, 4 polos, 2 camisas y unas zapatillas… y aun así "no tienes nada
que ponerte". No sabes qué está limpio, qué está en el cesto, qué llevas tres semanas sin tocar ni
cuánto te ha costado realmente cada prenda.

## Lo que ya existe (diciembre 2026)

| App | Qué hace bien | Dónde falla |
|---|---|---|
| **Whering** | Base de datos de armario, calendario, coste por uso, social (seguir amigos) | Poca IA real; los outfits se montan casi a mano |
| **Acloset** | La más "IA": autoetiquetado, outfits según el tiempo, compraventa básica | Plan gratis limitado a 100 prendas; la compraventa es solo un chat, pago y envío fuera de la app; desarrollo ralentizado |
| **Indyx** | Recorte de fondo excelente, catálogo limpio, estilistas humanos de pago | Configurarla cuesta mucho esfuerzo |
| **Alta** | Estilista IA + avatar con prueba virtual; 20 M$ de Serie A (oct. 2026) y giro a B2B | Enfocada a comprar más, no a gestionar lo que ya tienes |
| Decenas de clones (AI Closet, Snap Closet, Outfai, Pocket Wardrobe…) | Foto → etiquetas | **Una foto = una prenda**. Ninguna demuestra que separe varias prendas de una sola foto |

Conclusión: el mercado existe, paga y está validado. Pero **nadie ha resuelto bien la carga
inicial** (meter 30 prendas es un suplicio), **nadie gestiona la colada** y **nadie cierra el
círculo armario → reventa**.

## Lo que nos hace diferentes

1. **Escaneo por lotes.** Extiendes la ropa sobre la cama o sujetas una percha, haces UNA foto y
   Closeteca separa cada prenda, le quita el fondo y la cataloga (tipo, colores, tejido, temporada,
   formalidad, marca si se ve). Tú solo confirmas. Tecnología: SAM 3 (segmentación por concepto de
   Meta) + Claude con visión y salida estructurada.
2. **Estado vivo de cada prenda.** Disponible · Puesta · En el cesto · Lavando · Para planchar ·
   Prestada · En el sastre · Guardada de temporada. Cada categoría tiene sus "usos antes de lavar"
   (vaqueros 4, camisetas 1) y la prenda pasa sola al cesto.
3. **Outfits que tienen en cuenta la realidad.** El generador solo usa ropa limpia y disponible,
   mira el tiempo de hoy, evita repetir lo de ayer y respeta tu estilo. Planificador semanal que no
   te pone la misma camisa el lunes y el jueves si no da tiempo a lavarla.
4. **Pasaporte de tallas.** Guardas tu talla real por marca ("en Zara una M, en Uniqlo una L") y
   cómo te queda cada prenda. En la compraventa ves si una prenda te quedará bien antes de ofertar.
5. **Del armario a la reventa en un toque.** Las prendas que llevas 6 meses sin ponerte te sugieren
   "¿Lo vendes?". Las fotos, la talla y la descripción ya están hechas: publicar cuesta 5 segundos.
6. **Social con intención.** Sigues a tus amigos, ves su armario (lo que ellos decidan enseñar),
   preguntas "¿de dónde es esto?" y ellos responden con el enlace de compra. Puedes hacer una
   oferta por una prenda concreta.
7. **ADN de estilo.** La app deduce tu perfil (minimalista, streetwear, clásico, smart casual…), te
   lo explica y cada año te genera tu *Closet Wrapped* para compartir.

## Lagunas que he encontrado en la idea (y cómo las cerramos)

| Laguna | Riesgo | Solución |
|---|---|---|
| Privacidad: las fotos se hacen en tu dormitorio | Fotos con caras, documentos, ubicación | Se recorta solo la prenda; la foto original se borra tras procesarla; se eliminan metadatos EXIF y GPS |
| Visibilidad social | No todo el mundo quiere enseñar todo | Armario privado por defecto; visibilidad por prenda y por outfit (privado / amigos / público) |
| Tallas que no significan nada | Una M de una marca es una L de otra | Pasaporte de tallas por marca + sistema de tallas (EU/US/UK/IT/FR/letra/W-L/cm) + "me queda grande/justo/pequeño" |
| Compraventa | Pagos, estafas, envíos, disputas | Fase 1: ofertas + chat + estado "reservada". Fase 2: pago con Stripe Connect y fondos retenidos hasta la entrega |
| Obligaciones fiscales de la UE (DAC7) | Las plataformas deben informar de vendedores con ≥30 ventas o ≥2.000 € al año | Verificación de identidad (KYC de Stripe) para vendedores que superen el umbral |
| RGPD | Usuarios en España/UE | Exportar y borrar la cuenta desde la app, consentimiento explícito para el procesado con IA, edad mínima de 14 años |
| Prendas duplicadas | Escanear dos veces la misma camiseta | Detección por similitud de imagen (embeddings) al confirmar el escaneo |
| Arranque en frío | Una app vacía no engancha | Escaneo por lotes + importación desde un enlace de tienda + armario de demostración |
| Moderación | Selfies en el espejo en el feed público | Moderación automática de imágenes antes de publicar |
| Sin conexión | El armario se consulta en casa, a veces sin cobertura | La app funciona sin red y sincroniza después |

## Modelo de negocio

| Plan | Precio orientativo | Incluye |
|---|---|---|
| **Free** | 0 € | Hasta 150 prendas, 10 escaneos IA al mes, 3 outfits IA al día, colada, registro de uso, social, compraventa |
| **Pro** | 4,99 €/mes · 39,99 €/año | Prendas y escaneos ilimitados, planificador semanal con el tiempo, estadísticas avanzadas, maletas de viaje, Closet Wrapped completo, comisión reducida al vender |
| **Pro+** (más adelante) | 9,99 €/mes | Todo Pro + créditos de prueba virtual sobre tu foto |

Ingresos adicionales: comisión en la compraventa (5–8 %) y enlaces de afiliado en "¿de dónde es
esto?" (Awin, Skimlinks). Suscripciones gestionadas con RevenueCat.

## Plataformas

- **iOS y Android**: la app (Expo / React Native).
- **Escritorio**: una landing que explica el producto, con QR para descargarla. Si se abre desde el
  móvil, redirige a la tienda correspondiente. Más adelante también servirá los perfiles y
  anuncios públicos (`closeteca.com/u/adrian`) para compartir.
- **Idiomas**: español e inglés desde el día uno, preparada para añadir más.
- **Tema**: oscuro por defecto, claro opcional, y "según el sistema".
