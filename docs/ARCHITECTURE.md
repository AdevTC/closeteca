# Vaultrobe — Arquitectura

```
vaultrobe/
├─ apps/
│  ├─ mobile/        Expo SDK 58 · React Native 0.88 · Expo Router · React Compiler
│  └─ web/           Next.js 16 · landing de escritorio + QR + redirección a tiendas
├─ packages/
│  └─ core/          @vaultrobe/core — dominio puro en TypeScript, sin dependencias de UI
│                    (tipos, taxonomía, colada, outfits, tallas, estadísticas, i18n, tokens)
├─ supabase/
│  ├─ migrations/    Postgres + RLS (perfiles, prendas, usos, outfits, social, mercado)
│  └─ functions/     Edge Functions (Deno): scan-garments, suggest-outfits
└─ docs/
```

## Principios

1. **El dominio vive en `@vaultrobe/core`.** Las reglas (cuándo una prenda va al cesto, cómo se
   puntúa un outfit, cómo se convierten tallas) se escriben una vez y las usan la app, la web y
   las Edge Functions. Sin React, sin red, testeable.
2. **Local-first.** La app funciona sin red: el estado vive en el dispositivo (Zustand persistido)
   y se sincroniza con Supabase cuando hay conexión. El armario es tuyo, no del servidor.
3. **La IA siempre tiene plan B.** Si no hay claves o red, el escaneo usa el modo demo y los
   outfits se generan con el motor local. La IA mejora la experiencia; no la sostiene.
4. **Privado por defecto.** RLS en todas las tablas; la visibilidad social es opt-in por prenda.

## App móvil

| Pieza | Elección | Por qué |
|---|---|---|
| Navegación | Expo Router con `NativeTabs` | Barra de pestañas nativa real: Liquid Glass en iOS 26, Material 3 en Android |
| Estilos | `StyleSheet` + tokens de `@vaultrobe/core` + `useTheme()` | Cero dependencias frágiles, funciona en iOS/Android/web, tema conmutables en caliente |
| Animación | Reanimated 4 + `react-native-worklets` | Animaciones en el hilo de UI, transiciones de layout |
| Imágenes | `expo-image` | Caché en disco, transiciones, blurhash |
| Iconos | `expo-symbols` | SF Symbols en iOS, Material Symbols en Android y web |
| Estado | Zustand 5 + persistencia en AsyncStorage | Simple, rápido, persistente, funciona en web |
| i18n | i18next + `expo-localization` | ES/EN con detección del dispositivo y cambio en caliente |
| Cámara | `expo-camera` + `expo-image-picker` + `expo-image-manipulator` | Foto, galería, recortes |
| Tiempo | Open-Meteo (sin clave) + `expo-location` | Outfits según temperatura y lluvia |
| Backend | `@supabase/supabase-js` | Auth, Postgres, Storage, Realtime, Edge Functions |

## Pipeline de escaneo (Edge Function `scan-garments`)

```
foto (móvil, lado largo ≤ 2048 px) ──► Storage (bucket privado "scans", carpeta del usuario)
                    │
                    ▼
   0. Cuota: plan gratis = 10 escaneos/mes (tabla usage_events)
   1. Claude Opus 5.5 con visión + salida estructurada (Zod, betaZodOutputFormat)
      → por prenda: nombre en el idioma del usuario, categoría, colores hex, estampado,
        tejido, temporadas, formalidad, estilos, marca solo si se lee, y una caja en píxeles
      → fallbacks: "default" (beta server-side-fallback-2026-07-01) por si hay un rechazo
   2. SAM 3 en fal.ai (opcional, FAL_KEY) segmenta cada caja → máscara
   3. ImageScript recorta y aplica la máscara → PNG transparente (sin fal: recorte JPEG)
      → Storage (bucket privado "garments"), URL firmada
   4. La foto original se borra siempre (bloque finally) y se devuelven las prendas
```

El vocabulario que la IA puede usar vive en `supabase/functions/_shared/vocab.ts` (Deno no puede
importar `packages/core`); `packages/core/src/backend-parity.test.ts` falla si se desincroniza.

Límite conocido: el recorte se hace en la propia función. Con muchas prendas grandes puede
acercarse al límite de CPU de las Edge Functions; si pasa, mover el paso 3 a una cola.

## Estilista IA (Edge Function `suggest-outfits`)

Texto libre ("boda de día en el campo, 24 °C") → un look completo con la ropa del usuario y una
nota corta. Claude solo ve una descripción compacta de cada prenda (sin fotos, precios ni amigos).
La respuesta se valida: ids que existen, disponibles, una prenda por hueco, y look completo.
Si falla, la app usa el motor local. Plan gratis: 3 looks IA al día.

## Cuentas y sincronización

**Acceso.** Email con código de 6 cifras (sin contraseñas ni enlaces que abrir en otro dispositivo),
Apple nativo en iOS (`expo-apple-authentication` + `signInWithIdToken`) y Google (y Apple fuera de
iOS) por navegador con PKCE (`expo-web-browser`). Apple y Google se activan con
`EXPO_PUBLIC_AUTH_PROVIDERS=apple,google` cuando existan las credenciales. La primera vez se elige
nombre y @usuario (`handle_available` comprueba mientras escribes).

**Quién ve qué.** `_layout.tsx` usa `Stack.Protected`: sin backend, la app siempre (modo demo); sin
sesión, la bienvenida y el acceso, o la app con el armario de ejemplo como invitado; con sesión y sin
usuario elegido, la pantalla de usuario; con sesión, la app.

**Local-first.** El dispositivo manda en lo que ves; cada cambio entra en una cola (`outbox`) y se
sube cuando hay sesión y red (al cambiar algo, con 1,5 s de margen; al volver a primer plano; cada
3 min con la app abierta). Después se bajan las filas cambiadas desde el último cursor
(`updated_at`, puesto por el servidor, con 5 s de solape) y se fusionan: gana la última escritura,
salvo lo que sigue en tu cola, que gana a una copia más vieja del servidor. Los borrados son
lápidas (`deleted_at`) que solo ve su dueño. Las reglas puras están en `@vaultrobe/core/sync` con
tests; la parte de red en `apps/mobile/src/lib/sync.ts`.

- Al entrar desde la demo o como invitado, el armario de ejemplo se queda atrás (sus ids no son
  UUID) y lo que hayas creado tú se sube. Si entra otra persona en el mismo dispositivo, se empieza
  de cero.
- Al cerrar sesión se intenta subir lo pendiente y se borra el armario del dispositivo.
- Eliminar cuenta (`delete-account`) borra las fotos de los buckets y el usuario; todo lo demás cae
  en cascada. Lo exigen App Store y Google Play.
- Las fotos recortadas viven en el bucket privado `garments`; la app guarda su ruta y pide URLs
  firmadas de un año, que renueva un mes antes de caducar.
- Una fila que Postgres rechaza por sus datos se descarta de la cola (con aviso en consola) para
  que no bloquee el resto.

## Outfits

- **Motor local (`@vaultrobe/core/outfits`)**: genera candidatos (parte de arriba + abajo +
  calzado, o vestido + calzado, + capa si hace frío) solo con prendas disponibles y puntúa
  armonía de color, coherencia de formalidad, adecuación al tiempo, frescura (días desde el último
  uso) y afinidad con tu ADN de estilo. Determinista con semilla: "otra" da otro resultado.
- **Estilista IA (Edge Function `suggest-outfits`)**: recibe el inventario compacto, el tiempo, la
  ocasión y el historial; Claude elige entre las prendas reales (ids validados) y explica el porqué.

## Modelo de datos (resumen)

`profiles` · `size_passport` · `garments` · `wear_logs` · `outfits` · `planned_outfits` ·
`usage_events` · `follows` · `where_from_questions` · `listings` · `offers`

Pruebas de RLS y de sincronización en `supabase/tests/database` (`npx supabase test db`).

Ver `supabase/migrations/` para el esquema completo con políticas RLS.

## Variables de entorno

| Variable | Dónde | Para qué |
|---|---|---|
| `EXPO_PUBLIC_SUPABASE_URL` / `EXPO_PUBLIC_SUPABASE_ANON_KEY` | `apps/mobile/.env.local` | Conectar la app con Supabase. Sin ellas → modo demo. En local: `http://127.0.0.1:54321` y la clave publicable que imprime `npx supabase start` |
| `EXPO_PUBLIC_AUTH_PROVIDERS` | `apps/mobile/.env.local` | `apple,google` para mostrar esos botones (vacío: solo email) |
| `SUPABASE_AUTH_EXTERNAL_APPLE_SECRET`, `SUPABASE_AUTH_EXTERNAL_GOOGLE_CLIENT_ID` / `_SECRET` | entorno del CLI / panel de Supabase | Acceso con Apple y Google |
| `ANTHROPIC_API_KEY` | secretos de Supabase | Claude en las Edge Functions |
| `FAL_KEY` | secretos de Supabase | SAM 3 para separar prendas |
| `NEXT_PUBLIC_IOS_URL` / `NEXT_PUBLIC_ANDROID_URL` | `apps/web/.env` | Enlaces de las tiendas en la landing |
