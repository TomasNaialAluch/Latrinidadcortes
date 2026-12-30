// Qué pantallas del celular le tocan a cada uno, según sus permisos. Es para mostrar lo justo: lo que protege los datos son
// las reglas de la base y las funciones del servidor, que revisan los permisos en cada pedido.

/** 'gerente', 'operario', 'chofer': las que puede usar. Quien solo factura o arma repartos trabaja en la compu (lista vacía). */
export const trabajosDe = ({ esGerente = false, permisos = [] } = {}) => {
  if (esGerente || permisos.includes('gerente')) return ['gerente'];
  return [permisos.includes('kilos') && 'operario', permisos.includes('chofer') && 'chofer'].filter(Boolean);
};
