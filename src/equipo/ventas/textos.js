// Cómo se leen las cosas en las pantallas de ventas y kilos.
export const nombreCliente = (c) => String(c || '').split(' · ')[0];
export const kilos = (n) => `${Number(n).toLocaleString('es-AR')} kg`;
export const plata = (n) => `$ ${Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;
export const cuantos = (n, uno, varios) => (n === 1 ? `1 ${uno}` : `${n} ${varios}`);
/** 12.5 → "12,5": como se guarda el peso en un renglón. */
export const aTexto = (kg) => String(kg).replace('.', ',');

/** La franja del gerente: qué hay de nuevo, en una línea. '' si no hay nada. */
export const textoDelAviso = (ventas, pedidosConKilos) => {
  const quien = new Set(ventas.map((v) => v.revision?.nombre || 'El operario'));
  const nombre = quien.size === 1 ? [...quien][0] : 'El equipo';
  const v = ventas.length ? `${nombre} mandó ${cuantos(ventas.length, 'venta', 'ventas')}` : '';
  const k = pedidosConKilos ? `kilos nuevos en ${cuantos(pedidosConKilos, 'pedido', 'pedidos')}` : '';
  const t = [v, k].filter(Boolean).join(' y hay ');
  return t && t[0].toUpperCase() + t.slice(1);
};
