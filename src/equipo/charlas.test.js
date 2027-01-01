import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.hoisted(() => { globalThis.window = { location: { hostname: 'prueba' } }; }); // lo lee la conexión a la base, que acá no se usa
import { guardarCharlas, leerCharlas } from './charlaGuardada';
import { cambiarAccion, comoQuedo, MAX_CHARLAS, nuevaCharla, sumarAcciones, sumarCharla, tituloDe } from './charlas';
import { entenderSolo } from './vistas/atajos';
import { anotarBorrador, borrarBorrador, leerBorrador } from './vistas/borradores';
import { comoVa, pedidosALaVista } from './vistas/filtroPedidos';
import { marcarGuardados, queFalta } from './vistas/pedidosDictados';

beforeEach(() => { const t = {}; globalThis.localStorage = { getItem: (k) => t[k] ?? null, setItem: (k, v) => { t[k] = v; }, removeItem: (k) => { delete t[k]; } }; });

const pedidos = (id, lista, mas = {}) => ({ tipo: 'app', kind: 'pedidos_varios', id, resumen: `${lista.length} pedidos`, datos: { fecha: '2027-01-02', destino: '', descripcion: '', pedidos: lista.map(([cliente, ...renglones], i) => ({ n: i + 1, cliente, clienteId: null, renglones, elegido: true })), ...mas } });
const charla = (mas) => ({ ...nuevaCharla({ id: 'c', ahora: 1 }), ...mas });

describe('lo que llega del asistente', () => {
  it('la tarjeta adelantada no se repite ni se pisa con la respuesta final', () => {
    const a = { tipo: 'app', kind: 'boleta_nueva', id: 'a', resumen: 'Boleta para Ana' };
    let m = sumarAcciones([{ id: 'u', rol: 'user', texto: 'x', acciones: [] }], 'm', [a]);
    m = cambiarAccion(m, 'a', { estado: 'ejecutada' });
    m = sumarAcciones(m, 'm', [a]);
    expect(m).toHaveLength(2);
    expect(m[1].acciones.map((x) => x.estado)).toEqual(['ejecutada']);
  });
  it('otra tanda de pedidos se junta con la que estaba sin guardar', () => {
    let m = sumarAcciones([], 'm1', [pedidos('a', [['Ana', '5 kg de nalga'], ['Beto', '2 kg de asado']], { destino: 'g1' })]);
    m = sumarAcciones(m, 'm2', [pedidos('b', [['beto', '3 kg de asado'], ['Luz', '1 kg']])]);
    expect(m[0].acciones[0].estado).toBe('cancelada');
    const { datos } = m[1].acciones[0];
    expect(datos.pedidos.map((p) => [p.cliente, p.renglones[0], p.clave])).toEqual([['Ana', '5 kg de nalga', 'celu-a-1'], ['beto', '3 kg de asado', 'celu-b-1'], ['Luz', '1 kg', 'celu-b-2']]);
    expect(datos.destino).toBe('g1');
  });
  it('los ya guardados no vuelven a la lista', () => {
    let m = sumarAcciones([], 'm1', [pedidos('a', [['Ana', '5 kg'], ['Beto', '2 kg']])]);
    const d = m[0].acciones[0].datos;
    m = cambiarAccion(m, 'a', { datos: marcarGuardados(d, ['celu-a-1'], 'Reparto 1') });
    m = sumarAcciones(m, 'm2', [pedidos('b', [['Luz', '1 kg']])]);
    expect(m[0].acciones[0]).toMatchObject({ estado: 'ejecutada' });
    expect(m[1].acciones[0].datos.pedidos.map((p) => p.cliente)).toEqual(['Beto', 'Luz']);
  });
});

it('no deja guardar si falta algo', () => {
  const d = pedidos('a', [['Ana', '5 kg']]).datos;
  expect(queFalta(d)).toMatch(/reparto/);
  expect(queFalta({ ...d, destino: 'nuevo' })).toBe('');
  expect(queFalta({ ...d, destino: 'nuevo', pedidos: [{ ...d.pedidos[0], opciones: [] }] })).toMatch(/quién/);
  expect(queFalta({ ...d, destino: 'nuevo', pedidos: [{ ...d.pedidos[0], elegido: false }] })).toMatch(/Tocá/);
});

describe('charlas', () => {
  it('con muchas abiertas se va la más vieja que no tenga nada pendiente', () => {
    const hechas = Array.from({ length: MAX_CHARLAS }, (_, i) => charla({ id: `c${i}`, actualizada: i, mensajes: [{ id: 'u', rol: 'user', texto: 'x', acciones: i === 0 ? [{ tipo: 'app', estado: 'pendiente' }] : [] }] }));
    const r = sumarCharla(hechas, charla({ id: 'n' })).map((c) => c.id);
    expect(r).toHaveLength(MAX_CHARLAS);
    expect(r).toContain('c0'); expect(r).not.toContain('c1'); expect(r).toContain('n');
  });
  it('se llama como lo que armó', () => {
    expect(tituloDe(charla({ mensajes: [{ rol: 'user', texto: 'Quiero hacer una boleta: Ana' }, { rol: 'model', texto: '', acciones: [{ tipo: 'app', estado: 'pendiente', resumen: 'Boleta nueva para Ana (1 producto)' }] }] }))).toBe('Boleta nueva para Ana');
    expect(tituloDe(charla({ mensajes: [{ rol: 'user', texto: 'Mostrame los pedidos de hoy' }] }))).toBe('Los pedidos de hoy');
  });
  it('al volver a abrir, lo que se estaba guardando no se confirma a ciegas', () => {
    const ahora = new Date('2027-01-02T12:00:00').getTime();
    const con = (estado, mas = {}) => ({ id: estado, tipo: 'app', kind: 'boleta_nueva', resumen: 'B', estado, ...mas });
    const c = charla({ actualizada: ahora, pensando: true, mensajes: [{ id: 'm', rol: 'model', texto: '', acciones: [con('trabajando'), con('pendiente'), { ...pedidos('p', [['Ana', '1 kg']]), estado: 'trabajando' }] }] });
    guardarCharlas([c]);
    const [r] = leerCharlas('2027-01-02', ahora);
    expect(r.pensando).toBe(false);
    expect(r.mensajes[0].acciones.map((a) => a.estado)).toEqual(['dudosa', 'pendiente', 'pendiente']);
    expect(comoQuedo(r).texto).toBe('Falta confirmar');
    expect(leerCharlas('2027-01-03', ahora + 20 * 3600_000)[0].mensajes[0].acciones.map((a) => a.estado)).toEqual(['dudosa', 'cancelada', 'cancelada']);
    expect(leerCharlas('2027-01-05', ahora + 72 * 3600_000)).toEqual([]);
  });
});

it('entiende sola solo lo que es seguro', () => {
  expect(entenderSolo('Mostrame la grilla')).toEqual({ forma: 'grilla', dia: 0, reparto: null });
  expect(entenderSolo('¿Me mostrás la lista?')).toBeNull();
  expect(entenderSolo('mostrame la lista de pedidos del reparto 2 de mañana')).toEqual({ forma: 'lista', dia: 1, reparto: 2 });
  expect(entenderSolo('Mostrame los pedidos de hoy.')).toEqual({ forma: 'grilla', dia: 0, reparto: null });
  for (const t of ['mostrame en pantalla el pedido de panero', 'mostrame la grilla en la tele', 'pedidos de Ana', 'quién me debe', 'los pedidos de ayer', 'lista de precios', 'pedidos del lunes']) expect(entenderSolo(t), t).toBeNull();
});

it('la grilla: primero lo que falta, y los filtros', () => {
  const r = (kg) => ({ id: `r${Math.random()}`, texto: '5 kg de nalga', hecha: !!kg, kg });
  const lista = [
    { id: '1', cliente: 'Listo', repartoId: 'g1', renglones: [r('5')] }, { id: '2', cliente: 'Falta', repartoId: 'g1', renglones: [r('5'), r()] },
    { id: '3', cliente: 'Boleta', boletaId: 'b', renglones: [r('5')] }, { id: '4', cliente: 'Revisar', revision: { estado: 'pendiente' }, renglones: [r('5')] }, { id: '5', cliente: 'No', etiqueta: 'descartado', renglones: [r()] },
  ];
  const repartos = [{ id: 'g1' }];
  expect(pedidosALaVista(lista).map((p) => p.id)).toEqual(['2', '4', '1', '3']);
  expect(pedidosALaVista(lista, { reparto: 'g1', repartos }).map((p) => p.id)).toEqual(['2', '1']);
  expect(pedidosALaVista(lista, { reparto: 'sin', repartos }).map((p) => p.id)).toEqual(['4', '3']);
  expect(pedidosALaVista(lista, { q: 'revis' }).map((p) => p.id)).toEqual(['4']);
  expect(comoVa(lista[1]).texto).toBe('Falta 1 de 2');
});

it('los kilos sin guardar quedan anotados en el celular un día', () => {
  anotarBorrador('p', 'r', '12,5', '', 1000);
  expect(leerBorrador('p', 'r', 2000)).toMatchObject({ texto: '12,5', antes: '' });
  expect(leerBorrador('p', 'r', 1000 + 25 * 3600_000)).toBeNull();
  borrarBorrador('p', 'r');
  expect(leerBorrador('p', 'r', 2000)).toBeNull();
});
