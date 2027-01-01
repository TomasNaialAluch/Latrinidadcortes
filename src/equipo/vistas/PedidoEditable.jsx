// Un pedido con un casillero de kilos por renglón. Cada número se guarda solo, al salir del casillero o al tocar Guardar, y
// dice si quedó guardado. Lo que no se pudo guardar queda anotado en el celular y se vuelve a mandar cuando hay señal.
import { useCallback, useEffect, useRef, useState } from 'react';
import { agregarRenglon, kgDe, kgPedidos, leerKg, nombreReparto, pareceRaro, pesarRenglon, pesarRenglones, renglonesDe } from 'mireparto-react/src/compartido/gerente.js';
import { anotarBorrador, borrarBorrador, leerBorrador } from './borradores';
import { comoVa } from './filtroPedidos';
import EnLaTele from './EnLaTele';

const kilos = (n) => `${Number(n).toLocaleString('es-AR', { maximumFractionDigits: 3 })} kg`;
const ESPERA_MS = 2500;
const REINTENTO_MS = 10000;
const MAX_GUARDANDO_MS = 12000;
/** Sin señal la base puede quedar esperando: pasado un rato se avisa. Si al final entra, mejor: guardar dos veces lo mismo no cambia nada. */
const conTope = (promesa) => Promise.race([promesa, new Promise((_, no) => { setTimeout(() => no(new Error('sin respuesta')), MAX_GUARDANDO_MS); })]);

const Casillero = ({ pedidoId, renglon, alEnter }) => {
  const enBase = String(renglon.kg || '');
  const [inicial] = useState(() => leerBorrador(pedidoId, renglon.id));
  const [texto, setTexto] = useState(inicial?.texto ?? enBase);
  const [estado, setEstado] = useState(inicial && inicial.texto !== enBase ? 'escribiendo' : ''); // escribiendo | guardando | guardado | dudoso | sinSenal
  const [aviso, setAviso] = useState('');
  const actual = useRef({ texto, enBase, estado });
  actual.current = { texto, enBase, estado };
  const pide = kgPedidos(renglon.texto);

  // Otra persona cargó el kilo mientras tanto: se ve lo de la base, salvo que acá se esté escribiendo.
  useEffect(() => { if (['', 'guardado'].includes(actual.current.estado)) setTexto(enBase); }, [enBase]);

  const guardar = useCallback(async ({ seguro = false, soloSiEsNormal = false } = {}) => {
    const { texto: t, enBase: antes, estado: e } = actual.current;
    if (e === 'guardando' || t.trim() === antes) { if (t.trim() === antes) { borrarBorrador(pedidoId, renglon.id); setEstado(antes ? 'guardado' : ''); setAviso(''); } return; }
    if (!t.trim()) { if (!soloSiEsNormal) { setTexto(antes); setEstado(antes ? 'guardado' : ''); setAviso(antes ? 'Para borrarlo poné 0.' : ''); borrarBorrador(pedidoId, renglon.id); } return; }
    const { kg, error } = leerKg(t);
    if (error) { if (!soloSiEsNormal) setAviso(error); return; }
    if (!seguro && pareceRaro(kg, pide)) { if (!soloSiEsNormal) { setEstado('dudoso'); setAviso(''); } return; }
    setEstado('guardando'); setAviso('');
    try {
      await conTope(pesarRenglon(pedidoId, renglon.id, kg > 0 ? String(kg).replace('.', ',') : ''));
      // Si mientras se guardaba se siguió escribiendo, falta guardar lo nuevo.
      if (actual.current.texto === t) { borrarBorrador(pedidoId, renglon.id); setEstado('guardado'); } else setEstado('escribiendo');
    } catch (err) {
      console.error('No se guardó el kilo:', err);
      setEstado('sinSenal');
    }
  }, [pedidoId, renglon.id, pide]);

  const escribir = (v) => { setTexto(v); setEstado('escribiendo'); setAviso(''); anotarBorrador(pedidoId, renglon.id, v, enBase); };

  // Guardado solo: al dejar de escribir un rato, al tapar la app, y cuando vuelve la señal.
  useEffect(() => {
    // Un borrador viejo no pisa lo que otra persona cargó después: espera que se toque Guardar.
    const pisa = inicial && inicial.texto === texto && inicial.antes !== enBase;
    if (!['escribiendo', 'sinSenal'].includes(estado) || pisa) return undefined;
    const id = setTimeout(() => guardar({ soloSiEsNormal: estado === 'escribiendo', seguro: estado === 'sinSenal' }), estado === 'sinSenal' ? REINTENTO_MS : ESPERA_MS);
    const yaMismo = () => { if (document.visibilityState === 'hidden') guardar({ soloSiEsNormal: true }); };
    const volvio = () => guardar({ seguro: estado === 'sinSenal', soloSiEsNormal: true });
    document.addEventListener('visibilitychange', yaMismo);
    window.addEventListener('online', volvio);
    return () => { clearTimeout(id); document.removeEventListener('visibilitychange', yaMismo); window.removeEventListener('online', volvio); };
  }, [estado, texto, guardar, inicial, enBase]);

  const otro = inicial && estado === 'escribiendo' && inicial.texto === texto && inicial.antes !== enBase;
  return (
    <div className={`vp-renglon vp-renglon--${estado || (enBase ? 'guardado' : 'falta')}`}>
      <label>
        <span className="vp-renglon__que">{renglon.texto}</span>
        <span className="vp-renglon__kg">
          <input
            inputMode="decimal" autoComplete="off" enterKeyHint="next" value={texto} placeholder="0" aria-label={`Kilos de ${renglon.texto}`}
            onChange={(e) => escribir(e.target.value)} onFocus={(e) => e.target.select()} onBlur={() => { if (estado === 'escribiendo' && !otro) guardar(); }}
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); alEnter(e.target); } }}
          />
          <b>kg</b>
        </span>
      </label>
      {estado === 'escribiendo' && <button type="button" className="vp-boton vp-boton--fuerte" onClick={() => guardar()}>Guardar</button>}
      {otro && <p className="vp-nota">Esto lo habías escrito vos y no llegó a guardarse. Ahora dice {enBase || 'vacío'}.</p>}
      {estado === 'dudoso' && (
        <div className="vp-duda" role="alert">
          <p><b>¿Son {kilos(leerKg(texto).kg)}?</b> Pidió {kilos(pide)}.</p>
          <div className="vp-par">
            <button type="button" className="vp-boton vp-boton--fuerte" onClick={() => guardar({ seguro: true })}>Sí, está bien</button>
            <button type="button" className="vp-boton" onClick={(e) => { setEstado('escribiendo'); e.target.closest('.vp-renglon').querySelector('input').focus(); }}>Corregir</button>
          </div>
        </div>
      )}
      {(aviso || ['guardando', 'guardado', 'sinSenal'].includes(estado)) && (
        <p className={`vp-estado vp-estado--${aviso ? 'mal' : estado}`} role="status">
          {aviso || { guardando: 'Guardando…', guardado: '✔ Guardado', sinSenal: 'Todavía no se guardó: no hay señal. Lo tengo anotado y lo vuelvo a mandar solo.' }[estado]}
        </p>
      )}
    </div>
  );
};

/** Los kilos dictados: se ven puestos, se pueden corregir, y se guardan todos con un toque. */
const Dictados = ({ pedido, propuestos, alCambiar }) => {
  const [estado, setEstado] = useState('');
  const [aviso, setAviso] = useState('');
  const filas = renglonesDe(pedido).filter((r) => propuestos[r.id] !== undefined);
  const guardar = async () => {
    const pesos = filas.map((r) => ({ id: r.id, ...leerKg(propuestos[r.id]) }));
    const mal = pesos.find((p) => p.error || !(p.kg > 0));
    if (mal) { setAviso(mal.error || 'Hay unos kilos en cero.'); return; }
    setEstado('guardando'); setAviso('');
    try {
      await conTope(pesarRenglones(pedido.id, pesos.map((p) => ({ id: p.id, kg: String(p.kg).replace('.', ',') }))));
      pesos.forEach((p) => borrarBorrador(pedido.id, p.id));
      alCambiar(null);
    } catch (e) { console.error(e); setAviso('No se guardó. Fijate si hay señal y probá de nuevo.'); setEstado(''); }
  };
  return (
    <div className="vp-dictados">
      <p><b>Esto es lo que entendí.</b> Todavía no está guardado.</p>
      {filas.map((r) => {
        const raro = pareceRaro(leerKg(propuestos[r.id]).kg, kgPedidos(r.texto));
        return (
          <div key={r.id} className="vp-renglon vp-renglon--escribiendo">
            <label>
              <span className="vp-renglon__que">{r.texto}</span>
              <span className="vp-renglon__kg"><input inputMode="decimal" autoComplete="off" value={propuestos[r.id]} aria-label={`Kilos dictados de ${r.texto}`} onChange={(e) => alCambiar({ ...propuestos, [r.id]: e.target.value })} /><b>kg</b></span>
            </label>
            {kgDe(r) > 0 && <p className="vp-nota">Ya tenía {r.kg} kg: se cambia.</p>}
            {raro && <p className="vp-estado vp-estado--mal">Mirá bien: no se parece a lo que pidió.</p>}
          </div>
        );
      })}
      {aviso && <p className="vp-estado vp-estado--mal" role="alert">{aviso}</p>}
      <button type="button" className="vp-boton vp-boton--fuerte vp-boton--alto" disabled={estado === 'guardando'} onClick={guardar}>{estado === 'guardando' ? 'Guardando…' : 'Guardar estos kilos'}</button>
      <button type="button" className="vp-boton" disabled={estado === 'guardando'} onClick={() => alCambiar(null)}>No guardar</button>
    </div>
  );
};

const PedidoEditable = ({ pedido, repartos = [], propuestos, alCambiarPropuestos, alVolver, alSiguiente }) => {
  const [nuevo, setNuevo] = useState(null);
  const [aviso, setAviso] = useState('');
  const [sumando, setSumando] = useState(false);
  const caja = useRef(null);
  const reparto = nombreReparto(repartos.find((r) => r.id === pedido.repartoId));
  const va = comoVa(pedido);
  const cerrado = va.clave === 'boleta';
  const dictados = propuestos && !cerrado ? propuestos : null;
  const filas = renglonesDe(pedido).filter((r) => !dictados || dictados[r.id] === undefined);
  // "Siguiente" del teclado pasa al casillero que sigue; en el último, lo cierra. Al salir del casillero se guarda.
  const pasar = (input) => {
    const todos = [...caja.current.querySelectorAll('.vp-filas input')];
    const sigue = todos[todos.indexOf(input) + 1];
    if (sigue) sigue.focus(); else input.blur();
  };
  const sumar = async () => {
    if (!nuevo.trim() || sumando) return;
    setSumando(true); setAviso('');
    try { await conTope(agregarRenglon(pedido.id, nuevo)); setNuevo(null); } catch { setAviso('No se agregó. Fijate si hay señal y probá de nuevo.'); } finally { setSumando(false); }
  };
  return (
    <section className="vp-pedido" ref={caja} aria-label={`Pedido de ${pedido.cliente}`}>
      {alVolver && <button type="button" className="vp-boton vp-volver" onClick={alVolver}>‹ Volver a los pedidos</button>}
      <h3 className="vp-pedido__cliente">{pedido.cliente}</h3>
      <p className="vp-pedido__datos">{[reparto || 'Sin reparto', va.texto].join(' · ')}</p>
      {pedido.notas && <p className="vp-nota">{pedido.notas}</p>}
      {dictados && <Dictados pedido={pedido} propuestos={dictados} alCambiar={alCambiarPropuestos} />}
      <div className="vp-filas">
        {filas.map((r) => (cerrado
          ? <div key={r.id} className="vp-renglon vp-renglon--guardado"><span className="vp-renglon__que">{r.texto}</span><b>{r.kg ? `${r.kg} kg` : 'Sin pesar'}</b></div>
          : <Casillero key={r.id} pedidoId={pedido.id} renglon={r} alEnter={pasar} />))}
      </div>
      {cerrado && <p className="vp-nota">Los kilos ya no se cambian desde acá.</p>}
      {!cerrado && nuevo === null && <button type="button" className="vp-boton" onClick={() => setNuevo('')}>Agregar un producto</button>}
      {nuevo !== null && (
        <form className="vp-nuevo" onSubmit={(e) => { e.preventDefault(); sumar(); }}>
          <label>¿Qué más lleva?<input value={nuevo} autoFocus placeholder="5 kg de asado" onChange={(e) => setNuevo(e.target.value)} /></label>
          <div className="vp-par">
            <button type="submit" className="vp-boton vp-boton--fuerte" disabled={!nuevo.trim() || sumando}>{sumando ? 'Guardando…' : 'Agregar'}</button>
            <button type="button" className="vp-boton" onClick={() => setNuevo(null)}>Cancelar</button>
          </div>
        </form>
      )}
      {aviso && <p className="vp-estado vp-estado--mal" role="alert">{aviso}</p>}
      <EnLaTele que={{ mostrar: 'pedidos', fecha: pedido.fecha, pedidosIds: [pedido.id] }} texto="Mostrarlo en la tele" />
      {alSiguiente && <button type="button" className="vp-boton vp-boton--fuerte vp-boton--alto" onClick={alSiguiente}>Siguiente pedido ›</button>}
    </section>
  );
};

export default PedidoEditable;
