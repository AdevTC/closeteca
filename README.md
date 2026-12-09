# Closeteca

Tu armario en el móvil. Haz una foto a tu ropa extendida sobre la cama y Closeteca separa cada
prenda, le quita el fondo y la cataloga. Outfits según el tiempo, la colada al día, planificador
semanal, ADN de estilo, amigos y un mercado entre conocidos con tallas que encajan.

| Carpeta | Qué es |
|---|---|
| `apps/mobile` | App iOS y Android (Expo SDK 58, React Native 0.88, Expo Router) |
| `apps/web` | Landing de escritorio con QR de descarga (Next.js 16) |
| `packages/core` | Dominio compartido: tipos, colada, motor de outfits, tallas, estadísticas, i18n, diseño |
| `supabase` | Base de datos con RLS, Storage y Edge Functions de IA (Claude + SAM 3) |
| `docs` | Visión y competencia, hoja de ruta, arquitectura y sistema de diseño |

## Empezar

```bash
npm install
npm run mobile     # app (sin claves funciona en modo demo)
npm run web        # landing en http://localhost:3000
npm run typecheck && npm test
```

Para conectar el backend, copia `apps/mobile/.env.example`, `apps/web/.env.example` y
`supabase/functions/.env.example` y rellénalos. Detalles en `docs/ARCHITECTURE.md`.
