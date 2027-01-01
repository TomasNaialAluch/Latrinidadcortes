// Los pedidos que se dictan juntos, hasta que se guardan. Lógica sin pantalla.
const igual = (x) => String(x || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const mismo = (a, b) => (a.clienteId && b.clienteId ? a.clienteId === b.clienteId : igual(a.cliente) === igual(b.cliente));
const esTarjeta = (a) => a.tipo === 'app' && a.kind === 'pedidos_varios';

/** Con qué id se guarda cada pedido: siempre el mismo, para que repetir el guardado no lo duplique. */
export const conClave = (accion) => (!esTarjeta(accion) ? accion : {
  ...accion, datos: { ...accion.datos, tanda: accion.datos.tanda || 1, pedidos: accion.datos.pedidos.map((p) => ({ ...p, clave: p.clave || `celu-${accion.id}-${p.n}` })) },
});

/**
 * Llega otra tanda mientras la anterior sigue sin guardar ("y Beto, 10 kilos de asado"): se juntan en la tarjeta nueva.
 * Un cliente que estaba en las dos queda como se dijo ahora. Devuelve { mensajes, nuevas }.
 */
export const juntarTandas = (mensajes, nuevas) => {
  const llega = nuevas.find(esTarjeta);
  if (!llega) return { mensajes, nuevas };
  const traidos = [];
  let destino = llega.datos.destino;
  let descripcion = llega.datos.descripcion;
  const quedan = mensajes.map((m) => ({
    ...m,
    acciones: (m.acciones || []).map((a) => {
      if (!esTarjeta(a) || !['pendiente', 'error'].includes(a.estado) || a.datos.fecha !== llega.datos.fecha || nuevas.some((n) => n.id === a.id)) return a;
      const sinGuardar = a.datos.pedidos.filter((p) => !p.guardado);
      traidos.push(...sinGuardar);
      if (!destino && a.datos.destino) ({ destino, descripcion } = a.datos); // ya había elegido a dónde van
      const guardados = a.datos.pedidos.filter((p) => p.guardado);
      return { ...a, estado: guardados.length ? 'ejecutada' : 'cancelada', juntada: true, datos: { ...a.datos, pedidos: guardados } };
    }),
  }));
  const vuelven = traidos.filter((p) => !llega.datos.pedidos.some((n) => mismo(n, p)));
  const pedidos = [...vuelven, ...llega.datos.pedidos];
  return {
    mensajes: quedan,
    nuevas: nuevas.map((a) => (a === llega ? { ...a, resumen: pedidos.length === 1 ? `Pedido de ${pedidos[0].cliente}` : `${pedidos.length} pedidos`, datos: { ...a.datos, pedidos, destino, descripcion } } : a)),
  };
};

export const porGuardar = (datos) => datos.pedidos.filter((p) => !p.guardado);
export const elegidos = (datos) => porGuardar(datos).filter((p) => p.elegido);

/** Por qué no se pueden guardar todavía los elegidos, o ''. */
export const queFalta = (datos) => {
  const lista = elegidos(datos);
  if (!lista.length) return 'Tocá los pedidos que querés guardar.';
  const duda = lista.find((p) => p.opciones);
  if (duda) return `Falta decir quién es “${duda.cliente}”.`;
  const vacio = lista.find((p) => !p.renglones.some((r) => String(r).trim()));
  if (vacio) return `El pedido de ${vacio.cliente} está vacío.`;
  if (!datos.destino) return 'Elegí a qué reparto van.';
  return '';
};

/** Los datos después de guardar los elegidos en `reparto` (su nombre, o '' si quedaron sueltos). */
export const marcarGuardados = (datos, claves, reparto) => ({
  ...datos, tanda: (datos.tanda || 1) + 1, destino: '', descripcion: '',
  pedidos: datos.pedidos.map((p) => (claves.includes(p.clave) ? { ...p, guardado: true, reparto } : p)),
});
export const cambiarPedido = (datos, clave, cambios) => ({ ...datos, pedidos: datos.pedidos.map((p) => (p.clave === clave ? { ...p, ...cambios } : p)) });
