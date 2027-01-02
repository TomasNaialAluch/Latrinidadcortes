// Reemplaza a src/utils/impresion/imprimir.js de Mi Reparto dentro de las apps: abre la impresión de Android.
import { Celular } from './celular';

export const anchoGuardado = () => 58;
export const guardarAncho = () => {};

const comoDatos = async (url) => {
  const blob = await (await fetch(url)).blob();
  return new Promise((ok, mal) => { const l = new FileReader(); l.onload = () => ok(l.result); l.onerror = mal; l.readAsDataURL(blob); });
};

/** La hoja se arma aparte, sin llegar a los archivos de la app: el logo y las letras van adentro. */
export const conTodoAdentro = async (html, origen = window.location.origin, traer = comoDatos) => {
  const urls = [...new Set(html.match(new RegExp(`${origen.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}/[^"')\\s]+`, 'g')) || [])];
  const datos = await Promise.all(urls.map((u) => traer(u)));
  // De la más larga a la más corta, por si una dirección es el comienzo de otra.
  return urls.map((u, i) => [u, datos[i]]).sort((a, b) => b[0].length - a[0].length).reduce((h, [u, d]) => h.replaceAll(u, d), html);
};

export const imprimirHtml = async (html) => Celular.imprimir({ html: await conTodoAdentro(html), nombre: 'Comprobante La Trinidad' });
