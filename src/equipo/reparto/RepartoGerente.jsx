// La app de gerentes: cómo va el reparto de hoy. Lo que informó el chofer, lo más nuevo arriba, y por dónde va.
import { useEffect, useState } from 'react';
import { enlaceMapa, estadoUbicacion, nombreReparto, useUbicacionReparto } from 'mireparto-react/src/compartido/reparto.js';
import { filtrarPorTexto, haceCuanto } from 'mireparto-react/src/compartido/ventas.js';
import { Dos, Pantalla, VerMas } from '../ui';
import { plata } from '../ventas/textos';

const DE_A = 8;

function Camioneta({ reparto, varios }) {
  const ubi = useUbicacionReparto(reparto.id);
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((n) => n + 1), 30000); return () => clearInterval(t); }, []); // "hace X min" se renueva solo
  const e = estadoUbicacion(ubi);
  return (
    <>
      <p className="ce-texto">{varios ? nombreReparto(reparto) : 'La camioneta'}: <b>{e.texto.toLowerCase()}</b></p>
      {ubi && <a className="ce-boton" href={enlaceMapa(ubi)} target="_blank" rel="noreferrer">Ver dónde está</a>}
    </>
  );
}

export default function RepartoGerente({ datos, alVer, volver }) {
  const { repartos, novedades, resumen, loading, error } = datos;
  const [ver, setVer] = useState('todos');
  const [q, setQ] = useState('');
  const [hasta, setHasta] = useState(DE_A);
  const ultimo = novedades[0]?.momento;
  useEffect(() => { alVer(); }, [ultimo]); // eslint-disable-line react-hooks/exhaustive-deps
  const faltan = novedades.filter((n) => n.tipo === 'falta');
  const base = ver === 'faltan' ? faltan : novedades;
  const lista = filtrarPorTexto(base, q, (n) => n.cliente);
  return (
    <Pantalla titulo="El reparto" alVolver={volver}>
      {error && <div className="ce-aviso mal" role="alert">No se pudo cargar. Fijate si hay señal.</div>}
      {resumen.total > 0 && (
        <div className="ce-tarjeta">
          <b>{resumen.entregados} de {resumen.total} entregados</b>
          <span>Efectivo que tiene que traer: {plata(resumen.efectivo)}</span>
          {resumen.falta > 0 && <span>Quedaron debiendo: {plata(resumen.falta)}</span>}
        </div>
      )}
      {repartos.map((r) => <Camioneta key={r.id} reparto={r} varios={repartos.length > 1} />)}
      {novedades.length > 0 && <Dos valor={ver} alElegir={(v) => { setVer(v); setHasta(DE_A); }} opciones={[['todos', `Todos ${novedades.length}`], ['faltan', `Para mirar ${faltan.length}`]]} />}
      {(base.length > DE_A || q) && <input type="search" className="ce-buscar" placeholder="Buscar cliente" aria-label="Buscar cliente" value={q} onChange={(e) => { setQ(e.target.value); setHasta(DE_A); }} />}
      {lista.slice(0, hasta).map((n) => (
        <div key={n.id} className="ce-tarjeta">
          <b>{n.cliente}</b>
          <span className={{ bien: 'bien', falta: 'falta' }[n.tipo]}>{n.texto}, {haceCuanto(n.momento)}</span>
          {n.detalle && <span>{n.detalle}</span>}
        </div>
      ))}
      {!lista.length && !error && <p className="ce-texto">{loading ? 'Cargando…' : q ? 'No hay ninguno con ese nombre.' : !repartos.length ? 'Hoy todavía no hay reparto.' : ver === 'faltan' ? 'No hay nada para mirar.' : 'El chofer todavía no informó nada.'}</p>}
      <VerMas quedan={lista.length - hasta} alVer={() => setHasta(hasta + DE_A)} />
    </Pantalla>
  );
}
