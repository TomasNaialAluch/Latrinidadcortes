# Carrusel de la balanza — Home

Idea para reemplazar/evolucionar el carrusel actual del Hero ([Hero.astro](../src/components/sections/home/Hero.astro)) por uno con la balanza (`src/assets/home/balanza.png`) de fondo, donde la mercadería "pasa" y se pesa en vivo.

---

## Concepto

1. La imagen de la **balanza** queda fija de fondo en la sección.
2. Las piezas (cortes/chacinados) van entrando y deslizándose sobre el platillo, una por una.
3. Cada pieza **frena con un rebote suave** (overshoot + settle), como si realmente cayera sobre la balanza y asentara.
4. En el momento en que la pieza "frena", el **display de peso** (simulando la pantalla digital de la balanza) anima el número hasta el peso aproximado de esa pieza — efecto contador, no un salto brusco.
5. Debajo/al costado puede mostrarse info extra del corte (nombre, categoría, dato curioso, etc.).
6. Loop automático + controles manuales (flechas / swipe), igual que el carrusel actual.

## Por qué estas librerías

| Necesidad | Librería | Motivo |
|---|---|---|
| Manejo de slides (índice, drag, swipe, loop, snap) | **Embla Carousel** | Headless (no impone estilos), liviano, build vanilla JS (no hace falta React), fácil de integrar en un `<script>` de Astro. |
| Animación de rebote + contador de peso | **GSAP** | Gratis (todos los plugins incluidos), eases `elastic`/`bounce` listos para el efecto "cae y asienta", y `gsap.to()` sirve tanto para mover la pieza como para animar el número del peso como un contador. |

Swiper se descartó por ser más pesado y más opinado en CSS de lo que necesitamos; replicar el rebote solo con `scroll-snap` nativo (como está hoy) no da control fino sobre el timing del "peso subiendo".

## Datos: lee directo de `products.json`

El carrusel **no tiene JSON propio** — lee directamente [`src/data/products.json`](../src/data/products.json), el catálogo único de productos (también usado en la página de pedido). Esto evita duplicar nombre/imagen en dos archivos.

Campos de `products.json` que usa el carrusel:

```json
{
  "id": "bondiola",
  "name": "Bondiola de Cerdo",
  "image": "src/assets/products/bondiola.png",
  "description": "Corte jugoso de la parte alta de la paleta...",
  "saleUnit": "pieza",
  "weightKg": 2.5
}
```

- `image`: resuelta con [`resolveImage`](../src/utils/images.js).
- `name`: usado como `alt` de la imagen.
- `description` → texto que se muestra bajo el carrusel (info extra).
- `saleUnit` → unidad mostrada junto al peso ("pieza", "gancho", etc).
- `weightKg` → se convierte a gramos (`weightKg * 1000`) para animar el contador del display.

Como todos los productos ya tienen estos campos, el Hero muestra el catálogo completo (19 cortes) en loop.

## Assets

- Fondo: [`src/assets/home/balanza.png`](../src/assets/home/balanza.png).
- Piezas: reutilizan las imágenes ya existentes en [`src/assets/products/`](../src/assets/products/).

## Flujo de animación (por slide)

1. Slide entra desde afuera del cuadro (posición inicial fuera de la balanza).
2. GSAP anima la posición con ease de rebote (ej. `elastic.out(1, 0.5)` o `back.out`) hasta el punto final sobre el platillo.
3. Al llegar (o en el `onComplete` del tween anterior), se dispara un segundo tween que anima el número de peso desde `0` (o el peso anterior) hasta `weightApproxGrams`.
4. Pausa unos segundos (autoplay) o espera interacción del usuario.
5. Slide sale, entra la siguiente pieza, se repite.

## Estado

- [x] Instalar dependencias: `embla-carousel` y `gsap`.
- [x] El carrusel lee `products.json` (sin JSON propio).
- [x] `weightKg` real cargado para los 19 cortes.
- [x] Display de peso (tipografía LED/digital) posicionado sobre el visor de la balanza.
- [x] Respeta `prefers-reduced-motion` — sin rebote ni autoplay si el usuario lo pide.

## Pendiente

- [ ] Responsive: cómo se ve la balanza + display en mobile (la imagen de fondo probablemente necesite ajustes de recorte).
- [ ] Revisar si conviene mostrar los 19 cortes en loop o curar un subconjunto más corto para el home.
