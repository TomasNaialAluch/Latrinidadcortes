// La app de gerentes: lo que mandó el operario para aprobar, y los kilos que fue cargando hoy.
import { useState } from 'react';
import { aMillis, eliminarPedido, filtrarPorTexto, haceCuanto, kilosDe } from 'mireparto-react/src/compartido/ventas.js';
import { Boton, Dos, Pantalla, VerMas } from '../ui';
import RevisarVenta from './RevisarVenta';
import { cuantos, kilos, nombreCliente } from './textos';

const DE_A = 8;

/** `datos`: lo que devuelve useVentasOperario. `borradores`: [valor, poner] con lo corregido de cada venta, para no perderlo al salir. */
export default function VentasGerente({ datos, borradores, alVerKilos, paso, ir, cambiar, volver }) {
  const { ventas, cargas, loading, error } = datos;
  const ver = paso.ver === 'kilos' ? 'kilos' : 'ventas';
  const [q, setQ] = useState('');
  const [hasta, setHasta] = useState(DE_A);
  const [soloRaros, setSoloRaros] = useState(false);
  const [borrar, setBorrar] = useState(false);
  const [aviso, setAviso] = useState('');
  const [aprobada, setAprobada] = useState(null);
  const elegir = (v) => { cambiar({ ver: v }); setQ(''); setHasta(DE_A); if (v === 'kilos') alVerKilos(); };

  const venta = ventas.find((v) => v.id === paso.venta);
  if (paso.venta && (venta || aprobada?.venta.id === paso.venta)) {
    if (borrar) {
      const si = async () => {
        try { await eliminarPedido(venta.id); setBorrar(false); cambiar({ ver: 'ventas' }); } catch (e) { console.error(e); setAviso('No se borró. Probá de nuevo.'); }
      };
      return (
        <Pantalla titulo="Borrar la venta" alVolver={() => setBorrar(false)}>
          <h2 className="ce-titulo">¿Borrar la venta de {nombreCliente(venta?.cliente)}?</h2>
          <p className="ce-texto">No se puede deshacer.</p>
          {aviso && <div className="ce-aviso mal" role="alert">{aviso}</div>}
          <Boton clase="fuerte" onClick={() => setBorrar(false)}>No, dejarla</Boton>
          <Boton onClick={si}>Sí, borrarla</Boton>
        </Pantalla>
      );
    }
    return <RevisarVenta key={paso.venta} venta={venta || aprobada.venta} aprobada={aprobada?.venta.id === paso.venta ? aprobada : null} alAprobar={setAprobada} borradores={borradores}
      alBorrar={() => { setAviso(''); setBorrar(true); }} paso={paso} ir={ir} cambiar={cambiar} volver={volver} />;
  }
  if (paso.venta && !loading) {
    return (
      <Pantalla titulo="Venta" alVolver={volver}>
        <h2 className="ce-titulo">Esta venta ya no está para revisar.</h2>
        <p className="ce-texto">La aprobó o la borró otra persona.</p>
        <Boton clase="fuerte" onClick={() => cambiar({ ver: 'ventas' })}>Ver las que faltan</Boton>
      </Pantalla>
    );
  }

  const base = ver === 'ventas' ? ventas : soloRaros ? cargas.filter((c) => c.raros) : cargas;
  const lista = filtrarPorTexto(base, q, (x) => `${x.cliente} ${x.nombre || x.revision?.nombre || ''}`);
  const raros = cargas.filter((c) => c.raros).length;
  return (
    <Pantalla titulo="Lo del operario" alVolver={volver}>
      <Dos valor={ver} alElegir={elegir} opciones={[['ventas', `Ventas ${ventas.length}`], ['kilos', `Kilos de hoy ${cargas.length}`]]} />
      {(base.length > DE_A || q) && <input type="search" className="ce-buscar" placeholder="Buscar cliente" aria-label="Buscar cliente" value={q} onChange={(e) => { setQ(e.target.value); setHasta(DE_A); }} />}
      {ver === 'kilos' && (raros > 0 || soloRaros) && <Dos valor={soloRaros} alElegir={(v) => { setSoloRaros(v); setHasta(DE_A); }} opciones={[[false, 'Todos'], [true, `Para mirar ${raros}`]]} />}
      {error && <div className="ce-aviso mal" role="alert">No se pudo cargar. Fijate si hay señal.</div>}
      {ver === 'ventas' && lista.slice(0, hasta).map((v) => (
        <button key={v.id} type="button" className="ce-fila" onClick={() => ir({ ver: 'ventas', venta: v.id })}>
          <b>{nombreCliente(v.cliente)}</b>
          <span>{cuantos(v.renglones.length, 'producto', 'productos')}, {kilos(kilosDe(v))}</span>
          <span>{v.revision.nombre || 'El operario'}, {haceCuanto(aMillis(v.revision.en))}</span>
          <span className="falta">Falta aprobar</span>
        </button>
      ))}
      {ver === 'kilos' && lista.slice(0, hasta).map((c) => (
        <div key={c.id} className="ce-tarjeta">
          <b>{nombreCliente(c.cliente)}</b>
          <span>{c.nombre || 'El operario'}, {haceCuanto(c.momento)}</span>
          <ul>{c.pesos.map((p) => (
            <li key={p.id}>{p.texto}: <strong>{p.kg ? `${p.kg} kg` : 'borró los kilos'}</strong>
              {p.raro && <small className="falta">No coincide con lo que pidió</small>}
              {p.antes && <small>Antes decía {p.antes} kg</small>}
            </li>
          ))}</ul>
        </div>
      ))}
      {!lista.length && !error && <p className="ce-texto">{loading ? 'Cargando…' : q ? 'No hay ninguno con ese nombre.' : ver === 'ventas' ? 'No hay ventas para aprobar.' : 'Hoy todavía no cargaron kilos.'}</p>}
      <VerMas quedan={lista.length - hasta} alVer={() => setHasta(hasta + DE_A)} />
    </Pantalla>
  );
}
