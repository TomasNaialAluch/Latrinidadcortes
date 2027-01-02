// Desde qué celulares y compus entró una persona, y cerrarle la app ahí. Se pide recién al abrirla, de a 10.
import { useEffect, useRef, useState } from 'react';
import { cerrarAparato, esteAparato, listarAparatos } from 'mireparto-react/src/compartido/gerente.js';
import { haceCuanto } from 'mireparto-react/src/compartido/ventas.js';
import { Boton, Dos, Pantalla } from '../ui';

export default function Aparatos({ persona, nombre, volver }) {
  const [estado, setEstado] = useState('abierto');
  const [q, setQ] = useState('');
  const [items, setItems] = useState(null);
  const [siguiente, setSiguiente] = useState(null);
  const [cerrando, setCerrando] = useState(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState('');
  const pedido = useRef(0);

  const traer = async (cursor = null) => {
    pedido.current += 1;
    const este = pedido.current;
    setError('');
    try {
      const r = await listarAparatos({ mail: persona.id, estado, q, cursor });
      if (este !== pedido.current) return;
      setItems((antes) => (cursor ? [...(antes || []), ...r.items] : r.items)); setSiguiente(r.siguiente);
    } catch (e) { console.error(e); if (este === pedido.current) setError('No se pudo cargar. Fijate si hay señal.'); }
  };
  useEffect(() => { const t = setTimeout(traer, q ? 350 : 0); return () => clearTimeout(t); }, [estado, q]); // eslint-disable-line react-hooks/exhaustive-deps
  const filtrar = (fn) => { fn(); setItems(null); setSiguiente(null); };
  const cerrar = async () => {
    setTrabajando(true); setError('');
    try { await cerrarAparato({ id: cerrando.id }); setCerrando(null); await traer(); } catch (e) { console.error(e); setError('No se pudo cerrar. Probá de nuevo.'); } finally { setTrabajando(false); }
  };
  const mal = error && <div className="ce-aviso mal" role="alert">{error}</div>;

  if (cerrando) {
    return (
      <Pantalla titulo="Cerrarle la app" alVolver={() => setCerrando(null)}>
        <h2 className="ce-titulo">¿Cerrarle la app a {nombre} en {cerrando.aparato}?</h2>
        {mal}
        <p className="ce-texto">Con la clave puede volver a entrar. Si no sabés quién fue, cambiale también la clave.</p>
        <Boton clase="fuerte" disabled={trabajando} onClick={cerrar}>{trabajando ? 'Cerrando…' : 'Sí, cerrarla'}</Boton>
        <Boton disabled={trabajando} onClick={() => setCerrando(null)}>No, dejarla</Boton>
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Desde dónde entra" alVolver={volver}>
      <h2 className="ce-titulo">{nombre}</h2>
      {mal}
      <Dos valor={estado} alElegir={(v) => filtrar(() => setEstado(v))} opciones={[['abierto', 'Puede usar'], ['cerrado', 'Cerrados']]} />
      {(siguiente || q || items?.length > 8) && <input type="search" className="ce-buscar" placeholder="Buscar aparato o zona" aria-label="Buscar aparato o zona" value={q} onChange={(e) => { const v = e.target.value; filtrar(() => setQ(v)); }} />}
      {items?.map((a) => (
        <div key={a.id} className="ce-tarjeta">
          <b>{a.aparato}</b>
          <span>{a.lugar || 'Zona sin datos'}</span>
          <span>La última vez, {haceCuanto(a.ultima)}</span>
          {a.id === esteAparato() && <span className="bien">Es este aparato</span>}
          {a.estado !== 'cerrado' && a.id !== esteAparato() && <Boton clase="chico" onClick={() => setCerrando(a)}>Cerrarle la app acá</Boton>}
        </div>
      ))}
      {!items?.length && !error && <p className="ce-texto">{!items ? 'Cargando…' : q ? 'No hay ninguno con ese nombre.' : estado === 'cerrado' ? 'No hay ninguno cerrado.' : 'Todavía no entró.'}</p>}
      {siguiente && <Boton clase="chico" onClick={() => traer(siguiente)}>Ver más</Boton>}
    </Pantalla>
  );
}
