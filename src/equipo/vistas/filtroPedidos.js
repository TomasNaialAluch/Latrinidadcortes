// Qué pedidos se ven en la grilla y cómo está cada uno. Lógica sin pantalla.
import { avance, filtrarPorTexto, porConfirmar, renglonesDe } from 'mireparto-react/src/compartido/gerente.js';

const kilos = (n) => `${Number(n).toLocaleString('es-AR', { maximumFractionDigits: 2 })} kg`;

/** { clave, texto }: lo que dice el cuadrito de cada pedido. */
export const comoVa = (p) => {
  if (p.boletaId) return { clave: 'boleta', texto: 'Con boleta' };
  if (p.estado === 'entregado') return { clave: 'boleta', texto: 'Ya salió' };
  if (p.revision?.estado === 'pendiente') return { clave: 'revisar', texto: 'Falta revisar' };
  const a = avance(p);
  if (!a.total) return { clave: 'falta', texto: 'Sin productos' };
  const faltan = a.total - Math.max(a.hechos, a.pesados);
  if (faltan <= 0) return { clave: 'listo', texto: a.kg ? `Listo · ${kilos(a.kg)}` : 'Listo' };
  return { clave: 'falta', texto: `${faltan === 1 ? 'Falta 1' : `Faltan ${faltan}`} de ${a.total}` };
};
const ORDEN = { falta: 0, revisar: 1, listo: 2, boleta: 3 };

/** `reparto`: id, 'sin' (sueltos) o '' (todos). `ids`: solo esos. Primero lo que falta. */
export const pedidosALaVista = (pedidos, { ids = [], reparto = '', repartos = [], q = '' } = {}) => {
  // Los descartados y los del bot que nadie confirmó no son para preparar (igual que en el monitor).
  let lista = pedidos.filter((p) => p.etiqueta !== 'descartado' && !porConfirmar(p));
  if (ids.length) lista = lista.filter((p) => ids.includes(p.id));
  if (reparto === 'sin') lista = lista.filter((p) => !repartos.some((r) => r.id === p.repartoId));
  else if (reparto) lista = lista.filter((p) => p.repartoId === reparto);
  if (q.trim()) lista = filtrarPorTexto(lista, q, (p) => [p.cliente, ...renglonesDe(p).map((r) => r.texto)].join(' '));
  return [...lista].sort((a, b) => ORDEN[comoVa(a).clave] - ORDEN[comoVa(b).clave]);
};
