// Las charlas del asistente quedan guardadas en este celular, para no perderlas al recargar.
import { olvidarBorradores } from './vistas/borradores';

const CLAVE = 'trinidad_charlas_v2';
const VIEJAS = ['mireparto_asistente_celu_v1'];
const DIA_MS = 24 * 3600_000;
const MAX_MENSAJES = 40;
const esDelDia = (ms, hoy) => new Date(ms).toLocaleDateString('sv') === hoy;

/**
 * Cómo vuelve una tarjeta al abrir la app. Si se cerró justo mientras guardaba, no se sabe si entró: no se puede confirmar de
 * nuevo sin mirar. Los pedidos dictados sí, porque repetirlos no los duplica.
 */
const alVolver = (a, mismoDia, hoy) => {
  if (a.tipo !== 'app' || ['ejecutada', 'cancelada', 'dudosa'].includes(a.estado)) return a;
  if (a.kind === 'pedidos_varios') return { ...a, estado: a.datos.fecha >= hoy ? 'pendiente' : 'cancelada' };
  if (a.estado === 'trabajando') return { ...a, estado: 'dudosa' };
  return mismoDia ? a : { ...a, estado: 'cancelada' }; // de otro día: los precios y saldos ya pueden ser otros
};

/** `hoy`: AAAA-MM-DD. Las de hace más de dos días no vuelven. */
export const leerCharlas = (hoy, ahora = Date.now()) => {
  try {
    VIEJAS.forEach((k) => localStorage.removeItem(k));
    const g = JSON.parse(localStorage.getItem(CLAVE));
    if (!Array.isArray(g)) return [];
    return g.filter((c) => c?.id && Array.isArray(c.mensajes) && ahora - c.actualizada < 2 * DIA_MS)
      .map((c) => ({ ...c, pensando: false, paso: '', mensajes: c.mensajes.map((m) => ({ ...m, acciones: (m.acciones || []).map((a) => alVolver(a, esDelDia(c.actualizada, hoy), hoy)) })) }));
  } catch { return []; }
};
export const guardarCharlas = (charlas) => {
  try {
    // `reciente` es solo para lo que se acaba de confirmar.
    const limpias = charlas.filter((c) => c.mensajes.length || c.texto?.trim()).map((c) => ({ ...c, mensajes: c.mensajes.slice(-MAX_MENSAJES).map((m) => ({ ...m, acciones: (m.acciones || []).map(({ reciente: _r, ...a }) => a) })) }));
    localStorage.setItem(CLAVE, JSON.stringify(limpias));
  } catch { /* sin lugar: siguen en la pantalla */ }
};
/** Se borra al salir de la cuenta: tiene nombres y precios de clientes. */
export const olvidarCharlas = () => { try { [CLAVE, ...VIEJAS].forEach((k) => localStorage.removeItem(k)); } catch { /* nada que borrar */ } olvidarBorradores(); };
