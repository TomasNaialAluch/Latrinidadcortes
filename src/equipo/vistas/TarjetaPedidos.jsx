// Los pedidos dictados juntos: se ve qué se entendió, se corrige tocando, se eligen y van a un reparto. Recién ahí se guardan.
import { useState } from 'react';
import { guardarPedidosJuntos, nombreReparto, proximoNumero, useRepartosPedidos } from 'mireparto-react/src/compartido/gerente.js';
import { cambiarPedido, elegidos, marcarGuardados, porGuardar, queFalta } from './pedidosDictados';
import { nombreDia } from './VistaPedidos';
import './vistas.css';

const DE_A = 12;

const Corregir = ({ pedido, alCambiar, alListo }) => (
  <div className="vp-corregir">
    <label>Cliente<input value={pedido.cliente} onChange={(e) => alCambiar({ cliente: e.target.value, clienteId: null, sinFicha: true, opciones: undefined })} /></label>
    {pedido.renglones.map((r, i) => (
      <div key={i} className="vp-corregir__fila">
        <input value={r} autoFocus={r === ''} placeholder="5 kg de asado" aria-label={`Producto ${i + 1}`} onChange={(e) => alCambiar({ renglones: pedido.renglones.map((x, k) => (k === i ? e.target.value : x)) })} />
        <button type="button" className="vp-boton" aria-label={`Sacar ${r || 'este producto'}`} onClick={() => alCambiar({ renglones: pedido.renglones.filter((_, k) => k !== i) })}>Sacar</button>
      </div>
    ))}
    <button type="button" className="vp-boton" onClick={() => alCambiar({ renglones: [...pedido.renglones, ''] })}>Agregar un producto</button>
    <button type="button" className="vp-boton vp-boton--fuerte" onClick={() => { alCambiar({ renglones: pedido.renglones.filter((r) => r.trim()) }); alListo(); }}>Listo</button>
  </div>
);

const TarjetaPedidos = ({ accion, alCambiar, alVerPedidos }) => {
  const { datos, estado } = accion;
  const { repartos } = useRepartosPedidos(datos.fecha);
  const [corrigiendo, setCorrigiendo] = useState(null);
  const [cuantos, setCuantos] = useState(DE_A);
  const guardando = estado === 'trabajando';
  const viva = ['pendiente', 'error', 'trabajando'].includes(estado);
  const quedan = porGuardar(datos);
  const van = elegidos(datos);
  const falta = queFalta(datos);
  const nuevo = `Reparto ${proximoNumero(repartos)}${datos.descripcion ? ` · ${datos.descripcion}` : ''}`;
  const destinos = [...repartos.map((r) => [r.id, nombreReparto(r)]), ['nuevo', `${nuevo} (nuevo)`], ['ninguno', 'Sin reparto todavía']];
  const poner = (d) => alCambiar(accion.id, { datos: d });
  const tocar = (clave, cambios) => poner(cambiarPedido(datos, clave, cambios));

  const guardar = async () => {
    alCambiar(accion.id, { estado: 'trabajando', error: null });
    try {
      const reparto = datos.destino === 'ninguno' ? null : datos.destino === 'nuevo' ? { nuevo: `celu-${accion.id}-r${datos.tanda || 1}`, descripcion: datos.descripcion } : { id: datos.destino };
      const r = await guardarPedidosJuntos(datos.fecha, van.map((p) => ({ ...p, id: p.clave })), reparto);
      const nombre = !reparto ? '' : reparto.nuevo ? `Reparto ${r.numero}${datos.descripcion ? ` · ${datos.descripcion}` : ''}` : nombreReparto(repartos.find((x) => x.id === reparto.id)) || `Reparto ${r.numero}`;
      const despues = marcarGuardados(datos, van.map((p) => p.clave), nombre);
      alCambiar(accion.id, { datos: despues, estado: porGuardar(despues).length ? 'pendiente' : 'ejecutada' });
    } catch (e) {
      console.error(e);
      alCambiar(accion.id, { estado: 'error', error: /unavailable|offline|network/i.test(`${e.code} ${e.message}`) ? 'No hay señal. Los pedidos siguen acá: probá de nuevo en un rato.' : e.message });
    }
  };

  const guardados = Object.entries(Object.groupBy ? Object.groupBy(datos.pedidos.filter((p) => p.guardado), (p) => p.reparto)
    : datos.pedidos.filter((p) => p.guardado).reduce((g, p) => ({ ...g, [p.reparto]: [...(g[p.reparto] || []), p] }), {}));
  const todos = quedan.length > 0 && quedan.every((p) => p.elegido);

  return (
    <div className="vp">
      <div className="vp-cab">{viva ? 'Pedidos para guardar' : accion.juntada && !guardados.length ? 'Pasaron a la lista de abajo' : estado === 'cancelada' ? 'No se guardaron' : 'Pedidos guardados'}<span>Para {nombreDia(datos.fecha)}</span></div>
      {(viva || guardados.length > 0) && <div className="vp-cuerpo">
        {guardados.map(([reparto, lista]) => (
          <p key={reparto} className="vp-estado vp-estado--guardado">✔ {reparto || 'Sin reparto'}: {lista.map((p) => p.cliente).join(', ')}</p>
        ))}
        {viva && (
          <>
            {quedan.length > 1 && <button type="button" className="vp-boton" disabled={guardando} onClick={() => poner({ ...datos, pedidos: datos.pedidos.map((p) => (p.guardado ? p : { ...p, elegido: !todos })) })}>{todos ? 'Sacar todos' : 'Elegir todos'}</button>}
            {quedan.slice(0, cuantos).map((p) => (
              <div key={p.clave} className={`vp-dicho${p.elegido ? ' vp-dicho--si' : ''}`}>
                {corrigiendo === p.clave ? <Corregir pedido={p} alCambiar={(c) => tocar(p.clave, c)} alListo={() => setCorrigiendo(null)} /> : (
                  <>
                    <button type="button" className="vp-dicho__tocar" role="checkbox" aria-checked={p.elegido} disabled={guardando} onClick={() => tocar(p.clave, { elegido: !p.elegido })}>
                      <span className="vp-tilde" aria-hidden="true">{p.elegido ? '✔' : ''}</span>
                      <span><strong>{p.cliente}</strong>{p.renglones.map((r, i) => <span key={i} className="vp-dicho__renglon">{r}</span>)}{p.notas && <span className="vp-nota">{p.notas}</span>}</span>
                    </button>
                    {p.opciones && (
                      <div className="vp-duda"><p><b>¿Quién es “{p.cliente}”?</b></p>
                        {p.opciones.map((o) => <button key={o.id} type="button" className="vp-boton" onClick={() => tocar(p.clave, { cliente: o.nombre, clienteId: o.id, opciones: undefined })}>{o.nombre}</button>)}
                        <button type="button" className="vp-boton" onClick={() => tocar(p.clave, { sinFicha: true, opciones: undefined })}>Otro: anotar “{p.cliente}”</button>
                      </div>
                    )}
                    {p.sinFicha && <p className="vp-nota">No está en tus clientes. Se anota con ese nombre.</p>}
                    {p.yaTiene && <p className="vp-nota">Ojo: ya tiene un pedido ese día. Este se suma aparte.</p>}
                    <button type="button" className="vp-boton" disabled={guardando} onClick={() => setCorrigiendo(p.clave)}>Corregir</button>
                  </>
                )}
              </div>
            ))}
            {quedan.length > cuantos && <button type="button" className="vp-boton" onClick={() => setCuantos(cuantos + DE_A)}>Ver más (quedan {quedan.length - cuantos})</button>}
            <div className="vp-destino" role="radiogroup" aria-label="¿A qué reparto van?">
              <p><b>¿A qué reparto van?</b></p>
              {destinos.map(([id, n]) => <button key={id} type="button" role="radio" aria-checked={datos.destino === id} className="vp-chip" disabled={guardando} onClick={() => poner({ ...datos, destino: id })}>{n}</button>)}
            </div>
            {estado === 'error' && <p className="vp-estado vp-estado--mal" role="alert">{accion.error}</p>}
            {falta && <p className="vp-nota">{falta}</p>}
            <button type="button" className="vp-boton vp-boton--fuerte vp-boton--alto" disabled={!!falta || guardando || !!corrigiendo} onClick={guardar}>
              {guardando ? 'Guardando…' : `Guardar ${van.length === 1 ? '1 pedido' : `${van.length} pedidos`}${{ nuevo: ` en Reparto ${proximoNumero(repartos)}`, ninguno: '', '': '' }[datos.destino] ?? ` en Reparto ${repartos.find((r) => r.id === datos.destino)?.numero || ''}`}`}
            </button>
            <button type="button" className="vp-boton" disabled={guardando} onClick={() => alCambiar(accion.id, { estado: guardados.length ? 'ejecutada' : 'cancelada' })}>{guardados.length ? 'No guardar los que quedan' : 'No guardar'}</button>
          </>
        )}
        {!viva && guardados.length > 0 && alVerPedidos && <button type="button" className="vp-boton vp-boton--fuerte" onClick={() => alVerPedidos(datos.fecha)}>Ver los pedidos y cargar kilos</button>}
      </div>}
    </div>
  );
};
export default TarjetaPedidos;
