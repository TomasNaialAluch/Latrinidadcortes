// Las charlas abiertas y cómo se le habla al asistente en cada una. Cada charla espera su respuesta por su lado.
import { useCallback, useEffect, useRef, useState } from 'react';
import { getLocalDateString, sumarDias, textoParaHistorial } from 'mireparto-react/src/compartido/gerente.js';
import { guardarCharlas, leerCharlas } from './charlaGuardada';
import { cambiarAccion, nuevaCharla, sumarAcciones, sumarCharla } from './charlas';
import { entenderSolo } from './vistas/atajos';

const mensajeDeError = (err) => {
  const code = err?.code || '';
  if (/not-found|unavailable/.test(code)) return 'El asistente no está disponible en este momento. Probá de nuevo en un rato.';
  if (/unauthenticated/.test(code)) return 'Tenés que volver a entrar con tu cuenta.';
  if (/deadline-exceeded/.test(code)) return 'Tardé demasiado en contestar. Probá de nuevo.';
  if (/resource-exhausted|permission-denied|invalid-argument/.test(code)) return err.message;
  return 'Algo salió mal. Fijate si hay señal y probá de nuevo.';
};
let cuenta = 0;
const idNuevo = (letra) => `${letra}${Date.now().toString(36)}${(cuenta += 1)}${Math.random().toString(36).slice(2, 6)}`;

/** `chat({ mensajes, pantalla }, alAvanzar)` devuelve { texto, acciones }. `activa`: el id de la que se está mirando. */
export const useCharlas = ({ chat, activa }) => {
  const [charlas, setCharlas] = useState(() => leerCharlas(getLocalDateString()));
  const ahora = useRef({});
  ahora.current = { charlas, activa };
  useEffect(() => { guardarCharlas(charlas); }, [charlas]);
  useEffect(() => { setCharlas((prev) => (prev.some((c) => c.id === activa && c.sinLeer) ? prev.map((c) => (c.id === activa ? { ...c, sinLeer: false } : c)) : prev)); }, [activa]);

  const cambiar = useCallback((id, fn) => setCharlas((prev) => prev.map((c) => (c.id === id ? { ...c, ...fn(c) } : c))), []);

  const enviar = useCallback(async (id, contenido, charla = ahora.current.charlas.find((c) => c.id === id)) => {
    const t = String(contenido || '').trim();
    if (!t || !charla || charla.pensando) return;
    const mio = { id: idNuevo('u'), rol: 'user', texto: t, acciones: [] };
    const respuesta = idNuevo('m');
    const base = { texto: '', tarea: null, actualizada: Date.now() };
    const solo = entenderSolo(t);
    if (solo) { // se resuelve acá, sin esperar a la IA
      const vista = { tipo: 'vista', vista: 'pedidos', id: idNuevo('v'), fecha: sumarDias(getLocalDateString(), solo.dia), repartoId: null, repartoNumero: solo.reparto, pedidosIds: [], forma: solo.forma };
      cambiar(id, (c) => ({ ...base, mensajes: [...c.mensajes, mio, { id: respuesta, rol: 'model', texto: 'Acá están. Tocá uno para cargarle los kilos.', acciones: [vista] }] }));
      return;
    }
    cambiar(id, (c) => ({ ...base, pensando: true, paso: '', mensajes: [...c.mensajes, mio] }));
    const historial = [...charla.mensajes.filter((m) => !m.error).map((m) => ({ rol: m.rol, texto: textoParaHistorial(m) })), { rol: 'user', texto: t }];
    const termino = () => ({ pensando: false, paso: '', actualizada: Date.now(), sinLeer: ahora.current.activa !== id });
    try {
      const r = await chat({ mensajes: historial, pantalla: '/celu' }, (algo) => {
        if (algo.paso) cambiar(id, () => ({ paso: algo.paso }));
        if (algo.acciones) cambiar(id, (c) => ({ mensajes: sumarAcciones(c.mensajes, respuesta, algo.acciones) }));
      });
      cambiar(id, (c) => ({ ...termino(), mensajes: sumarAcciones(c.mensajes, respuesta, r.acciones).map((m) => (m.id === respuesta ? { ...m, texto: r.texto } : m)) }));
    } catch (err) {
      console.error('asistente:', err?.code || err);
      cambiar(id, (c) => {
        const llego = c.mensajes.find((m) => m.id === respuesta);
        // Si ya había llegado la tarjeta, sirve igual: no se pierde.
        return { ...termino(), mensajes: llego ? c.mensajes.map((m) => (m === llego ? { ...m, texto: 'Se cortó la conexión, pero esto llegó bien.' } : m))
          : [...c.mensajes, { id: respuesta, rol: 'model', texto: mensajeDeError(err), acciones: [], error: true }] };
      });
    }
  }, [chat, cambiar]);

  /** Abre una charla y devuelve su id. Con una tarea directa, ya la manda. `escribe`: se abre lista para escribir. */
  const nueva = useCallback((tarea = null, escribe = false) => {
    const c = nuevaCharla({ id: idNuevo('c'), tarea: tarea?.directo ? null : tarea, escribe, ahora: Date.now() });
    setCharlas((prev) => sumarCharla(prev, c));
    if (tarea?.directo) enviar(c.id, tarea.pedido, c);
    return c.id;
  }, [enviar]);

  const mostrarPedidos = useCallback((id, fecha) => cambiar(id, (c) => ({
    mensajes: [...c.mensajes, { id: idNuevo('m'), rol: 'model', texto: 'Acá están. Tocá uno para cargarle los kilos.', acciones: [{ tipo: 'vista', vista: 'pedidos', id: idNuevo('v'), fecha, repartoId: null, pedidosIds: [], forma: 'grilla' }] }],
  })), [cambiar]);

  return {
    charlas, cambiar, enviar, nueva, mostrarPedidos,
    cerrar: useCallback((id) => setCharlas((prev) => prev.filter((c) => c.id !== id)), []),
    accion: useCallback((id, accionId, cambios) => cambiar(id, (c) => ({ actualizada: Date.now(), mensajes: cambiarAccion(c.mensajes, accionId, cambios) })), [cambiar]),
  };
};
