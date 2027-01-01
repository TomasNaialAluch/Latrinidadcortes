// Pantalla del chofer. Pensada para el celular y para gente poco acostumbrada a la tecnología: una pregunta por pantalla.
// Lista de clientes → cliente (llegar, entregar) → ¿te pagó? → ¿cómo te pagó? → vuelve a la lista.
// La usan la página (/equipo) y la app instalada (app-chofer/), que le pasa en `app` lo que solo ella puede hacer.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Boton, Dos, Numero, Pantalla, VerMas } from './ui';
import { usePaso } from './usePaso';
import { useFirebase } from 'mireparto-react/src/compartido/sesion.js';
import {
  usePedidos, useRepartosPedidos, useCompartirUbicacion, useParadasDelDia, anularCobro, informarCobro, informarEntrega, informarVisita, getLocalDateString, linkDesdeAca, revisarCercania, nombreReparto, filtrarPorTexto, NOMBRE_MEDIO, aCobrarDe, armarCobro, cobradoDe, cobrosVigentes, estadoEntrega, faltaCobrar, resumenReparto,
} from 'mireparto-react/src/compartido/chofer.js';

const DE_A = 8;
const nombreCliente = (c) => String(c || '').split(' · ')[0];
const pesos = (n) => `$\u00a0${Number(n || 0).toLocaleString('es-AR', { maximumFractionDigits: 2 })}`;

const useSinSenal = () => {
  const [sin, setSin] = useState(() => navigator.onLine === false);
  useEffect(() => {
    const ver = () => setSin(navigator.onLine === false);
    window.addEventListener('online', ver); window.addEventListener('offline', ver);
    return () => { window.removeEventListener('online', ver); window.removeEventListener('offline', ver); };
  }, []);
  return sin;
};

/** La página: la ubicación anda con la pantalla prendida y no hay avisos del celular. */
const PAGINA = { instalada: false, useUbicacion: useCompartirUbicacion, avisar: () => {}, alTocarAviso: () => () => {} };

const comoLlegar = (parada) => {
  const a = parada?.lat != null ? `${parada.lat},${parada.lng}` : parada?.detalle;
  return a ? `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(a)}` : '';
};

function Cliente({ pedido, parada, irA, volver }) {
  const estado = estadoEntrega(pedido);
  const falta = faltaCobrar(pedido);
  const mapa = comoLlegar(parada);
  const { llego, descargo } = pedido.visita || {};
  return (
    <Pantalla titulo="Cliente" alVolver={volver}>
      <h2 className="ce-titulo">{nombreCliente(pedido.cliente)}</h2>
      <p className="ce-texto">{parada?.detalle || 'No tiene dirección cargada.'}</p>
      {mapa && !(llego && estado === 'por-entregar') && <a className="ce-boton" href={mapa} target="_blank" rel="noreferrer">Cómo llegar</a>}
      {estado === 'por-entregar' ? (
        <>
          {aCobrarDe(pedido) > 0 && <p className="ce-texto">Tiene que pagar <b className="ce-plata" style={{ display: 'block', color: '#14212b' }}>{pesos(falta)}</b></p>}
          {!descargo && <Boton onClick={() => irA.visita(llego ? 'descargo' : 'llego')}>{llego ? 'Ya descargué' : 'Llegué'}</Boton>}
          <Boton clase="fuerte alto" onClick={() => irA.entregado()}>Ya lo entregué</Boton>
          <Boton onClick={() => irA.noEntregado()}>No pude entregar</Boton>
        </>
      ) : (
        <>
          <div className={`ce-aviso ${estado === 'entregado' ? 'bien' : 'mal'}`}>{estado === 'entregado' ? 'Ya está entregado.' : 'Anotaste que no se pudo entregar.'}</div>
          {cobradoDe(pedido) > 0 && <p className="ce-texto">Te pagó <b>{pesos(cobradoDe(pedido))}</b>{falta > 0 && <> y debe <b>{pesos(falta)}</b></>}</p>}
          {cobradoDe(pedido) <= 0 && falta > 0 && <p className="ce-texto">Debe <b>{pesos(falta)}</b></p>}
          {estado === 'entregado' && (falta > 0 || !aCobrarDe(pedido)) && <Boton clase="fuerte" onClick={irA.cobrar}>Me pagó</Boton>}
          <Boton clase="chico" onClick={irA.corregir}>Me equivoqué</Boton>
        </>
      )}
    </Pantalla>
  );
}

function Pago({ pedido, por, volver, listo, fallo }) {
  const falta = faltaCobrar(pedido);
  const [monto, setMonto] = useState(null); // null = todavía no dijo cuánto
  const [otro, setOtro] = useState(!falta);
  const [texto, setTexto] = useState('');
  const [error, setError] = useState('');
  const seguir = () => {
    try { setMonto(armarCobro({ monto: texto, medio: 'efectivo', por }).monto); setError(''); } catch (e) { setError(e.message); }
  };
  const anotar = (medio) => {
    informarCobro(pedido.id, armarCobro({ monto, medio, por })).catch(fallo);
    listo();
  };
  const atras = () => { if (monto != null) setMonto(null); else if (otro && falta) setOtro(false); else volver(); };

  if (monto != null) {
    return (
      <Pantalla titulo="El pago" alVolver={atras}>
        <h2 className="ce-titulo">¿Cómo te pagó?</h2>
        <p className="ce-plata">{pesos(monto)}</p>
        {falta > 0 && monto > falta && <div className="ce-aviso mal">Es más de lo que debe ({pesos(falta)}). Si está mal, tocá Volver.</div>}
        <Boton clase="fuerte alto" onClick={() => anotar('efectivo')}>En efectivo</Boton>
        <Boton clase="fuerte alto" onClick={() => anotar('transferencia')}>Por transferencia</Boton>
      </Pantalla>
    );
  }
  if (otro) {
    return (
      <Pantalla titulo="El pago" alVolver={atras}>
        <h2 className="ce-titulo">¿Cuánto te pagó?</h2>
        <Numero etiqueta="Cuánto te pagó" antes="$" valor={texto} alCambiar={(t) => { setTexto(t); setError(''); }} alAceptar={seguir} />
        {error && <div className="ce-aviso mal" role="alert">{error}</div>}
        <Boton clase="fuerte" onClick={seguir}>Seguir</Boton>
        {!falta && <Boton onClick={listo}>No me pagó</Boton>}
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="El pago" alVolver={atras}>
      <h2 className="ce-titulo">¿Te pagó {nombreCliente(pedido.cliente)}?</h2>
      <p className="ce-plata">{pesos(falta)}</p>
      <Boton clase="fuerte alto" onClick={() => setMonto(falta)}>Sí, pagó todo</Boton>
      <Boton onClick={() => setOtro(true)}>Pagó una parte</Boton>
      <Boton onClick={listo}>No me pagó</Boton>
    </Pantalla>
  );
}

function Corregir({ pedido, por, volver, listo, fallo }) {
  const cobros = cobrosVigentes(pedido);
  return (
    <Pantalla titulo="Corregir" alVolver={volver}>
      <h2 className="ce-titulo">¿Qué anotaste mal?</h2>
      {cobros.map((c) => (
        <Boton key={c.id} onClick={() => { anularCobro(pedido.id, c, por).catch(fallo); listo(); }}>Borrar el pago de {pesos(c.monto)} ({NOMBRE_MEDIO[c.medio].toLowerCase()})</Boton>
      ))}
      <Boton onClick={() => { informarEntrega(pedido.id, 'por-entregar', por).catch(fallo); listo(); }}>Todavía no pasé por este cliente</Boton>
      <Boton clase="chico" onClick={volver}>Nada, está bien</Boton>
    </Pantalla>
  );
}

/** `acceso`: la app instalada pasa el que tenía guardado cuando abre sin señal. */
export default function Chofer({ app = PAGINA, acceso: guardado }) {
  const { user, acceso: deLaBase } = useFirebase();
  const acceso = guardado || deLaBase;
  const sinSenal = useSinSenal();
  const fecha = getLocalDateString();
  const { repartos } = useRepartosPedidos(fecha);
  const { pedidos, loading } = usePedidos(fecha);
  const paradas = useParadasDelDia(fecha);
  const { paso, ir, cambiar, volver } = usePaso();
  const [elegido, setElegido] = useState('');
  const [ver, setVer] = useState('faltan');
  const [q, setQ] = useState('');
  const [cuantos, setCuantos] = useState(DE_A);
  const [error, setError] = useState('');

  const reparto = repartos.find((r) => r.id === elegido) || (repartos.length === 1 ? repartos[0] : null);
  const mail = (user?.email || '').toLowerCase();
  // El recorrido del reparto, que se arma al facturarlo. Si un pedido no está ahí, vale el que se armó a mano para el día.
  const paradaDe = useMemo(() => {
    const del = new Map((reparto?.recorrido?.paradas || []).map((p, i) => [p.id, { ...p, orden: i }]));
    return (p) => del.get(p.id) || (paradas[p.clienteId] && { ...paradas[p.clienteId], orden: 1e5 + paradas[p.clienteId].orden });
  }, [reparto, paradas]);
  const mios = useMemo(() => {
    const lugar = (p) => paradaDe(p)?.orden ?? 1e6; // lo que no está en ningún recorrido, al final
    return pedidos.filter((p) => reparto && p.repartoId === reparto.id).sort((a, b) => lugar(a) - lugar(b));
  }, [pedidos, reparto, paradaDe]);
  const resumen = useMemo(() => resumenReparto(mios), [mios]);
  const faltan = mios.filter((p) => estadoEntrega(p) === 'por-entregar');

  // "Estás llegando" y "¿ya le entregaste?", según por dónde va. Solo mientras está compartiendo la ubicación.
  const cerca = useRef({});
  const [aviso, setAviso] = useState(null); // { tipo: 'llegando' | 'seFue', id }
  const alMover = (punto) => {
    const r = revisarCercania(cerca.current, faltan.map((p) => ({ ...paradaDe(p), id: p.id, nombre: nombreCliente(p.cliente) })), punto);
    cerca.current = r.estado;
    r.llegando.forEach((p) => informarVisita(p.id, 'cerca', mail).catch(() => {})); // es solo un aviso: si falla, no se molesta al chofer
    const nuevo = r.llegando[0] ? { tipo: 'llegando', parada: r.llegando[0] } : r.seFue[0] ? { tipo: 'seFue', parada: r.seFue[0] } : null;
    if (!nuevo) return;
    setAviso({ tipo: nuevo.tipo, id: nuevo.parada.id });
    app.avisar(nuevo.tipo, nuevo.parada);
  };
  const ubicacion = app.useUbicacion({ repartoId: reparto?.id, fecha, chofer: mail, nombre: acceso.nombre, alMover, terminado: resumen.total > 0 && resumen.porEntregar === 0 });
  const abrir = useRef(null);
  abrir.current = (id) => { if (mios.some((p) => p.id === id) && paso.cliente !== id) ir({ cliente: id }); };
  useEffect(() => app.alTocarAviso((id) => abrir.current(id)), [app]);
  const avisado = aviso && paso.cliente !== aviso.id && faltan.find((p) => p.id === aviso.id);

  const pedido = mios.find((p) => p.id === paso.cliente);
  if (pedido) {
    const fallo = () => setError(`No se guardó lo de ${nombreCliente(pedido.cliente)}. Entrá y anotalo de nuevo.`);
    const aLaLista = () => { setQ(''); cambiar({}); };
    const comunes = { pedido, por: mail, fallo, volver };
    if (paso.hacer === 'pago') return <Pago key={pedido.id} {...comunes} listo={aLaLista} />;
    if (paso.hacer === 'corregir') return <Corregir {...comunes} listo={volver} />;
    return (
      <Cliente pedido={pedido} parada={paradaDe(pedido)} volver={volver} irA={{
        visita: (cual) => { setError(''); informarVisita(pedido.id, cual, mail).catch(fallo); },
        entregado: () => { setError(''); informarEntrega(pedido.id, 'entregado', mail).catch(fallo); if (faltaCobrar(pedido) > 0 || !aCobrarDe(pedido)) cambiar({ cliente: pedido.id, hacer: 'pago' }); else aLaLista(); },
        noEntregado: () => { setError(''); informarEntrega(pedido.id, 'no-entregado', mail).catch(fallo); aLaLista(); },
        cobrar: () => ir({ cliente: pedido.id, hacer: 'pago' }),
        corregir: () => ir({ cliente: pedido.id, hacer: 'corregir' }),
      }} />
    );
  }

  if (!reparto) {
    return (
      <Pantalla titulo="Mis entregas">
        {repartos.length === 0
          ? <p className="ce-titulo">{loading ? 'Cargando…' : 'Hoy todavía no hay reparto. Cuando esté, aparece acá.'}</p>
          : <><h2 className="ce-titulo">¿Cuál es tu reparto?</h2>{repartos.map((r) => <Boton key={r.id} clase="fuerte" onClick={() => setElegido(r.id)}>{nombreReparto(r)}</Boton>)}</>}
      </Pantalla>
    );
  }

  const deEstado = mios.filter((p) => (estadoEntrega(p) === 'por-entregar') === (ver === 'faltan'));
  const lista = filtrarPorTexto(deEstado, q, (p) => `${p.cliente} ${paradaDe(p)?.detalle || ''}`);
  const hechas = resumen.total - resumen.porEntregar;
  const termino = resumen.total > 0 && resumen.porEntregar === 0;
  const proximo = faltan[0];
  const enMapa = faltan.map(paradaDe).filter((p) => p?.lat != null);
  return (
    <Pantalla titulo="Mis entregas">
      {sinSenal && <div className="ce-aviso" role="status">{app.instalada ? 'No hay señal. Seguí anotando: queda guardado y se manda solo.' : <>No hay señal. Seguí anotando, pero <b>no cierres esta pantalla</b>.</>}</div>}
      {error && <div className="ce-aviso mal" role="alert">{error}</div>}
      {ubicacion.error && <div className="ce-aviso mal" role="alert">{ubicacion.error}</div>}
      {ubicacion.abrirPermisos && <Boton clase="fuerte" onClick={ubicacion.abrirPermisos}>Abrir los permisos</Boton>}
      {avisado && (
        <button type="button" className="ce-fila ce-llegando" onClick={() => { setAviso(null); ir({ cliente: avisado.id }); }}>
          <span>{aviso.tipo === 'llegando' ? 'Estás llegando a' : '¿Ya le entregaste a'}</span>
          <b>{nombreCliente(avisado.cliente)}{aviso.tipo === 'seFue' && '?'}</b>
        </button>
      )}
      {termino && <div className="ce-aviso bien"><b>Terminaste.</b> Tenés que traer <b>{pesos(resumen.efectivo)}</b> en efectivo.</div>}
      {ubicacion.activa
        ? (termino ? <Boton clase="fuerte" onClick={ubicacion.detener}>Terminar el reparto</Boton> : !ubicacion.error && <div className="ce-aviso bien">Se ve por dónde vas. {app.instalada ? 'Podés apagar la pantalla.' : 'Dejá esta pantalla abierta.'}</div>)
        : !termino && resumen.total > 0 && <Boton clase="fuerte" onClick={ubicacion.iniciar}>Empezar el reparto</Boton>}
      {ubicacion.activa && proximo && !avisado && <Boton clase="fuerte alto" onClick={() => ir({ cliente: proximo.id })}>Próximo: {nombreCliente(proximo.cliente)}</Boton>}
      <Dos valor={ver} alElegir={(v) => { setVer(v); setCuantos(DE_A); }} opciones={[['faltan', `Faltan ${resumen.porEntregar}`], ['hechas', `Hechas ${hechas}`]]} />
      {(deEstado.length > DE_A || q) && <input type="search" className="ce-buscar" placeholder="Buscar cliente" aria-label="Buscar cliente" value={q} onChange={(e) => { setQ(e.target.value); setCuantos(DE_A); }} />}
      {lista.slice(0, cuantos).map((p) => (
        <button key={p.id} type="button" className="ce-fila" onClick={() => ir({ cliente: p.id })}>
          <b>{nombreCliente(p.cliente)}</b>
          {ver === 'faltan' ? <span>{paradaDe(p)?.detalle || 'Sin dirección cargada'}</span>
            : estadoEntrega(p) === 'no-entregado' ? <span className="falta">No se entregó</span>
              : faltaCobrar(p) > 0 ? <span className="falta">Debe {pesos(faltaCobrar(p))}</span> : <span className="bien">{cobradoDe(p) > 0 ? `Pagó ${pesos(cobradoDe(p))}` : 'Entregado'}</span>}
        </button>
      ))}
      {lista.length === 0 && !termino && <p className="ce-texto">{loading ? 'Cargando…' : q ? 'No hay ninguno con ese nombre.' : resumen.total === 0 ? 'Este reparto todavía no tiene pedidos.' : 'Todavía ninguna.'}</p>}
      <VerMas quedan={lista.length - cuantos} alVer={() => setCuantos(cuantos + DE_A)} />
      {ver === 'faltan' && enMapa.length > 1 && <a className="ce-boton chico" href={linkDesdeAca(enMapa)} target="_blank" rel="noreferrer">Ver el recorrido en el mapa</a>}
      {ubicacion.activa && !termino && <Boton clase="chico" onClick={ubicacion.detener}>Dejar de mostrar por dónde voy</Boton>}
      {repartos.length > 1 && <Boton clase="chico" onClick={() => setElegido('')}>Elegir otro reparto</Boton>}
    </Pantalla>
  );
}
