# Frigorífico La Trinidad — sitio web

Página del negocio: nombre, dirección, horarios y contacto por WhatsApp.
Está publicada en https://frigorifico-la-trinidad.web.app

## Cómo se trabaja

El sitio está hecho con Astro (el diseño que antes vivía en el repositorio `laTrinidad`).

```bash
npm install
npm run dev
```

## Cómo se publica

El sitio vive en el mismo proyecto de Firebase que la app Mi Reparto (`mireparto-14d64`),
pero como un sitio de Hosting aparte (`frigorifico-la-trinidad`). Publicar acá no toca la app.
Antes de publicar, Firebase compila solo (`npm run build`) y sube la carpeta `dist/`.

```bash
npx firebase deploy --only hosting --project mireparto-14d64
```

## Contenido

- `src/pages/`: inicio, clientes (`/clients`), local (`/store`) y pedido (`/order`).
- `src/data/`: productos, clientes y datos de contacto.
- `src/assets/`: fotos y logos.
- `public/chat.js`: chat de prueba del asistente (solo con `?bot=1`).
- `docs/`: planificación de cada página.
