// Guarda el comprobante como imagen en el celular. Se carga solo cuando el cliente toca "Guardar".
import { toCanvas } from 'html-to-image';
import playfair700 from '@fontsource/playfair-display/files/playfair-display-latin-700-normal.woff2?url';
import playfair800 from '@fontsource/playfair-display/files/playfair-display-latin-800-normal.woff2?url';
import inter400 from '@fontsource/inter/files/inter-latin-400-normal.woff2?url';
import inter600 from '@fontsource/inter/files/inter-latin-600-normal.woff2?url';
import inter700 from '@fontsource/inter/files/inter-latin-700-normal.woff2?url';
import oswald500 from '@fontsource/oswald/files/oswald-latin-500-normal.woff2?url';
import oswald600 from '@fontsource/oswald/files/oswald-latin-600-normal.woff2?url';
import { htmlComprobanteWhatsapp } from './comprobanteDigital';

const cara = (familia: string, peso: number, url: string) =>
  `@font-face{font-family:'${familia}';font-weight:${peso};font-display:block;src:url(${new URL(url, location.href).href}) format('woff2')}`;
const FUENTES = [
  cara('Playfair Display', 700, playfair700), cara('Playfair Display', 800, playfair800), cara('Inter', 400, inter400),
  cara('Inter', 600, inter600), cara('Inter', 700, inter700), cara('Oswald', 500, oswald500), cara('Oswald', 600, oswald600),
].join('');
const [ANCHO, ALTO] = [1080, 1920];

const imagen = async (html: string): Promise<Blob> => {
  const marco = document.createElement('iframe');
  marco.setAttribute('sandbox', 'allow-same-origin'); // sin permiso para correr código
  marco.setAttribute('aria-hidden', 'true');
  marco.style.cssText = `position:fixed;left:-10000px;top:0;width:${ANCHO}px;height:${ALTO}px;border:0`;
  const cargado = new Promise((r) => { marco.onload = r; });
  marco.srcdoc = html;
  document.body.append(marco);
  try {
    await cargado;
    const doc = marco.contentDocument!;
    await doc.fonts.ready;
    const opciones = { backgroundColor: '#f4efe4', width: ANCHO, height: ALTO, pixelRatio: 1 };
    await toCanvas(doc.body, opciones); // la primera pasada carga las fuentes; la segunda es la buena
    const lienzo = await toCanvas(doc.body, opciones);
    return await new Promise<Blob>((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error('sin imagen'))), 'image/png'));
  } finally { marco.remove(); }
};

/** Baja una imagen por página (casi siempre una sola). */
export const guardarComprobante = async (datos: { cliente: string; fecha: string }, logo: string) => {
  const paginas: string[] = htmlComprobanteWhatsapp(datos, { logo, fuentesCss: FUENTES });
  const nombre = `Comprobante La Trinidad ${datos.fecha.replace(/\//g, '-')}`;
  for (let i = 0; i < paginas.length; i += 1) {
    const url = URL.createObjectURL(await imagen(paginas[i]));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${nombre}${paginas.length > 1 ? ` (${i + 1} de ${paginas.length})` : ''}.png`;
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    if (i < paginas.length - 1) await new Promise((r) => setTimeout(r, 500));
  }
};
