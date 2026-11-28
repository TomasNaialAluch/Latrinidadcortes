# Rediseño — de "infantil" a moderno/minimalista

Análisis del estado actual del sitio y propuesta concreta de rediseño visual. No implementa nada todavía — es la base para decidir antes de tocar código.

---

## 1. Por qué se ve infantil hoy

Repasando lo que ya está construido ([tokens.css](../src/styles/tokens.css), [Header.astro](../src/components/layout/Header.astro), [Footer.astro](../src/components/layout/Footer.astro), [About.astro](../src/components/sections/home/About.astro), [FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro)):

1. **La paleta se usa como fondo, no como acento.** El celeste `#87d3f8` (`--color-sky`) llena secciones enteras (Header, Hero, About) a pantalla completa. Un color tan saturado y plano cubriendo tanto espacio lee como app de juguete / cartel de cumpleaños, no como marca de alimentos premium.
2. **Tipografía sin personalidad.** `--font-body: system-ui, ...` — es la fuente default del sistema operativo, no hay una fuente elegida. Sumado a títulos en `UPPERCASE` + `bold` + mismo tamaño de peso en todos lados, el resultado es "cartel de feria", no editorial/premium.
3. **Todo con el mismo radio exageradamente redondeado.** Botones, chips y el botón del header usan `border-radius: 999px` (píldora total) en todos los casos, sin variación. El redondeo extremo y uniforme es un patrón visual muy asociado a apps infantiles/lúdicas.
4. **Cero profundidad.** Colores 100% planos, sin sombras sutiles, sin glass/blur, sin contraste de superficies. Las cards de clientes ([FeaturedClients.astro:47](../src/components/sections/home/FeaturedClients.astro:47)) son un rectángulo blanco sin jerarquía.
5. **Animación repetitiva.** Todo el movimiento es AOS `fade-up`/`fade-left`/`zoom-in` con el mismo timing — funcional pero se siente "plantilla", no diseñado.
6. **Header genérico.** Logo + un botón píldora sobre un bloque de color sólido, sin transición al hacer scroll, sin transparencia ([Header.astro](../src/components/layout/Header.astro)).
7. **Footer sin estructura.** Todo en una sola columna alineada a la izquierda sobre marrón plano ([Footer.astro](../src/components/layout/Footer.astro)) — se lee como placeholder, no como cierre de marca.
8. **Clientes y fotos del local en grillas estáticas.** [FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro) y [StorePreview.astro](../src/components/sections/home/StorePreview.astro) usan `grid` fijo — funciona pero es la opción más básica posible, sin curaduría ni ritmo.

---

## 2. Propuesta

### 2.1 Paleta

Mantener celeste y marrón como identidad (ya están en el logo/isologo), pero invertir la proporción: pasan de ser **fondo** a ser **acento**. Base neutra para que el celeste/marrón respiren y se vean premium:

| Token | Valor actual | Propuesta | Uso |
|---|---|---|---|
| `--color-bg` | `--color-white` (`#fff`) | `#F7F4EF` (hueso/crema tibio) | Fondo general en vez de blanco puro |
| `--color-ink` | `--color-brown` (`#3a1a15`) | `#211512` (casi negro cálido) | Texto principal, secciones oscuras |
| `--color-sky` | `#87d3f8` | `#4BB3EA` (el que ya usamos en el Hero) como único celeste, más contenido | Acentos, botones, detalles — no fondos grandes |
| `--color-sky-light` | `#e6f6fd` | se elimina o queda solo para superficies muy puntuales | — |
| nuevo `--color-line` | — | `#E4DDD2` | Bordes sutiles, separadores |

Regla simple: **ninguna sección ocupa la pantalla completa en celeste saturado**. El celeste queda para botones, bordes, íconos y detalles chicos (como ya hicimos en el visor de la balanza).

### 2.2 Tipografía

Elegir una **fuente de display** con carácter para títulos + una **sans neutra** para texto, vía Google Fonts. Tres opciones (de más editorial a más industrial-carnicería):

1. **Fraunces** (display, con personalidad, buena para "artesanal premium") + **Inter** (body).
2. **Bebas Neue** / **Anton** (condensada, fuerte, estilo cartel de carnicería moderna) + **Work Sans** (body).
3. **Archivo Black** para títulos puntuales + **Archivo** (regular/medium) para todo el resto — familia única, más simple de mantener.

Recomendación: **opción 2** (Bebas Neue/Anton + Work Sans) — encaja con el rubro (carteles de carnicería/mercado) sin caer en infantil, y da mucho contraste de peso entre título y cuerpo con solo 2 fuentes.

### 2.3 Barra de navegación (Header)

- Fondo transparente sobre el Hero, pasa a sólido/blur (`backdrop-filter: blur()`) recién al hacer scroll.
- Baja el peso visual: logo más chico, tipografía del link en mayúsculas con letter-spacing en vez de botón píldora grande.
- Botón "Hacer pedido" como CTA con borde en vez de relleno sólido (más sobrio), o relleno del nuevo `--color-ink`.

### 2.4 Footer

Reestructurar en columnas (marca+bajada / contacto / horarios / redes+mapa) en vez de una lista vertical:

- Fondo `--color-ink` (no `--color-brown` plano) con el isologo grande y sutil de marca de agua.
- Íconos (teléfono, WhatsApp, Instagram, ubicación) en vez de solo texto/links.
- Línea divisoria fina (`--color-line` al 20% opacidad) entre columnas.

### 2.5 Carruseles (clientes y fotos del local)

Ya instalamos **Embla Carousel** para el Hero — se reutiliza el mismo patrón:

- **[FeaturedClients.astro](../src/components/sections/home/FeaturedClients.astro)**: reemplazar el `grid` por un carrusel horizontal con drag/swipe, cards más grandes, autoplay lento. En mobile es más natural que una grilla apretada.
- **[StorePreview.astro](../src/components/sections/home/StorePreview.astro)**: mismo criterio — carrusel de fotos del local en vez de grid 2x3, con fotos a mayor tamaño (más impacto) y navegación por dots.

### 2.6 Animaciones de entrada

Sumar **GSAP ScrollTrigger** (ya tenemos GSAP instalado para el Hero) para reemplazar/complementar AOS:

- Entrada en *stagger* (elementos de una lista/grid apareciendo uno tras otro con delay progresivo, no todos a la vez).
- Movimiento con más carácter que un simple fade: combinar `y` + `opacity` + una curva de easing propia (`power3.out` o similar) definida una sola vez y reutilizada, para que todo el sitio se mueva "igual" (coherencia).
- Micro-interacción: cards con `hover` (`translateY` + sombra) para dar feedback, algo que hoy no existe en ningún lado.

### 2.7 Sistema de espaciado / radios / sombras

Hoy solo existen `--space-sm/md/lg` y un radio hardcodeado (`999px`) repetido en cada componente. Sumar a [tokens.css](../src/styles/tokens.css):

```css
--radius-sm: 6px;
--radius-md: 14px;
--radius-full: 999px; /* solo para botones/chips puntuales, no todo */

--shadow-sm: 0 2px 8px rgba(0,0,0,0.06);
--shadow-md: 0 12px 30px rgba(0,0,0,0.12);
```

Así las cards (clientes, fotos, productos) usan `--radius-md` con sombra sutil en vez de bordes duros sin profundidad.

---

## 3. Orden de implementación sugerido

1. **Tokens**: nueva paleta + fuentes (Google Fonts) + radios/sombras en `tokens.css`.
2. **Header + Footer**: rediseño de estructura y estilo (son los que más "barato/genérico" se sienten).
3. **Carruseles**: migrar `FeaturedClients` y `StorePreview` a Embla.
4. **Animaciones**: pasada de GSAP ScrollTrigger reemplazando AOS donde sume.
5. **Detalle fino**: botones, chips, cards — aplicar el nuevo sistema de radios/sombras en todos lados.

## 4. Decisiones pendientes (para el usuario)

- [ ] Elegir la pareja tipográfica (opción 1, 2 o 3 del punto 2.2, o pedir más alternativas).
- [ ] Confirmar la paleta propuesta (¿mantenemos "La Trinidad" con bandera argentina como referencia de color, o se abre a otra paleta?).
- [ ] ¿Arrancamos por Header+Footer, por los carruseles, o todo junto en un solo pase?
