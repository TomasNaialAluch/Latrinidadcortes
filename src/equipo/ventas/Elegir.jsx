import { useState } from 'react';
import { filtrarPorTexto } from 'mireparto-react/src/compartido/operario.js';
import { Pantalla, VerMas } from '../ui';

const DE_A = 8;

/** Elegir uno de una lista larga: buscador y botones grandes. `arriba` y `sinNadie(texto)`: lo que va antes de la lista y cuando no está. */
export default function Elegir({ titulo, pregunta, buscar, items, cargando, error, arriba, sinNadie, volver, alElegir }) {
  const [q, setQ] = useState('');
  const [cuantos, setCuantos] = useState(DE_A);
  const lista = filtrarPorTexto(items, q, (x) => x.nombre);
  return (
    <Pantalla titulo={titulo} alVolver={volver}>
      <h2 className="ce-titulo">{pregunta}</h2>
      {arriba}
      <input type="search" className="ce-buscar" placeholder={buscar} aria-label={buscar} value={q} onChange={(e) => { setQ(e.target.value); setCuantos(DE_A); }} />
      {lista.slice(0, cuantos).map((x) => (
        <button key={x.id} type="button" className="ce-fila" onClick={() => alElegir(x)}><b>{x.nombre}</b></button>
      ))}
      {lista.length === 0 && <p className="ce-texto" role="status">{cargando ? 'Cargando…' : error || (q ? 'No hay ninguno con ese nombre.' : 'No hay nada para elegir.')}</p>}
      {!cargando && sinNadie?.(q.trim())}
      <VerMas quedan={lista.length - cuantos} alVer={() => setCuantos(cuantos + DE_A)} />
    </Pantalla>
  );
}
