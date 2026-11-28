# Página de Clientes — `/clients`

Página interna a la que se llega tocando **"Ver más clientes"** en la sección "Confían en nosotros" del home (el botón ya apunta a `/clients`, ver [FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro)). El home muestra los clientes en un carrusel; acá se ve el **listado completo**, ordenado por rubro.

**Para qué sirve**: prueba social B2B. Que un carnicero, un dueño de parrilla o de un restaurante vea que otros negocios como el suyo ya trabajan con el frigorífico, y que se anime a sumarse.

> Estado: la página **todavía no existe** (el link del home hoy da 404). Este documento define cómo debe ser antes de construirla.

---

## 1. Concepto visual

Es el mismo sistema del home ([REDESIGN.md](REDESIGN.md)). No se inventa nada nuevo: se reutiliza.

| Aspecto | Regla |
|---|---|
| **Paleta** | Base crema `--color-bg`, tinta `--color-ink` para texto y secciones oscuras, celeste `--color-sky` **solo como acento** (botones, bordes, detalles). Nada de secciones a pantalla completa en celeste saturado, salvo el cartel final (ver 3.5). |
| **Tipografía** | Títulos en Bebas Neue (`--font-display`), cuerpo en Work Sans (`--font-body`). Un solo `h1` por página. Subtítulos de grupo como etiqueta chica en mayúsculas con letter-spacing, igual que en el footer. |
| **Formas** | Esquinas poco redondeadas: `--radius-md` en tarjetas, `--radius-sm` en botones y chips. Sin píldoras. |
| **Profundidad** | Sombras suaves (`--shadow-sm` en reposo, `--shadow-md` en hover). Bordes finos con `--color-line`. |
| **Aire** | Mucho espacio vertical entre secciones (`.section`, que escala con el ancho). Minimalismo: pocas cosas por pantalla, bien respiradas. |
| **Movimiento** | Entradas con el sistema `data-reveal` / `data-reveal-stagger` (GSAP, una sola curva). Las tarjetas entran en cascada. Hover: la tarjeta sube 4px. Con "reducir movimiento" todo aparece sin animar. |
| **Header** | Es transparente y **se superpone** al contenido (queda fuera del flujo). La primera sección tiene que dejar espacio: `padding-top: calc(var(--header-h) + …)`. |

Tono de los textos: directo y de oficio. Se le habla a gente del rubro (carniceros, parrilleros, gastronómicos), no a consumidores finales.

---

## 2. Estructura de la página (de arriba hacia abajo)

```
┌──────────────────────────────────────────┐
│ Header (global, transparente → blur)     │
├──────────────────────────────────────────┤
│ 1. ClientsHero        fondo crema        │  título + bajada + chips de rubros
├──────────────────────────────────────────┤
│ 2. ClientsList        fondo crema        │  rubro 1 → grilla de tarjetas
│    ClientsList        fondo surface      │  rubro 2 → grilla de tarjetas
│    ClientsList        fondo crema        │  rubro N …  (alterna)
├──────────────────────────────────────────┤
│ 3. JoinBanner         degradé celeste    │  "Sumate a la familia La Trinidad"
├──────────────────────────────────────────┤
│ Footer (global, tinta)                   │
└──────────────────────────────────────────┘
```

### 2.1 Hero (título e intro)
- Etiqueta chica "Clientes", `h1` grande: **"Confían en nosotros"**.
- Bajada de 1–2 líneas: trabajamos con carnicerías, parrillas, restaurantes y más.
- Chips con los rubros que **tienen clientes cargados**; cada chip es un ancla (`#restaurants`, `#butchers`) que baja a esa sección.
- Link discreto "← Volver al inicio".
- Sin imagen de fondo ni bloque celeste: solo tipografía sobre crema.

### 2.2 Listado por rubro
- **Una sección por rubro**, no por el campo `category` de cada cliente (ese campo es texto libre, ej. "Parrilla coreana (Korean BBQ)", y daría una sección por cliente).
- Cada sección: título del rubro (`h2`) + contador chico ("3 clientes") + grilla de tarjetas.
- Grilla: 1 columna en mobile, 2 en tablet, 3 en desktop (`repeat(auto-fill, minmax(280px, 1fr))`). Con un solo cliente (hoy hay 1 carnicería) la tarjeta **no se estira** a todo el ancho.
- Los fondos alternan crema / `--color-surface` para separar rubros sin usar divisores.

### 2.3 Tarjeta de cliente
Mismo diseño que la del carrusel del home (se comparte, ver 3).
- Imagen o logo, proporción 1:1 (los logos de los clientes son cuadrados y no deben recortarse), `object-fit: cover`.
- Nombre (`h3`), y debajo `category · neighborhood`.
- Descripción cortada a **3 líneas** (`line-clamp`), porque en los JSON son párrafos largos.
- Sin links externos ni calificaciones: el campo `sources` **no se muestra**, es solo respaldo interno.

### 2.4 Cartel "Sumate a la familia"
Para quien todavía no es cliente.
- Es el **único bloque celeste a pantalla completa** de la página (degradé como el del Hero del home). Va justo antes del footer, que es oscuro, para que no se junten dos bloques oscuros.
- Título "Sumate a la familia La Trinidad" y 2 líneas invitando a cotizar: supermercados, carnicerías, parrillas, restaurantes, geriátricos, salones de eventos, cocinas de catering.
- Dos botones: **WhatsApp** (principal) y **Llamar** (secundario).
- Si `site.whatsapp` está vacío, el botón de WhatsApp no se renderiza y queda solo "Llamar".

---

## 3. Componentes y responsabilidades

Regla de [ARCHITECTURE.md](ARCHITECTURE.md): **la página solo arma; las secciones tienen el diseño; los datos viven en JSON.**

| Archivo | Responsabilidad | Recibe |
|---|---|---|
| `src/pages/clients.astro` | Arma la página: `BaseLayout` + Hero + una `ClientsList` por rubro + `JoinBanner`. **No tiene estilos ni textos del diseño.** Define el `title` del documento ("Clientes · Frigorífico La Trinidad"). | — |
| `src/components/sections/clients/ClientsHero.astro` | Título, bajada, link de volver y chips-ancla de los rubros. Deja el espacio superior para el header. | `groups` (para armar los chips) |
| `src/components/sections/clients/ClientsList.astro` | Una sección de un rubro: encabezado, contador y grilla. Recibe el fondo (crema o surface) para alternar. Anima las tarjetas con `data-reveal-stagger`. | `id`, `title`, `clients`, `tone` |
| `src/components/ui/ClientCard.astro` | La tarjeta (imagen, nombre, categoría · barrio, descripción cortada). **Se extrae de [FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro)** para que home y `/clients` usen exactamente la misma. Incluye el hover. | `client` |
| `src/components/sections/clients/JoinBanner.astro` | El cartel final con los botones de contacto. | — (lee `site.json`) |
| `src/components/sections/home/FeaturedClients.astro` | **Cambia**: deja de tener su propio markup de tarjeta y usa `ClientCard` dentro del `Carousel`. | — |
| `src/utils/clients.ts` | Junta los JSON en grupos `{ id, title, clients }` en un único lugar. Sumar un rubro = crear el JSON y agregar **una línea** acá. | — |
| `src/utils/whatsapp.ts` | Arma el link de WhatsApp con mensaje predefinido a partir de `site.whatsapp`. Devuelve vacío si no hay número. Lo reutiliza la página de pedido. | `message` |

Ya existen y no se tocan: `BaseLayout`, `Header`, `Footer`, `tokens.css`, `global.css`, `reveal.ts` y `Carousel.astro` (este último se usa en el home, no en esta página).

### Datos que consume cada pieza

De cada cliente en `src/data/clients/*.json`:

| Campo | Se usa en |
|---|---|
| `name` | Título y `alt` de la imagen |
| `category` + `neighborhood` | Línea de meta de la tarjeta |
| `image` | Imagen de la tarjeta (`resolveImage`) |
| `description` | Texto de la tarjeta (cortado a 3 líneas) |
| `address`, `locations`, `sources` | No se muestran por ahora |

Del negocio, en `site.json`: `whatsapp` y `phone` / `phoneLink` (cartel final).

---

## 4. Cómo se agrega algo

| Quiero… | Qué toco |
|---|---|
| Sumar un cliente a un rubro existente | Una entrada en `src/data/clients/<rubro>.json` + su imagen en `src/assets/clients/<rubro>/` |
| Sumar un rubro nuevo (geriátricos, supermercados…) | Un JSON nuevo en `src/data/clients/` + una línea en `src/utils/clients.ts` |
| Cambiar el texto del cartel final | `JoinBanner.astro` |
| Cambiar el número de WhatsApp | `src/data/site.json` |

Sin tocar código de la página: aparece solo.

---

## 5. Criterios de "listo"

- El botón "Ver más clientes" del home lleva a `/clients` y la página carga sin errores.
- Se ve igual de cuidada en mobile (375px) y desktop: sin scroll horizontal, tarjetas legibles, chips-ancla funcionando.
- Los fondos, tipografías y radios salen todos de `tokens.css` (cero valores sueltos).
- Las tarjetas entran con animación y respetan "reducir movimiento".
- El header transparente no tapa el título.
- Un solo `h1`, imágenes con `alt`, foco visible en links y botones.
- Agregar un cliente nuevo en un JSON lo hace aparecer sin tocar la página.

---

## 6. Decisiones pendientes

- [ ] **Tono de las descripciones.** Hoy están escritas como reseñas de terceros (calificaciones de TripAdvisor / Restaurant Guru, "muy buena valoración del público"). Para una página B2B conviene reescribirlas hacia la relación con el frigorífico ("trabaja con nosotros desde…", qué cortes compra). Mientras tanto se cortan a 3 líneas.
- [ ] **Datos de los clientes.** Hay solo 4 cargados (3 restaurantes, 1 carnicería). La página se ve mejor con más; los rubros nuevos (parrillas, geriátricos, salones) necesitan imagen y texto reales.
- [ ] **Número de WhatsApp.** `site.json` lo tiene vacío: hasta que se cargue, el cartel muestra solo "Llamar".
- [ ] **Filtro.** Con pocos clientes alcanzan los chips-ancla. Si la lista crece, evaluar un filtro por rubro en vez de secciones.
- [ ] **Botón flotante "Hacer pedido".** El componente `Fab.astro` existe pero no está montado en ninguna página. Decidir si se usa en todo el sitio o se descarta (el header ya tiene "Hacer pedido").
