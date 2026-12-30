# Frigorífico La Trinidad — sitio web

Página del negocio: nombre, dirección, horarios y contacto por WhatsApp.
Está publicada en https://frigorifico-la-trinidad.web.app

## Cómo se trabaja

El sitio está hecho con Astro (el diseño que antes vivía en el repositorio `laTrinidad`).

```bash
npm install
npm run dev
```

## Clientes y equipo: una sola puerta

Todos entran por `/cuenta`. Los clientes se quedan ahí. Operarios, choferes y gerentes pasan a `/equipo`, que recién después de saber
quién es baja **solo la parte de esa persona**. La parte del equipo no la descarga un cliente, y los datos los cuidan las reglas de la
base y las funciones, que están en el repo Reparto.

- `src/scripts/cuenta/`: el ingreso y "Mi cuenta".
- `src/equipo/`: las pantallas del celular del equipo. `trabajos.js` dice qué parte le toca a cada permiso.

## Lo que se comparte con Mi Reparto

El asistente, su mapa de acciones y todo lo que guarda en la base se escriben **una sola vez, en Reparto**. Acá se instala como un
paquete (`mireparto-react`, fijado a un commit) y se importa solo desde `mireparto-react/src/compartido/`. No se copia nada a mano.

Cuando cambia algo compartido en la rama principal de Reparto:

```bash
npm run compartido
npm test && npm run build
```

`npm install` baja Reparto con git. Mientras Reparto sea público anda en cualquier compu. **Si es privado**, la compu tiene que haber
entrado a GitHub con una cuenta que lo vea: si ahí anda `git pull` en Reparto, alcanza. La primera instalación tarda alrededor de un minuto.

Para probar sin tocar la base real, ver `README-VERSION-DE-PRUEBA.md` en Reparto.

## Cómo se publica

Antes tienen que estar publicadas las funciones y las reglas de Reparto (ver `PUBLICAR-ACCESOS.md` ahí). Subir cambios a GitHub no publica.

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
