// Servidor de MENTIRA, solo para desarrollo (?demo=vinculada | pendiente | nueva | login | bloqueada | largo | mail). No se incluye en la página publicada.
// Los datos son inventados.
import type { Api, Comprobante, Cuenta, Filtros, Pagina, Pedido } from './api';

const PRODUCTOS = ['Bondiola', 'Pechito', 'Costillar', 'Matambre', 'Jamón fresco', 'Paleta'];
const fechaDe = (dias: number) => new Date(Date.UTC(2026, 11, 29 - dias)).toISOString().slice(0, 10);
const TODOS_PEDIDOS: Pedido[] = Array.from({ length: 34 }, (_, i) => ({
  id: `p${i}`, fecha: fechaDe(i * 2),
  estado: i === 0 ? 'armado' : i === 1 ? 'pendiente' : 'entregado', ...(i === 0 ? { seSigue: true } : {}),
  renglones: [`${10 + (i % 4) * 5} kg ${PRODUCTOS[i % 6]}`, `${5 + (i % 3) * 5} kg ${PRODUCTOS[(i + 2) % 6]}`],
}));
const TODOS_COMP: Comprobante[] = Array.from({ length: 26 }, (_, i) => {
  const kg = 12 + (i % 5) * 4; const precio = 6800 + (i % 4) * 350;
  return {
    id: `b${i}`, fecha: fechaDe(i * 2 + 1), total: kg * precio, aPagar: i % 7 === 3 ? kg * precio - 50000 : null, anulada: i === 5,
    renglones: [{ producto: PRODUCTOS[i % 6], kg, precioKg: precio, subtotal: kg * precio }],
    ajustes: i % 7 === 3 ? [{ tipo: 'saldo', motivo: 'Saldo a favor', monto: -50000 }] : [],
  };
});

const pagina = <T extends { id: string; fecha: string }>(todos: T[], f: Filtros, texto: (x: T) => string, estado?: (x: T) => string): Pagina<T> => {
  const t = (f.buscar || '').toLowerCase();
  const lista = todos.filter((x) => (!t || texto(x).toLowerCase().includes(t)) && (!f.estado || estado?.(x) === f.estado)
    && (!f.desde || x.fecha >= f.desde) && (!f.hasta || x.fecha <= f.hasta));
  const desde = f.cursor ? lista.findIndex((x) => x.id === f.cursor) + 1 : 0;
  const items = lista.slice(desde, desde + (f.limite || 10));
  return { items, siguiente: desde + items.length < lista.length ? items[items.length - 1].id : null };
};

let cuadras = 0; // la camioneta de mentira avanza una cuadra cada vez que se pregunta
export const crearApiDemo = (modo: string): Api => {
  let sesion = modo !== 'login';
  let registrada = modo !== 'nueva';
  let oyente: Parameters<Api['alCambiarSesion']>[0] = () => {};
  const avisar = () => oyente(sesion ? { mail: 'ana@ejemplo.com' } : null);
  const historial = ['vinculada', 'largo'].includes(modo) ? [
    { de: 'cliente' as const, texto: 'Hola, quiero repetir el último pedido', en: '2026-12-29T13:05:00Z' },
    { de: 'bot' as const, texto: 'Tu último pedido fue:\n• 10 kg Bondiola\n• 5 kg Pechito\n\n¿Lo repito para el próximo reparto?', en: '2026-12-29T13:05:02Z' },
    { de: 'bot' as const, texto: 'Te mandamos el comprobante del 28/12.', en: '2026-12-29T15:20:00Z', comprobanteId: 'b0' },
  ] : [];
  const demora = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 150));
  return {
    alCambiarSesion: (cb) => { oyente = cb; setTimeout(avisar, 100); },
    entrarConGoogle: async () => { sesion = true; avisar(); },
    entrarConMail: async (_m, clave) => { if (clave === 'equivocada') throw { code: 'auth/invalid-credential' }; sesion = true; avisar(); },
    crearConMail: async (mail) => { if (mail.startsWith('existe')) throw { code: 'auth/email-already-in-use' }; registrada = false; sesion = true; avisar(); },
    mandarConfirmacion: async () => {},
    mailConfirmado: async () => false,
    recuperarClave: async () => {},
    mailDelEnlace: async (codigo) => { if (codigo === 'vencido') throw { code: 'auth/expired-action-code' }; return 'ana@ejemplo.com'; },
    cambiarClave: async () => {},
    confirmarMail: async (codigo) => { if (codigo === 'vencido') throw { code: 'auth/invalid-action-code' }; },
    salir: async () => { sesion = false; avisar(); },
    miCuenta: () => demora<Cuenta>(modo === 'mail' ? { registrada: false, faltaMail: true } : !registrada ? { registrada: false } : {
      registrada: true, estado: modo === 'pendiente' || modo === 'bloqueada' ? modo : 'vinculada', nombre: 'Ana', local: 'Carnicería Ana', direccion: 'Calle Falsa 123, CABA', telefono: '1155551234',
      emailVerificado: true, historial,
      ...(modo === 'pendiente' ? {} : { cliente: modo === 'largo' ? 'Restaurante y Parrilla Los Hermanos de la Costa Atlántica S.R.L.' : 'Carnicería Ana', resumen: { pedidosEnCurso: 2, comprobantesDelMes: 7, compradoDelMes: modo === 'largo' ? 128843250.55 : 1843250 } }),
    }),
    registrar: async () => { registrada = true; },
    chat: (texto) => demora(/kg/.test(texto)
      ? { respuestas: [`Anoté:\n${texto}\n\n¿Está completo el pedido?\n1. Sí, está completo\n2. Quiero agregar algo`], estado: 'completar' }
      : { respuestas: ['¡Hola! ¿Qué querés hacer?'], estado: 'menu' }),
    pedidos: (f) => demora(pagina(TODOS_PEDIDOS, f, (p) => `${p.fecha} ${p.renglones.join(' ')}`, (p) => p.estado)),
    comprobante: (id) => demora(TODOS_COMP.find((c) => c.id === id)!),
    seguimiento: () => { cuadras += 1; return demora({ estado: 'armado' as const, ubicacion: { lat: -34.64 - cuadras / 1000, lng: -58.49 - cuadras / 1000, hora: new Date().toISOString() } }); },
    comprobantes: (f) => demora(pagina(TODOS_COMP, f, (c) => `${c.fecha} ${c.total} ${c.renglones.map((r) => r.producto).join(' ')}`)),
  };
};
