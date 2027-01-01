// El gerente revisa una venta que mandó el operario: corrige, pone los precios que faltan, dice si es venta local o para el
// reparto y la aprueba. Recién ahí se hace la boleta (sin facturar) y se elige si se imprime.
import { useEffect, useState } from 'react';
import {
  aprobarVenta, calcular, cambiosContraLoMandado, conCliente, consumidorFinalDe, esConsumidorFinal, faltaParaGuardar, fichaDeVenta, filasDeBoleta, huella,
  leerKg, leerPrecio, preciosParaFicha, useContactos, useProductosFacturacion, useRepartosPedidos,
} from 'mireparto-react/src/compartido/ventas.js';
import QueHacerConComprobante from '../QueHacerConComprobante';
import { Boton, Dos, Numero, Pantalla } from '../ui';
import Elegir from './Elegir';
import { aTexto, kilos, nombreCliente, plata } from './textos';

const sinPrecio = (f) => !(leerPrecio(f.precioKg) > 0);

/** Kilos y precio de un producto, en la misma pantalla. */
function Renglon({ fila, nombre, volver, guardar, cambiarProducto, sacar }) {
  const [kg, setKg] = useState(fila.kg);
  const [precio, setPrecio] = useState(fila.precioKg);
  const [aviso, setAviso] = useState('');
  const aceptar = () => {
    const leido = leerKg(kg);
    if (leido.error || !(leido.kg > 0)) { setAviso(leido.error || 'Poné los kilos.'); return; }
    if (!(leerPrecio(precio) > 0)) { setAviso('Poné el precio por kilo.'); return; }
    guardar({ kg: aTexto(leido.kg), precioKg: aTexto(leerPrecio(precio)) });
  };
  const subtotal = (leerKg(kg).kg || 0) * (leerPrecio(precio) || 0);
  return (
    <Pantalla titulo="Revisar" alVolver={volver}>
      <h2 className="ce-titulo">{nombre}</h2>
      <div className="ce-campo">Kilos<Numero etiqueta="Kilos" unidad="kg" enfocar={!fila.kg} valor={kg} alCambiar={(t) => { setKg(t); setAviso(''); }} alAceptar={aceptar} /></div>
      <div className="ce-campo">Precio por kilo<Numero etiqueta="Precio por kilo" antes="$" enfocar={!!fila.kg && sinPrecio(fila)} valor={precio} alCambiar={(t) => { setPrecio(t); setAviso(''); }} alAceptar={aceptar} /></div>
      {subtotal > 0 && <div className="ce-total"><span>Son</span><b>{plata(subtotal)}</b></div>}
      {aviso && <div className="ce-aviso mal" role="alert">{aviso}</div>}
      <Boton clase="fuerte" onClick={aceptar}>Guardar</Boton>
      <Boton clase="chico" onClick={cambiarProducto}>Es otro producto</Boton>
      {sacar && <Boton clase="chico" onClick={sacar}>Sacarlo de la venta</Boton>}
    </Pantalla>
  );
}

// Las fichas se bajan solo si el gerente quiere cambiar el cliente.
function ElegirFicha({ volver, alElegir }) {
  const { activos, loading } = useContactos();
  const clientes = activos.filter((c) => c.roles?.cliente);
  return <Elegir titulo="Revisar" pregunta="¿Para quién es?" buscar="Buscar cliente" cargando={loading} volver={volver} alElegir={alElegir}
    items={clientes.filter((c) => !esConsumidorFinal(c))} arriba={<Boton clase="fuerte" onClick={() => alElegir(consumidorFinalDe(clientes))}>Consumidor final</Boton>} />;
}

function ElegirReparto({ fecha, elegido, alElegir }) {
  const { repartos, crearReparto } = useRepartosPedidos(fecha);
  const [creando, setCreando] = useState(false);
  const [aviso, setAviso] = useState('');
  const unico = repartos.length === 1 && !elegido ? repartos[0].id : null;
  useEffect(() => { if (unico) alElegir(unico); }, [unico]); // eslint-disable-line react-hooks/exhaustive-deps
  const nuevo = async () => {
    setCreando(true); setAviso('');
    try { alElegir(await crearReparto()); } catch (e) { console.error(e); setAviso('No se pudo crear. Probá de nuevo.'); } finally { setCreando(false); }
  };
  return (
    <>
      <p className="ce-texto">¿En cuál va?</p>
      {repartos.map((r) => (
        <button key={r.id} type="button" className="ce-fila" aria-pressed={elegido === r.id} onClick={() => alElegir(r.id)}>
          <b>Reparto {r.numero}</b>{r.descripcion && <span>{r.descripcion}</span>}
        </button>
      ))}
      {aviso && <div className="ce-aviso mal" role="alert">{aviso}</div>}
      <Boton clase="chico" disabled={creando} onClick={nuevo}>{creando ? 'Un momento…' : 'Hacer un reparto nuevo'}</Boton>
    </>
  );
}

export default function RevisarVenta({ venta, aprobada, alAprobar, borradores: [borradores, setBorradores], alBorrar, paso, ir, cambiar, volver }) {
  const { productos, loading } = useProductosFacturacion();
  const [guardando, setGuardando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [intento, setIntento] = useState(0);
  const b = borradores[venta.id];
  const poner = (cambios) => setBorradores((todos) => ({ ...todos, [venta.id]: { ...todos[venta.id], ...cambios } }));
  const nombreDe = (id) => productos.find((p) => p.id === id)?.descripcion || 'Producto';
  const aca = { ver: 'ventas', venta: venta.id };

  useEffect(() => {
    if (loading || b || aprobada) return undefined;
    let vivo = true;
    fichaDeVenta(venta).then((cliente) => {
      if (!vivo) return;
      const { filas, afuera } = filasDeBoleta(venta, productos, cliente);
      setBorradores((t) => ({ ...t, [venta.id]: { venta, cliente, filas, afuera, destino: null, repartoId: null, guardarPrecios: false } }));
    }, (e) => { console.error(e); if (vivo) setAviso('No se pudo cargar.'); });
    return () => { vivo = false; };
  }, [loading, b, aprobada, intento]); // eslint-disable-line react-hooks/exhaustive-deps

  if (aprobada) {
    return (
      <Pantalla titulo="Venta aprobada">
        <div className="ce-aviso bien" role="status">Listo. La boleta de {aprobada.cliente} quedó hecha por {plata(aprobada.total)}.</div>
        {aprobada.aviso && <div className="ce-aviso" role="alert">{aprobada.aviso}</div>}
        <div className="ce-comprobante"><QueHacerConComprobante boletaId={aprobada.boletaId} abierto conFactura={false} /></div>
        <Boton clase="fuerte" onClick={() => { cambiar({ ver: 'ventas' }); alAprobar(null); }}>Terminé</Boton>
      </Pantalla>
    );
  }
  if (!b) {
    return (
      <Pantalla titulo="Revisar" alVolver={volver}>
        <p className="ce-texto" role="status">{aviso || 'Cargando…'}</p>
        {aviso && <Boton clase="fuerte" onClick={() => { setAviso(''); setIntento(intento + 1); }}>Probar de nuevo</Boton>}
      </Pantalla>
    );
  }

  const { cliente, filas, destino, repartoId } = b;
  const ponerFila = (i, cambios) => filas.map((f, k) => (k === i ? { ...f, ...cambios } : f));
  const i = Number(paso.item);
  const siguienteSinPrecio = (lista) => lista.findIndex((f) => !f.productoId || sinPrecio(f));

  if (paso.en === 'cliente') {
    return <ElegirFicha volver={volver} alElegir={(c) => { poner({ cliente: c, filas: conCliente(filas, c), guardarPrecios: false }); volver(); }} />;
  }
  if (paso.en === 'producto') {
    const nuevo = !filas[i];
    return (
      <Elegir titulo="Revisar" pregunta={nuevo ? '¿Qué producto falta?' : `¿Qué es “${filas[i].texto}”?`} buscar="Buscar corte" items={productos.map((p) => ({ id: p.id, nombre: p.descripcion }))} cargando={loading} volver={volver}
        alElegir={(p) => {
          const fila = { ...(nuevo ? { renglonId: null, kg: '' } : filas[i]), texto: p.nombre, productoId: p.id, precioKg: '', deFicha: false };
          const [conPrecio] = conCliente([fila], cliente);
          poner({ filas: nuevo ? [...filas, conPrecio] : filas.map((f, k) => (k === i ? conPrecio : f)) });
          cambiar({ ...aca, en: 'renglon', item: nuevo ? filas.length : i });
        }} />
    );
  }
  if (paso.en === 'renglon' && filas[i]) {
    return (
      <Renglon key={`${i}-${filas[i].productoId}`} fila={filas[i]} nombre={filas[i].productoId ? nombreDe(filas[i].productoId) : filas[i].texto} volver={volver}
        cambiarProducto={() => cambiar({ ...aca, en: 'producto', item: i })}
        sacar={filas.length > 1 ? () => { poner({ filas: filas.filter((_, k) => k !== i) }); volver(); } : null}
        guardar={(cambios) => {
          // El mismo corte pesado dos veces lleva el mismo precio: se pone una sola vez.
          const lista = ponerFila(i, { ...cambios, deFicha: false }).map((f) => (f.productoId === filas[i].productoId && sinPrecio(f) ? { ...f, precioKg: cambios.precioKg } : f));
          poner({ filas: lista });
          const falta = sinPrecio(filas[i]) ? siguienteSinPrecio(lista) : -1;
          if (falta >= 0) cambiar({ ...aca, en: lista[falta].productoId ? 'renglon' : 'producto', item: falta }); else volver();
        }} />
    );
  }

  // Alguien cambió la venta (o le corrigió los kilos) mientras se revisaba: se vuelve a empezar con lo nuevo.
  if (huella(venta) !== huella(b.venta)) {
    return (
      <Pantalla titulo="Revisar" alVolver={volver}>
        <h2 className="ce-titulo">Cambiaron esta venta recién.</h2>
        <p className="ce-texto">Mirala de nuevo con lo último que cargaron. Los precios que no están en la ficha hay que volver a ponerlos.</p>
        <Boton clase="fuerte" onClick={() => setBorradores(({ [venta.id]: _viejo, ...resto }) => resto)}>Ver lo nuevo</Boton>
      </Pantalla>
    );
  }

  const falta = siguienteSinPrecio(filas);
  const { total, kg } = calcular(filas.filter((f) => f.productoId));
  const nuevos = preciosParaFicha(filas, cliente).nuevos.length;
  const cambios = cambiosContraLoMandado(venta.revision.enviado, filas.map((f) => ({ texto: f.productoId ? nombreDe(f.productoId) : f.texto, kg: f.kg })));
  const aprobar = async () => {
    if (guardando) return;
    setGuardando(true); setAviso('');
    try {
      const r = await aprobarVenta({ venta: b.venta, cliente, filas, nombreDe, destino, repartoId, guardarPrecios: b.guardarPrecios });
      alAprobar({ ...r, venta, cliente: cliente.nombre });
      setBorradores(({ [venta.id]: _hecha, ...resto }) => resto);
    } catch (e) {
      console.error(e);
      setAviso(e?.code ? 'No se aprobó. Fijate si hay señal y probá de nuevo.' : e.message);
    } finally { setGuardando(false); }
  };
  const anotado = nombreCliente(venta.cliente);
  return (
    <Pantalla titulo="Revisar" alVolver={volver}>
      <h2 className="ce-titulo">{cliente.nombre}</h2>
      {venta.sinFicha && !esConsumidorFinal({ nombre: anotado }) && esConsumidorFinal(cliente) && <p className="ce-texto">{venta.revision.nombre || 'El operario'} anotó: {anotado}</p>}
      <Boton clase="chico" onClick={() => ir({ ...aca, en: 'cliente' })}>Cambiar el cliente</Boton>
      {filas.map((f, k) => (
        <button key={k} type="button" className="ce-fila" onClick={() => ir({ ...aca, en: f.productoId ? 'renglon' : 'producto', item: k })}>
          <b>{f.productoId ? nombreDe(f.productoId) : f.texto}</b>
          <span>{kilos(leerKg(f.kg).kg || 0)}{!sinPrecio(f) && ` a ${plata(leerPrecio(f.precioKg))} el kilo`}</span>
          {!f.productoId ? <span className="falta">Decí qué producto es</span> : sinPrecio(f) ? <span className="falta">Falta el precio</span> : <span className="bien">{plata(calcular([f]).total)}</span>}
        </button>
      ))}
      <Boton clase="chico" onClick={() => ir({ ...aca, en: 'producto', item: filas.length })}>Agregar un producto</Boton>
      {cambios.length > 0 && <p className="ce-texto">Lo cambiaste. {cambios.join('. ')}.</p>}
      <div className="ce-total"><span>{kilos(kg)}</span><b>{plata(total)}</b></div>
      {falta >= 0 ? (
        <Boton clase="fuerte" onClick={() => ir({ ...aca, en: filas[falta].productoId ? 'renglon' : 'producto', item: falta })}>{filas[falta].productoId ? 'Poner los precios que faltan' : 'Decir qué producto es'}</Boton>
      ) : (
        <>
          {nuevos > 0 && (
            <label className="ce-tilde"><input type="checkbox" checked={b.guardarPrecios} onChange={(e) => poner({ guardarPrecios: e.target.checked })} />
              Guardar {nuevos === 1 ? 'el precio nuevo' : 'los precios nuevos'} para las próximas ventas a este cliente</label>
          )}
          <h3 className="ce-titulo">¿Cómo sale?</h3>
          <Dos valor={destino} alElegir={(d) => poner({ destino: d })} opciones={[['local', 'Venta local'], ['reparto', 'Al reparto']]} />
          {destino === 'reparto' && <ElegirReparto fecha={venta.fecha} elegido={repartoId} alElegir={(id) => poner({ repartoId: id })} />}
          {aviso && <div className="ce-aviso mal" role="alert">{aviso}</div>}
          <Boton clase="fuerte alto" disabled={guardando || !!faltaParaGuardar(filas, cliente, nombreDe) || !destino || (destino === 'reparto' && !repartoId)} onClick={aprobar}>{guardando ? 'Un momento…' : 'Aprobar y hacer la boleta'}</Boton>
        </>
      )}
      <Boton clase="chico" disabled={guardando} onClick={alBorrar}>Borrar esta venta</Boton>
    </Pantalla>
  );
}
