// La grilla (o lista) de pedidos de un día, en vivo: se toca uno y se le cargan los kilos; se eligen varios y van a un reparto.
import { useEffect, useRef, useState } from 'react';
import { asignarPedidosAReparto, getLocalDateString, nombreReparto, proximoNumero, renglonesDe, sumarDias, usePedidos, useRepartosPedidos } from 'mireparto-react/src/compartido/gerente.js';
import { comoVa, pedidosALaVista } from './filtroPedidos';
import EnLaTele from './EnLaTele';
import PedidoEditable from './PedidoEditable';
import './vistas.css';

const DE_A = 12;
const CON_BUSCADOR = 9;
export const nombreDia = (fecha, hoy = getLocalDateString()) => (fecha === hoy ? 'hoy' : fecha === sumarDias(hoy, 1) ? 'mañana'
  : new Date(`${fecha}T12:00:00`).toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'numeric' }));

const EnVivo = ({ vista, alCambiar }) => {
  const { fecha, forma = 'grilla', pedidosIds = [], propuestos } = vista;
  const { pedidos, loading, error } = usePedidos(fecha);
  const { repartos, crearReparto } = useRepartosPedidos(fecha);
  const [q, setQ] = useState('');
  const [cuantos, setCuantos] = useState(DE_A);
  const [elegidos, setElegidos] = useState(null); // null: no se está eligiendo
  const [moviendo, setMoviendo] = useState(false);
  const [aviso, setAviso] = useState(null);
  const hoy = getLocalDateString();

  // "Reparto 2" dicho sin la IA llega como número: el id se sabe recién al leer los repartos.
  const reparto = vista.repartoId || repartos.find((r) => r.numero === vista.repartoNumero)?.id || (vista.repartoNumero ? 'no-esta' : '');
  const filtrar = (id) => { alCambiar({ repartoId: id, repartoNumero: null, pedidosIds: [] }); setCuantos(DE_A); setElegidos(null); setAviso(null); };
  const lista = pedidosALaVista(pedidos, { ids: pedidosIds, reparto, repartos, q });
  const todos = pedidosALaVista(pedidos, { ids: pedidosIds, reparto, repartos });
  const abierto = pedidos.find((p) => p.id === (vista.abierto || (pedidosIds.length === 1 && pedidosIds[0])));
  const faltan = lista.filter((p) => comoVa(p).clave === 'falta');

  if (error) return <p className="vp-estado vp-estado--mal" role="alert">No pude traer los pedidos. Fijate si hay señal.</p>;
  if (loading) return <p className="vp-nota" role="status">Trayendo los pedidos…</p>;
  if (abierto) {
    const resto = faltan.filter((p) => p.id !== abierto.id);
    const desde = faltan.findIndex((p) => p.id === abierto.id);
    const sigue = faltan[desde + 1] || resto[0];
    return (
      <PedidoEditable
        key={abierto.id} pedido={abierto} repartos={repartos}
        propuestos={propuestos} alCambiarPropuestos={(p) => alCambiar({ propuestos: p })}
        alVolver={() => alCambiar({ abierto: null, abiertoDe: null, pedidosIds: [], propuestos: null })}
        alSiguiente={sigue && sigue.id !== abierto.id && !propuestos ? () => alCambiar({ abierto: sigue.id, abiertoDe: sigue.cliente }) : null}
      />
    );
  }

  const tocar = (p) => {
    if (!elegidos) { alCambiar({ abierto: p.id, abiertoDe: p.cliente }); return; }
    setElegidos(elegidos.includes(p.id) ? elegidos.filter((x) => x !== p.id) : [...elegidos, p.id]);
  };
  const mover = async (destino) => {
    setMoviendo(true); setAviso(null);
    try {
      const nuevo = destino === 'nuevo' ? proximoNumero(repartos) : null;
      const id = destino === 'nuevo' ? await crearReparto() : destino || null;
      await asignarPedidosAReparto(elegidos, id);
      const a = nuevo ? `Reparto ${nuevo}` : nombreReparto(repartos.find((r) => r.id === id));
      const n = elegidos.length;
      setAviso({ ok: true, texto: `✔ ${n === 1 ? '1 pedido pasó' : `${n} pedidos pasaron`} a ${a || 'quedar sin reparto'}` });
      setElegidos(null);
    } catch (e) { console.error(e); setAviso({ texto: 'No se pudo. Fijate si hay señal y probá de nuevo.' }); } finally { setMoviendo(false); }
  };
  const estanTodos = elegidos && lista.length > 0 && lista.every((p) => elegidos.includes(p.id));

  return (
    <>
      <div className="vp-filtros">
        <div className="vp-par vp-par--dia">
          {[hoy, sumarDias(hoy, 1)].map((d) => <button key={d} type="button" className="vp-chip" aria-pressed={fecha === d} onClick={() => { if (d !== fecha) { alCambiar({ fecha: d, repartoId: null, repartoNumero: null, pedidosIds: [] }); setElegidos(null); setAviso(null); } }}>{d === hoy ? 'Hoy' : 'Mañana'}</button>)}
          <button type="button" className="vp-chip vp-chip--forma" aria-label={forma === 'lista' ? 'Ver en grilla' : 'Ver en lista'} onClick={() => alCambiar({ forma: forma === 'lista' ? 'grilla' : 'lista' })}>{forma === 'lista' ? 'Grilla' : 'Lista'}</button>
        </div>
        {(repartos.length > 0 || !!reparto) && (
          <select aria-label="Qué pedidos" value={pedidosIds.length ? 'algunos' : reparto} onChange={(e) => filtrar(e.target.value)}>
              <option value="">Todos los repartos</option>
              {pedidosIds.length > 0 && <option value="algunos" disabled>Los que pediste</option>}
              {reparto === 'no-esta' && <option value="no-esta" disabled>Reparto {vista.repartoNumero}</option>}
              {repartos.map((r) => <option key={r.id} value={r.id}>{nombreReparto(r)}</option>)}
              <option value="sin">Sin reparto</option>
          </select>
        )}
        {todos.length >= CON_BUSCADOR && <input type="search" className="vp-buscar" value={q} placeholder="Buscar cliente o corte" aria-label="Buscar cliente o corte" onChange={(e) => { setQ(e.target.value); setCuantos(DE_A); }} />}
      </div>

      <p className="vp-resumen">{lista.length === 1 ? '1 pedido' : `${lista.length} pedidos`}{lista.length > 0 && ` · ${faltan.length ? `${faltan.length} sin terminar` : 'todo listo'}`}</p>
      {reparto === 'no-esta' && <p className="vp-nota">No hay un Reparto {vista.repartoNumero} ese día.</p>}
      {elegidos && lista.length > 0 && <button type="button" className="vp-boton" onClick={() => setElegidos(estanTodos ? [] : lista.map((p) => p.id))}>{estanTodos ? 'Sacar todos' : 'Elegir todos'}</button>}

      <div className={`vp-${forma}`}>
        {lista.slice(0, cuantos).map((p) => {
          const va = comoVa(p);
          const si = elegidos?.includes(p.id);
          return (
            <button key={p.id} type="button" className={`vp-cuadro vp-cuadro--${va.clave}${si ? ' vp-cuadro--si' : ''}`} aria-pressed={elegidos ? si : undefined} onClick={() => tocar(p)}>
              <strong>{elegidos && <span className="vp-tilde" aria-hidden="true">{si ? '✔' : ''}</span>}{p.cliente}</strong>
              {forma === 'lista' && renglonesDe(p).map((r) => <span key={r.id} className="vp-cuadro__renglon">{r.texto}{r.kg ? <b> → {r.kg} kg</b> : ''}</span>)}
              <span className="vp-cuadro__va">{va.texto}</span>
            </button>
          );
        })}
      </div>
      {lista.length > cuantos && <button type="button" className="vp-boton" onClick={() => setCuantos(cuantos + DE_A)}>Ver más (quedan {lista.length - cuantos})</button>}
      {aviso && <p className={`vp-estado vp-estado--${aviso.ok ? 'guardado' : 'mal'}`} role="status">{aviso.texto}</p>}

      {elegidos ? (
        <div className="vp-mover">
          <p><b>{elegidos.length === 0 ? 'Tocá los pedidos' : elegidos.length === 1 ? '1 elegido' : `${elegidos.length} elegidos`}</b>{elegidos.length > 0 && '. ¿A dónde van?'}</p>
          {elegidos.length > 0 && [...repartos.map((r) => [r.id, nombreReparto(r)]), ['nuevo', `Reparto ${proximoNumero(repartos)} (nuevo)`], ['', 'Sin reparto']]
            .map(([id, n]) => <button key={id} type="button" className="vp-boton vp-boton--fuerte" disabled={moviendo} onClick={() => mover(id)}>{n}</button>)}
          <button type="button" className="vp-boton" disabled={moviendo} onClick={() => setElegidos(null)}>Cancelar</button>
        </div>
      ) : lista.length > 0 && (
        <>
          <button type="button" className="vp-boton" onClick={() => { setElegidos([]); setAviso(null); }}>Pasar pedidos a un reparto</button>
          <EnLaTele que={{ mostrar: 'pedidos', fecha, repartoId: ['sin', 'no-esta', ''].includes(reparto) ? null : reparto, pedidosIds: reparto === 'sin' ? lista.slice(0, 30).map((p) => p.id) : pedidosIds }} />
        </>
      )}
    </>
  );
};

/** `viva`: es la última de la charla y se está mirando. Las de más arriba no siguen leyendo la base: se abren si se tocan. */
const VistaPedidos = ({ accion, viva, alCambiar }) => {
  const [abrir, setAbrir] = useState(false);
  const caja = useRef(null);
  const antes = useRef(accion.abierto);
  // Al abrir un pedido, pasar al siguiente o volver, se empieza a leer desde arriba.
  useEffect(() => { if (antes.current !== accion.abierto) { antes.current = accion.abierto; caja.current?.scrollIntoView({ block: 'start' }); } }, [accion.abierto]);
  return (
    <div className="vp" ref={caja}>
      <div className="vp-cab">Pedidos de {nombreDia(accion.fecha)}</div>
      <div className="vp-cuerpo">
        {viva || abrir ? <EnVivo vista={accion} alCambiar={(c) => alCambiar(accion.id, c)} /> : <button type="button" className="vp-boton" onClick={() => setAbrir(true)}>Volver a ver estos pedidos</button>}
      </div>
    </div>
  );
};
export default VistaPedidos;
