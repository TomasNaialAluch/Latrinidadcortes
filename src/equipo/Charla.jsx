// Una charla: se le habla o escribe, y contesta con cosas que se tocan. Queda armada aunque no se esté mirando, así lo que se
// estaba corrigiendo en una tarjeta sigue igual al volver.
import React, { useEffect, useRef, useState } from 'react';
import { direccionMiReparto, NotaDeVoz, TarjetaAccionApp, TarjetaMuestra, TextoRico } from 'mireparto-react/src/compartido/gerente.js';
import QueHacerConComprobante from './QueHacerConComprobante';
import { boletaIdDeAccion } from './comprobanteCelu';
import { accionesDe, esPendiente, guardando } from './charlas';
import { armarPedido, LIBRE } from './tareas';
import TarjetaPedidos from './vistas/TarjetaPedidos';
import VistaPedidos from './vistas/VistaPedidos';

const seTocaEnLaPantalla = (a) => a.tipo === 'vista' || a.kind === 'pedidos_varios';
const enKilos = (e) => e.target.matches('.vp input, .vp select, .fp input:not([type=checkbox])');

const Charla = ({ charla, activa, nota, alHablar, alEnviar, alEscribir, alCambiarAccion, alVerPedidos, alTerminar }) => {
  const { mensajes, texto, pensando, paso, tarea } = charla;
  const [escribiendo, setEscribiendo] = useState(!!charla.escribe && !charla.mensajes.length);
  const [cambiando, setCambiando] = useState(false); // hay una tarjeta para confirmar y se tocó "Cambiar algo"
  const [cargando, setCargando] = useState(false); // se están poniendo kilos: el teclado ocupa media pantalla y lo de abajo se corre
  const [faltaVer, setFaltaVer] = useState(false);
  const finRef = useRef(null);
  const ultimoRef = useRef(null);
  const listaRef = useRef(null);
  const relojKilos = useRef(0);

  const acciones = accionesDe(charla);
  const sueltas = acciones.filter((a) => esPendiente(a) && !seTocaEnLaPantalla(a));
  const ultimas = mensajes.at(-1)?.acciones || [];
  // Lo último que se pidió ya quedó hecho: abajo se ofrece terminar, sin competir con las opciones del comprobante.
  const hecho = !acciones.some(esPendiente) && ultimas.some((a) => a.tipo === 'app' && a.estado === 'ejecutada' && !seTocaEnLaPantalla(a));
  const ultimaVista = acciones.filter((a) => a.tipo === 'vista').at(-1)?.id;
  const pidiendo = !mensajes.length && (tarea || LIBRE);
  const llegaron = ultimas.length;

  // Al llegar una tarjeta se muestra desde arriba, para leerla antes de llegar a Confirmar.
  useEffect(() => {
    if (!activa || !mensajes.length) return undefined;
    const tarjeta = [...(ultimoRef.current?.querySelectorAll('.as-tarjeta, .vp') || [])].at(-1);
    if (!tarjeta) {
      finRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
      return undefined;
    }
    // La tarjeta crece cuando termina de leer los datos: se acomoda de nuevo, salvo que la persona ya haya tocado la pantalla.
    const ro = new ResizeObserver(() => tarjeta.scrollIntoView({ behavior: 'smooth', block: 'start' }));
    const soltar = () => ro.disconnect();
    ro.observe(tarjeta);
    window.addEventListener('pointerdown', soltar, { once: true });
    return () => { soltar(); window.removeEventListener('pointerdown', soltar); };
  }, [mensajes.length, llegaron, activa]);

  // Si queda algo más abajo, un botón lo dice: no todos se dan cuenta de que hay que deslizar.
  useEffect(() => {
    const el = listaRef.current;
    if (!el || !activa) return undefined;
    const medir = () => setFaltaVer(el.scrollHeight - el.scrollTop - el.clientHeight > 60);
    medir();
    const ro = new ResizeObserver(medir);
    ro.observe(el);
    [...el.children].forEach((c) => ro.observe(c));
    el.addEventListener('scroll', medir, { passive: true });
    return () => { ro.disconnect(); el.removeEventListener('scroll', medir); };
  }, [mensajes.length, pensando, activa]);
  useEffect(() => () => clearTimeout(relojKilos.current), []);

  const mandar = (t) => { setEscribiendo(false); setCambiando(false); alEnviar(t); };
  const alFoco = (e) => { if (enKilos(e)) { clearTimeout(relojKilos.current); setCargando(true); } };
  // Se espera un momento: si lo de abajo vuelve justo al tocar otro botón, el toque cae en otro lado.
  const alSalirFoco = (e) => { if (enKilos(e)) relojKilos.current = setTimeout(() => setCargando(false), 400); };

  const conCaja = escribiendo || !!texto || (!nota.disponible && !mensajes.length);
  const soloCambiar = sueltas.length > 0 && !cambiando && !texto;

  return (
    <div className="celu__una" hidden={!activa}>
      {pidiendo ? (
        <main className="celu__pantalla">
          <h1 className="celu__pregunta">{pidiendo.titulo}</h1>
          <p className="celu__ayuda">{pidiendo.pregunta}</p>
          <p className="celu__ejemplo"><span>Por ejemplo:</span> “{pidiendo.ejemplo}”</p>
        </main>
      ) : (
        <div className="as-chat celu__chat">
          <div className="as-msgs" ref={listaRef} onFocus={alFoco} onBlur={alSalirFoco}>
            {mensajes.map((m, i) => (
              <div key={m.id} ref={i === mensajes.length - 1 ? ultimoRef : null} className={`as-msg ${m.rol === 'user' ? 'as-msg--user' : 'as-msg--bot'}`}>
                {m.texto && (
                  <div className={`as-burbuja ${m.rol === 'user' ? 'as-burbuja--user' : 'as-burbuja--bot'}${m.error ? ' as-burbuja--error' : ''}`}>
                    {m.rol === 'user' ? m.texto : <TextoRico texto={m.texto} />}
                  </div>
                )}
                {(m.acciones || []).map((a) => {
                  const boletaId = boletaIdDeAccion(a);
                  const esPedidos = a.kind === 'pedidos_varios';
                  return (
                    <React.Fragment key={a.id || a.ruta}>
                      {a.tipo === 'vista' && <VistaPedidos accion={a} viva={activa && a.id === ultimaVista} alCambiar={alCambiarAccion} />}
                      {esPedidos && <TarjetaPedidos accion={a} alCambiar={alCambiarAccion} alVerPedidos={alVerPedidos} />}
                      {a.tipo === 'app' && !esPedidos && a.estado !== 'dudosa' && <TarjetaAccionApp accion={a} alCambiar={alCambiarAccion} />}
                      {a.estado === 'dudosa' && <p className="cq-aviso cq-aviso--rojo">{a.resumen}: se cerró la app justo cuando se guardaba y no sé si quedó. Fijate antes de pedirlo de nuevo.</p>}
                      {a.tipo === 'mostrar' && (a.accion === 'boleta_ver' ? <QueHacerConComprobante boletaId={a.datos.boleta.id} abierto /> : <TarjetaMuestra accion={a} />)}
                      {a.tipo === 'cambio' && <p className="cq-aviso">Este cambio se confirma desde la compu: {a.resumen}</p>}
                      {a.tipo === 'abrir' && <a className="as-abrir celu__abrir" href={`${direccionMiReparto()}${a.ruta}`} target="_blank" rel="noopener noreferrer">Abrir {a.titulo} en Mi Reparto</a>}
                      {boletaId && <QueHacerConComprobante boletaId={boletaId} abierto={!!a.reciente} conFactura={a.kind === 'factura' || !!a.resultado?.numero} />}
                    </React.Fragment>
                  );
                })}
              </div>
            ))}
            {pensando && <div className="as-pensando" role="status">{paso || 'Un momento…'}</div>}
            <div ref={finRef} />
          </div>
          {faltaVer && !nota.ocupado && !cargando && (
            <button type="button" className="celu__bajar" onClick={() => listaRef.current?.scrollBy({ top: listaRef.current.clientHeight * 0.75, behavior: 'smooth' })}>Hay más abajo ↓</button>
          )}
        </div>
      )}

      {activa && !pensando && !cargando && (
        <footer className="celu__pie">
          {nota.fallo && nota.estado === 'nada' && <p className="celu__escucho celu__escucho--rojo" role="alert">{nota.fallo}</p>}
          {nota.ocupado ? (
            <NotaDeVoz nota={nota} grande textoMandar="Ya terminé" />
          ) : soloCambiar ? (
            <button type="button" className="celu__segundo" disabled={guardando(charla)} onClick={() => setCambiando(true)}>Cambiar algo</button>
          ) : hecho && !conCaja ? (
            <button type="button" className="celu__segundo" onClick={alTerminar}>Terminé, hacer otra cosa</button>
          ) : conCaja ? (
            <form onSubmit={(e) => { e.preventDefault(); mandar(armarPedido(tarea, texto)); }}>
              <label className="celu__rotulo" htmlFor={`texto-${charla.id}`}>{texto && !escribiendo ? 'Entendí esto. ¿Está bien?' : 'Escribí acá:'}</label>
              <textarea
                id={`texto-${charla.id}`} value={texto} autoFocus={escribiendo}
                rows={Math.min(5, Math.max(2, Math.ceil(texto.length / 26)))}
                onFocus={() => setEscribiendo(true)} onChange={(e) => alEscribir(e.target.value)}
              />
              <button type="submit" className="celu__grande" disabled={!texto.trim()}>Mandar</button>
              <div className="celu__par">
                {nota.disponible && <button type="button" className="celu__segundo" onClick={alHablar}>{texto ? 'Agregar hablando' : 'Hablar'}</button>}
                {(texto || nota.disponible || mensajes.length > 0) && <button type="button" className="celu__segundo" onClick={() => { alEscribir(''); setEscribiendo(false); }}>{texto ? 'Borrar' : 'Volver'}</button>}
              </div>
            </form>
          ) : (
            <div className="celu__par">
              {nota.disponible && <button type="button" className="celu__grande" onClick={alHablar}>{mensajes.length ? 'Hablar' : 'Tocá y hablá'}</button>}
              <button type="button" className="celu__segundo" onClick={() => setEscribiendo(true)}>Escribir</button>
            </div>
          )}
        </footer>
      )}
    </div>
  );
};
export default Charla;
