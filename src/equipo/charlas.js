// Varias charlas abiertas a la vez: una con el reparto, otra con una boleta. Lógica sin pantalla.
import { soltarReemplazadas } from 'mireparto-react/src/compartido/gerente.js';
import { conClave, juntarTandas } from './vistas/pedidosDictados';

export const MAX_CHARLAS = 12;
export const esPendiente = (a) => a.tipo === 'app' && ['pendiente', 'trabajando', 'error'].includes(a.estado);
export const accionesDe = (c) => c.mensajes.flatMap((m) => m.acciones || []);
export const tienePendiente = (c) => accionesDe(c).some(esPendiente);
export const guardando = (c) => accionesDe(c).some((a) => a.estado === 'trabajando');
export const vacia = (c) => !c.mensajes.length && !c.texto.trim();

export const nuevaCharla = ({ id, tarea = null, escribe = false, ahora }) => ({ id, tarea, escribe, texto: '', mensajes: [], pensando: false, paso: '', sinLeer: false, creada: ahora, actualizada: ahora });

/** Suma una charla. Si ya hay muchas se va la más vieja que no tenga nada sin confirmar, y las que quedaron vacías. */
export const sumarCharla = (charlas, nueva) => {
  const lista = [...charlas.filter((c) => !vacia(c) || c.pensando), nueva];
  while (lista.length > MAX_CHARLAS) {
    const sobra = lista.filter((c) => c !== nueva && !c.pensando && !tienePendiente(c) && !c.texto.trim()).sort((a, b) => a.actualizada - b.actualizada)[0];
    if (!sobra) break;
    lista.splice(lista.indexOf(sobra), 1);
  }
  return lista;
};

const corto = (t, n = 48) => { const x = String(t || '').replace(/\s+/g, ' ').trim(); return x.length > n ? `${x.slice(0, n).replace(/\s\S*$/, '')}…` : x; };
/** Cómo se llama en el inicio: lo último que armó, o lo primero que se pidió. */
export const tituloDe = (c) => {
  const tarjeta = accionesDe(c).filter((a) => a.tipo === 'app' && a.estado !== 'cancelada').at(-1);
  if (tarjeta) return corto(tarjeta.resumen.replace(/\s*\([^)]*\)\s*$/, ''));
  const pedido = c.mensajes.find((m) => m.rol === 'user')?.texto || c.texto;
  return corto(pedido.replace(/^(?:quiero|mostrame|me podés|podés)\s+/i, '').replace(/^./, (l) => l.toUpperCase()));
};
/** { clave, texto }: en qué quedó. */
export const comoQuedo = (c) => {
  if (c.pensando) return { clave: 'espera', texto: 'Contestando…' };
  if (accionesDe(c).some((a) => a.estado === 'trabajando')) return { clave: 'espera', texto: 'Guardando…' };
  if (tienePendiente(c)) return { clave: 'falta', texto: 'Falta confirmar' };
  if (c.texto.trim()) return { clave: 'falta', texto: 'Sin mandar' };
  if (c.sinLeer) return { clave: 'falta', texto: 'Ya contestó' };
  return accionesDe(c).some((a) => a.estado === 'ejecutada') ? { clave: 'hecha', texto: 'Listo' } : { clave: 'nada', texto: '' };
};

/** Llega algo armado por el asistente, quizás antes que el texto. Lo que ya estaba (y quizás ya se tocó) no se pisa. */
export const sumarAcciones = (mensajes, idMensaje, llegan) => {
  const estan = new Set(mensajes.flatMap((m) => (m.acciones || []).map((a) => a.id)).filter(Boolean));
  const nuevas = (llegan || []).filter((a) => !a.id || !estan.has(a.id)).map((a) => conClave(a.tipo === 'app' ? { ...a, estado: 'pendiente' } : a));
  const t = juntarTandas(soltarReemplazadas(mensajes, nuevas), nuevas);
  const conMensaje = t.mensajes.some((m) => m.id === idMensaje) ? t.mensajes : [...t.mensajes, { id: idMensaje, rol: 'model', texto: '', acciones: [] }];
  return conMensaje.map((m) => (m.id === idMensaje ? { ...m, acciones: [...m.acciones, ...t.nuevas] } : m));
};
export const cambiarAccion = (mensajes, id, cambios) => mensajes.map((m) => ({
  ...m, acciones: (m.acciones || []).map((a) => (a.id === id ? { ...a, ...cambios, ...(cambios.estado === 'ejecutada' ? { reciente: true } : {}) } : a)),
}));
