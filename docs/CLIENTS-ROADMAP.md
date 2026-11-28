# Roadmap de implementación — Página de Clientes (`/clients`)

Plan de ejecución por pasadas, derivado de [CLIENTS.md](CLIENTS.md) (diseño, componentes y responsabilidades). Cada pase se puede implementar, verificar en el navegador y commitear por separado, y el sitio queda funcionando entre uno y otro.

## Punto de partida

- El botón "Ver más clientes" del home ya apunta a `/clients`, pero la página **no existe** (404).
- Existen y se reutilizan: `BaseLayout`, `Header`, `Footer`, `tokens.css`, `global.css`, el sistema de animaciones `reveal.ts` y los datos en `src/data/clients/` (4 clientes: 3 restaurantes, 1 carnicería).
- La tarjeta de cliente hoy vive dentro de [FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro).

## Reglas para todos los pases

- Un pase = un commit.
- Al cerrar cada pase: revisar en desktop y en mobile (375px), sin errores de consola y sin scroll horizontal.
- Cero valores sueltos de color, radio o sombra: todo sale de `tokens.css`.
- Respetar "reducir movimiento": nada se anima ni queda oculto si el usuario lo pide.
- Cada pase deja el home funcionando igual o mejor que antes.

---

## Pase 1 — Datos y utilidades

**Objetivo**: que los datos estén listos y centralizados antes de dibujar nada.

**Archivos**: nuevo `src/utils/clients.ts`, nuevo `src/utils/whatsapp.ts`, [site.json](../src/data/site.json)

- [ ] `clients.ts`: importa `restaurants.json` y `butchers.json` y exporta los grupos `{ id, title, clients }` (`restaurants` → "Restaurantes", `butchers` → "Carnicerías"). Sumar un rubro = JSON nuevo + una línea acá.
- [ ] El grupo se omite si no tiene clientes (los chips y las secciones solo muestran rubros con datos).
- [ ] `whatsapp.ts`: arma `https://wa.me/<número>?text=<mensaje>` desde `site.whatsapp` (solo dígitos, mensaje codificado). Devuelve cadena vacía si el número está vacío.
- [ ] Tipos mínimos del cliente (`name`, `category`, `neighborhood`, `image`, `description`) para que un campo mal escrito falle al compilar y no en producción.

**Listo cuando**: importar los grupos desde una página de prueba devuelve los 4 clientes bien agrupados, y `whatsapp.ts` devuelve vacío con el número actual (vacío).

---

## Pase 2 — Tarjeta compartida

**Objetivo**: una sola tarjeta de cliente para el home y para `/clients`.

**Archivos**: nuevo `src/components/ui/ClientCard.astro`, [FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro)

- [ ] Mover el markup y los estilos de la tarjeta a `ClientCard.astro` (prop `client`): imagen 1:1, nombre, `category · neighborhood`, descripción.
- [ ] Descripción cortada a 3 líneas con `line-clamp` (los textos de los JSON son párrafos largos).
- [ ] Hover: sube 4px y pasa de `--shadow-sm` a `--shadow-md`. Foco visible si la tarjeta es enlazable.
- [ ] No mostrar `sources` ni calificaciones.
- [ ] `FeaturedClients` pasa a renderizar `ClientCard` dentro del `Carousel`, sin markup propio.

**Listo cuando**: el carrusel del home se ve y se comporta igual que antes (o mejor, con la descripción visible y cortada), sin estilos duplicados.

---

## Pase 3 — Página y hero

**Objetivo**: que `/clients` exista, cargue y tenga el encabezado.

**Archivos**: nuevo `src/pages/clients.astro`, nuevo `src/components/sections/clients/ClientsHero.astro`

- [ ] `clients.astro`: `BaseLayout` con `title="Clientes · Frigorífico La Trinidad"` y el hero (el resto de las secciones se suman en los pases siguientes). La página solo arma, no tiene estilos de diseño.
- [ ] `ClientsHero`: etiqueta chica "Clientes", `h1` "Confían en nosotros" en Bebas Neue, bajada de 1–2 líneas y link "← Volver al inicio".
- [ ] `padding-top: calc(var(--header-h) + …)`: el header es transparente y se superpone, no debe tapar el título.
- [ ] Chips de rubros como anclas (`#restaurants`, `#butchers`), generados desde los grupos del Pase 1. Con `scroll-margin-top` para que el header no tape la sección al saltar.
- [ ] Entrada del título y los chips con `data-reveal`.

**Listo cuando**: tocar "Ver más clientes" en el home lleva a una página con header, hero y footer correctos, sin 404 ni errores de consola.

---

## Pase 4 — Listado por rubro

**Objetivo**: el contenido central de la página.

**Archivos**: nuevo `src/components/sections/clients/ClientsList.astro`, [clients.astro](../src/pages/clients.astro)

- [ ] `ClientsList` (props `id`, `title`, `clients`, `tone`): `section` con `id` para el ancla, `aria-labelledby`, `h2`, contador ("3 clientes") y grilla de `ClientCard`.
- [ ] Grilla `repeat(auto-fill, minmax(280px, 1fr))`: 1 columna en mobile, 2 en tablet, 3 en desktop. Un solo cliente no se estira a todo el ancho (máximo de ancho por tarjeta).
- [ ] Fondos alternados crema / `--color-surface` según `tone`, sin divisores.
- [ ] `clients.astro` recorre los grupos y renderiza una `ClientsList` por rubro.
- [ ] Tarjetas con `data-reveal-stagger`; el encabezado de cada sección con `data-reveal`.
- [ ] Espaciado entre secciones con `.section` (escala con el ancho).

**Listo cuando**: se ven los dos rubros con sus clientes, los chips del hero bajan a cada sección y agregar un cliente en un JSON lo hace aparecer sin tocar la página.

---

## Pase 5 — Cartel "Sumate a la familia"

**Objetivo**: convertir al visitante que no es cliente.

**Archivos**: nuevo `src/components/sections/clients/JoinBanner.astro`, [clients.astro](../src/pages/clients.astro)

- [ ] Fondo con el mismo degradé celeste del Hero del home. Es el único bloque celeste a pantalla completa y va justo antes del footer oscuro.
- [ ] Título "Sumate a la familia La Trinidad" y 2 líneas invitando a cotizar (supermercados, carnicerías, parrillas, restaurantes, geriátricos, salones de eventos, cocinas de catering).
- [ ] Botón principal **WhatsApp** (usa `whatsapp.ts` con mensaje predefinido) y secundario **Llamar** (`tel:` con `phoneLink`).
- [ ] Si no hay número de WhatsApp, el botón no se renderiza y queda solo "Llamar", sin hueco.
- [ ] Entrada con `data-reveal`; botones con estados `:hover` y `:focus-visible`.

**Listo cuando**: el cartel se ve bien con y sin WhatsApp cargado, y "Llamar" abre el marcador en el celular.

---

## Pase 6 — Contenido y pulido

**Objetivo**: cerrar lo que depende de datos reales y verificar todo.

**Archivos**: `src/data/clients/*.json`, `src/assets/clients/`, [site.json](../src/data/site.json), páginas y componentes del pase anterior

- [ ] **Reescribir las descripciones** de los clientes hacia la relación con el frigorífico (qué compran, desde cuándo), en vez de reseñas de terceros con calificaciones.
- [ ] **Cargar más clientes** y rubros nuevos (parrillas, geriátricos, salones, supermercados) con imagen y texto reales; cada rubro nuevo es un JSON + una línea en `clients.ts`.
- [ ] **Cargar el WhatsApp** en `site.json`.
- [ ] Decidir si el botón flotante `Fab.astro` se monta en todo el sitio o se elimina (hoy no se usa).
- [ ] Si la lista creció, evaluar un filtro por rubro en lugar de secciones.
- [ ] Auditoría: un solo `h1`, `alt` en todas las imágenes, foco visible, contraste AA, sin scroll horizontal a 375px, animaciones apagadas con "reducir movimiento", peso de las imágenes.
- [ ] Revisar la página con 1 cliente por rubro y con 10+, para ver que la grilla aguanta ambos extremos.

**Listo cuando**: la página funciona con datos reales, pasa la auditoría y no queda ningún pendiente de [CLIENTS.md](CLIENTS.md#6-decisiones-pendientes).

---

## Seguimiento

| Pase | Estado |
|---|---|
| 1. Datos y utilidades | hecho |
| 2. Tarjeta compartida | hecho |
| 3. Página y hero | hecho |
| 4. Listado por rubro | hecho |
| 5. Cartel "Sumate a la familia" | hecho (sin verificar en el navegador) |
| 6. Contenido y pulido | pendiente |

Los pases 1 a 5 se pueden hacer con los datos actuales; el 6 depende de información real del negocio.
