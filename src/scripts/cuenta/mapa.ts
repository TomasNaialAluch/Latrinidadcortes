// Google Maps con los colores de La Trinidad, para ver por dónde viene la camioneta. Se carga recién cuando el cliente lo abre
// (Google cuenta cada mapa abierto). La clave sale de PUBLIC_GOOGLE_MAPS_API_KEY (.env.local, nunca al repositorio): queda a la
// vista en la página, así que en Google tiene que estar limitada a nuestra dirección y solo a "Maps JavaScript API".
import { crearMapaCamioneta } from 'mireparto-react/src/compartido/mapa.js';

// En la app instalada no sirve (no sale de nuestra dirección): ahí va el mapa de reserva.
const CLAVE: string = import.meta.env.PUBLIC_APP ? '' : import.meta.env.PUBLIC_GOOGLE_MAPS_API_KEY || '';
export interface Punto { lat: number; lng: number }
export interface MapaCamioneta { mover: (p: Punto) => void; viva: (si: boolean) => void }

const w = window as any;
let google: Promise<any> | null = null;
let rechazada = false; // Google no aceptó la clave (vencida, sin facturación o de otra dirección)
const avisos = new Set<() => void>();

const cargar = () => {
  google ??= new Promise((listo, mal) => {
    w.gm_authFailure = () => { rechazada = true; avisos.forEach((f) => f()); };
    w.__mapaListo = () => listo(w.google.maps);
    const s = document.createElement('script');
    s.src = `https://maps.googleapis.com/maps/api/js?key=${encodeURIComponent(CLAVE)}&v=weekly&loading=async&language=es&region=AR&callback=__mapaListo`;
    s.onerror = () => { google = null; s.remove(); mal(new Error('No se pudo cargar Google Maps.')); };
    document.head.append(s);
  });
  return google;
};

/** El mapa con la camioneta, o null si no se puede usar Google: ahí se muestra el de OpenStreetMap. `alFallar`: si Google lo corta después. */
export const abrirMapaGoogle = async (caja: HTMLElement, punto: Punto, alFallar: () => void): Promise<MapaCamioneta | null> => {
  if (!CLAVE || rechazada) return null;
  try {
    const maps = await Promise.race([cargar(), new Promise((_, mal) => { window.setTimeout(() => mal(new Error('Google Maps tarda demasiado.')), 10_000); })]);
    avisos.clear();
    avisos.add(alFallar);
    // Sin facturación Google no avisa por gm_authFailure: pone su cartel "no puede cargar" arriba del mapa. Ese cartel no lo ve el cliente.
    const mirar = new MutationObserver(() => {
      if (!caja.querySelector('.dismissButton, .gm-err-container')) return;
      mirar.disconnect(); rechazada = true; avisos.forEach((f) => f());
    });
    mirar.observe(caja, { childList: true, subtree: true });
    window.setTimeout(() => mirar.disconnect(), 20_000);
    return crearMapaCamioneta(maps, caja, punto, { gestureHandling: 'greedy', controlSize: 56 });
  } catch (e) { console.error(e); return null; }
};
