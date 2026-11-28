# Roadmap de implementación — Rediseño moderno/minimalista

Plan de ejecución por pasadas, derivado de [REDESIGN.md](REDESIGN.md) (diagnóstico y propuesta). Cada pase se puede implementar, verificar en el navegador y commitear por separado, sin dejar el sitio roto entre uno y otro.

## Supuestos (cambiar acá si se decide otra cosa)

Las decisiones pendientes de REDESIGN.md quedan asumidas con la recomendación del análisis. Si cambian, solo se toca el Pase 1.

- **Tipografía**: Bebas Neue (títulos) + Work Sans (cuerpo).
- **Paleta**: base crema `#F7F4EF`, tinta `#211512`, celeste `#4BB3EA` solo como acento, línea `#E4DDD2`.
- **Hero con balanza**: se mantiene tal cual (el usuario lo aprobó); solo se adapta a los nuevos tokens.
- **Orden**: tokens → header/footer → carruseles → animaciones → detalle fino.

## Reglas para todos los pases

- Un pase = un commit (o PR) revisable por separado.
- Al cerrar cada pase: revisar en desktop y mobile (375px), sin errores de consola, y respetar `prefers-reduced-motion`.
- No introducir valores hardcodeados de color, radio o sombra: todo sale de `tokens.css`.

---

## Pase 1 — Fundaciones (tokens y tipografía)

**Objetivo**: cambiar la base visual sin tocar la estructura de ningún componente.

**Archivos**: [tokens.css](../src/styles/tokens.css), [global.css](../src/styles/global.css), [BaseLayout.astro](../src/layouts/BaseLayout.astro)

- [ ] Cargar Bebas Neue y Work Sans desde Google Fonts en `BaseLayout.astro` (`preconnect` + `display=swap`).
- [ ] Nueva paleta en `tokens.css`: `--color-bg`, `--color-ink`, `--color-sky` (`#4BB3EA`), `--color-line`. Mantener aliases temporales (`--color-brown`, `--color-white`, `--color-sky-dark`) apuntando a los nuevos valores para no romper componentes.
- [ ] Tokens de radio (`--radius-sm/md/full`) y sombra (`--shadow-sm/md`).
- [ ] Escala tipográfica con `clamp()`: `--text-display`, `--text-h2`, `--text-h3`, `--text-body`.
- [ ] `global.css`: `body` con la nueva fuente y fondo `--color-bg`; reglas base de `h1–h3` (Bebas Neue, letter-spacing, line-height ajustado).
- [ ] Botones (`.btn`, `.btn--sky`): menos redondez, nuevo peso tipográfico, estado `:hover` y `:focus-visible`.

**Listo cuando**: todo el home se ve con la nueva fuente y fondo crema, sin romper ninguna sección, y no queda ningún `#hex` suelto nuevo en componentes.

---

## Pase 2 — Header y footer

**Objetivo**: los dos elementos presentes en todas las páginas dejan de verse genéricos.

**Archivos**: [Header.astro](../src/components/layout/Header.astro), [Footer.astro](../src/components/layout/Footer.astro), [site.json](../src/data/site.json), [Fab.astro](../src/components/ui/Fab.astro)

**Header**
- [ ] Transparente sobre el Hero; al pasar ~40px de scroll cambia a fondo con `backdrop-filter: blur()` y borde inferior `--color-line` (listener de scroll con `requestAnimationFrame`, sin librerías).
- [ ] Logo más chico; link "Hacer pedido" como CTA sobrio (borde o relleno `--color-ink`), en mayúsculas con letter-spacing.
- [ ] Verificar que el sticky no tape contenido y que el contraste del logo sea correcto sobre el fondo transparente.

**Footer**
- [ ] Layout en columnas (marca / contacto / horarios / redes) que colapsa a una columna en mobile.
- [ ] Fondo `--color-ink`, isologo como marca de agua sutil, divisores finos.
- [ ] Íconos SVG inline (teléfono, ubicación, Instagram) en vez de solo texto.
- [ ] Leer todo desde `site.json`; si falta un campo (ej. WhatsApp), no renderizar el bloque en vez de dejar un hueco.
- [ ] Revisar que el FAB no choque con el footer.

**Listo cuando**: header y footer se ven consistentes en todas las páginas existentes (`/`, y las internas que ya estén construidas).

---

## Pase 3 — Carruseles de clientes y fotos del local

**Objetivo**: reemplazar las dos grillas estáticas por carruseles con Embla (ya instalado).

**Archivos**: [FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro), [StorePreview.astro](../src/components/sections/home/StorePreview.astro), nuevo `src/scripts/` o componente `ui/Carousel.astro`

- [ ] Evaluar extraer un componente `ui/Carousel.astro` reutilizable (viewport + track + slides por `slot`, flechas, dots, autoplay opcional). Hacerlo solo si hay 2+ usos concretos, que es el caso acá.
- [ ] **Clientes**: carrusel con drag/swipe, 1 slide en mobile / 3 en desktop, cards con `--radius-md` y `--shadow-sm`, autoplay lento que se detiene al hover/touch.
- [ ] **Fotos del local**: carrusel con fotos más grandes (ratio 4:3), dots de navegación, `loading="lazy"` en las que no son visibles al inicio.
- [ ] Teclado y accesibilidad: flechas con `aria-label`, foco visible, `aria-roledescription="carousel"`.
- [ ] `prefers-reduced-motion`: sin autoplay.
- [ ] Mantener los botones "Ver más" hacia `/clients` y `/store`.

**Listo cuando**: ambos carruseles funcionan por swipe, flechas y dots en desktop y mobile, sin scrollbars visibles ni desbordes laterales.

---

## Pase 4 — Animaciones de entrada

**Objetivo**: movimiento coherente y con más carácter que el fade de AOS.

**Archivos**: nuevo `src/scripts/reveal.ts` (o similar), [BaseLayout.astro](../src/layouts/BaseLayout.astro), secciones del home

- [ ] Instalar/registrar `ScrollTrigger` (viene con `gsap`, no requiere dependencia nueva).
- [ ] Definir una sola curva y duración base (ej. `power3.out`, 0.8s) y reutilizarla en todo el sitio.
- [ ] Utilidad de reveal por atributo (`data-reveal`, `data-reveal-stagger`) que reemplaza los `data-aos` actuales.
- [ ] Aplicar: títulos de sección (entrada con `y` + `opacity`), cards de clientes y fotos (stagger), bloque "Quiénes somos" (texto y logo desde lados opuestos), chips de rubros (stagger rápido).
- [ ] Hover en cards: `translateY(-4px)` + `--shadow-md`.
- [ ] Retirar AOS (`aos` del `package.json`, import y `AOS.init` de `BaseLayout.astro`) una vez que no quede ningún `data-aos`.
- [ ] `prefers-reduced-motion`: elementos visibles directamente, sin animar.

**Listo cuando**: no queda ninguna referencia a AOS, todas las secciones entran con la misma curva, y con "reducir movimiento" activado el contenido aparece sin animación.

---

## Pase 5 — Detalle fino y pulido

**Objetivo**: unificar lo que quedó de los pases anteriores y cerrar inconsistencias.

**Archivos**: [About.astro](../src/components/sections/home/About.astro), [Divider.astro](../src/components/ui/Divider.astro), [Hero.astro](../src/components/sections/home/Hero.astro), páginas internas

- [ ] **Divisores ondulados**: evaluar si siguen sumando con la nueva estética minimalista; si no, reemplazar por separación con espacio en blanco o línea fina.
- [ ] **Chips de rubros** (`About.astro`): pasar de píldora celeste plana a estilo contenido (borde fino, `--radius-sm`).
- [ ] **Hero**: ajustar fondo (`--color-sky-dark` ya no debería ser un bloque saturado a pantalla completa) y revisar contraste del título con los nuevos tokens, sin tocar la mecánica de la balanza.
- [ ] Revisar espaciados verticales entre secciones con una escala consistente.
- [ ] Páginas internas (`/clients`, `/store`, `/order`): aplicar los mismos tokens, botones y cards.
- [ ] Auditoría final: contraste de color (AA), foco visible, imágenes con `alt`, peso de fuentes, Lighthouse en mobile.

**Listo cuando**: no queda ningún valor visual hardcodeado fuera de `tokens.css` y el sitio se ve como un solo sistema en todas las páginas.

---

## Seguimiento

| Pase | Estado |
|---|---|
| 1. Fundaciones | hecho |
| 2. Header y footer | hecho |
| 3. Carruseles | hecho |
| 4. Animaciones | hecho |
| 5. Detalle fino | hecho (sin Lighthouse ni páginas internas: todavía no existen) |
