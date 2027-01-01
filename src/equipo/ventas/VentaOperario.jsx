// El operario le vende a alguien en el mostrador: qué lleva, cuántos kilos y para quién es. Se lo manda a los gerentes, que
// ponen los precios y hacen la boleta. Acá no se ve ningún precio.
import { useEffect, useState } from 'react';
import { useFirebase } from 'mireparto-react/src/compartido/sesion.js';
import {
  clientesParaVender, faltaRevisar, getLocalDateString, kilosDe, mandarVenta, useCortes, usePedidos,
} from 'mireparto-react/src/compartido/operario.js';
import CargarKilos from '../CargarKilos';
import { Boton, Pantalla, VerMas } from '../ui';
import Elegir from './Elegir';
import { aTexto, cuantos, kilos, nombreCliente } from './textos';
import { useVentaEnCurso } from './ventaEnCurso';

const FINAL = { id: null, nombre: 'Consumidor final', sinFicha: true };
const numero = (kg) => Number(String(kg).replace(',', '.')) || 0;
const sumar = (items) => Math.round(items.reduce((a, x) => a + numero(x.kg), 0) * 1000) / 1000;

function ElegirCliente({ volver, alElegir }) {
  const [lista, setLista] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    let vivo = true;
    clientesParaVender().then((l) => vivo && setLista(l), (e) => {
      console.error(e);
      if (vivo) { setLista([]); setError('No pude traer los clientes. Podés escribir el nombre arriba.'); }
    });
    return () => { vivo = false; };
  }, []);
  return (
    <Elegir titulo="Vender" pregunta="¿Para quién es?" buscar="Escribí el nombre" cargando={!lista} error={error} volver={volver} alElegir={alElegir}
      items={(lista || []).filter((c) => c.nombre.toLowerCase() !== 'consumidor final')}
      arriba={<Boton clase="fuerte" onClick={() => alElegir(FINAL)}>Consumidor final</Boton>}
      sinNadie={(q) => q.length > 2 && !(lista || []).some((c) => c.nombre.toLowerCase() === q.toLowerCase())
        && <Boton clase="chico" onClick={() => alElegir({ id: null, nombre: q, sinFicha: true })}>No está: poner “{q}”</Boton>} />
  );
}

export default function VentaOperario({ paso, ir, cambiar, volver }) {
  const { user, acceso } = useFirebase();
  const por = (user?.email || '').toLowerCase();
  const { activos, loading } = useCortes();
  const { venta, cambiar: poner, vaciar } = useVentaEnCurso(por);
  const [mandando, setMandando] = useState(false);
  const [aviso, setAviso] = useState('');
  const [borrar, setBorrar] = useState(false);
  const { items, cliente } = venta;

  if (paso.en === 'listo') {
    return (
      <Pantalla titulo="Vender">
        <div className="ce-aviso bien" role="status">Listo. Ya le llegó al gerente.</div>
        <p className="ce-texto">Él pone los precios y hace la boleta. En “Ver lo que vendí hoy” te dice cuando la aprueba.</p>
        <Boton clase="fuerte" onClick={() => cambiar({})}>Volver al inicio</Boton>
        <Boton onClick={() => cambiar({ ver: 'venta' })}>Hacer otra venta</Boton>
      </Pantalla>
    );
  }

  const elegirProducto = (volverDe, alElegir) => (
    <Elegir titulo="Vender" pregunta="¿Qué lleva?" buscar="Buscar corte" items={activos} cargando={loading} volver={volverDe} alElegir={alElegir} />
  );
  if (paso.en === 'kilos') {
    const i = paso.item == null ? -1 : Number(paso.item);
    const corte = i >= 0 ? items[i] && { id: items[i].corteId, nombre: items[i].texto } : activos.find((c) => c.id === paso.corte);
    if (corte) {
      return (
        <CargarKilos titulo="Vender" arriba={corte.nombre} detalle="¿Cuántos kilos lleva?" inicial={i >= 0 ? items[i].kg : ''} minimo={0.001} volver={volver}
          guardar={async (kg) => {
            const item = { corteId: corte.id, texto: corte.nombre, kg: aTexto(kg) };
            poner((v) => ({ items: i >= 0 ? v.items.map((x, k) => (k === i ? item : x)) : [...v.items, item] }));
            volver();
          }} />
      );
    }
  }
  if (paso.en === 'producto') return elegirProducto(volver, (c) => cambiar({ ver: 'venta', en: 'kilos', corte: c.id }));
  if (!items.length) return elegirProducto(volver, (c) => ir({ ver: 'venta', en: 'kilos', corte: c.id }));
  if (paso.en === 'cliente') {
    return <ElegirCliente volver={volver} alElegir={(c) => { poner(() => ({ cliente: c })); if (cliente) volver(); else cambiar({ ver: 'venta', en: 'mandar' }); }} />;
  }

  if (paso.en === 'mandar' && cliente) {
    const mandar = async () => {
      if (mandando) return;
      setMandando(true); setAviso('');
      try {
        await mandarVenta({ id: venta.id, cliente: cliente.nombre, clienteId: cliente.id, sinFicha: !!cliente.sinFicha, items, quien: { por, nombre: acceso.nombre || '' } });
        vaciar();
        cambiar({ ver: 'venta', en: 'listo' });
      } catch (e) {
        console.error(e);
        setAviso('No se mandó. Fijate si hay señal y tocá de nuevo. No se perdió nada.');
      } finally { setMandando(false); }
    };
    return (
      <Pantalla titulo="Vender" alVolver={volver}>
        <h2 className="ce-titulo">¿Está bien?</h2>
        <div className="ce-tarjeta">
          <span>Para</span><b>{cliente.nombre}</b>
          <ul>{items.map((x, i) => <li key={i}>{x.texto} <strong>{kilos(numero(x.kg))}</strong></li>)}</ul>
        </div>
        <div className="ce-total"><span>En total</span><b>{kilos(sumar(items))}</b></div>
        {aviso && <div className="ce-aviso mal" role="alert">{aviso}</div>}
        <Boton clase="fuerte alto" disabled={mandando} onClick={mandar}>{mandando ? 'Mandando…' : 'Mandar a facturación'}</Boton>
        <Boton clase="chico" disabled={mandando} onClick={() => ir({ ver: 'venta', en: 'cliente' })}>Cambiar para quién es</Boton>
      </Pantalla>
    );
  }

  const i = Number(paso.item);
  if (paso.en === 'item' && items[i]) {
    return (
      <Pantalla titulo="Vender" alVolver={volver}>
        <h2 className="ce-titulo">{items[i].texto}</h2>
        <p className="ce-plata">{kilos(numero(items[i].kg))}</p>
        <Boton clase="fuerte" onClick={() => cambiar({ ver: 'venta', en: 'kilos', item: i })}>Corregir los kilos</Boton>
        <Boton onClick={() => { poner((v) => ({ items: v.items.filter((_, k) => k !== i) })); volver(); }}>Sacarlo de la venta</Boton>
      </Pantalla>
    );
  }
  if (borrar) {
    return (
      <Pantalla titulo="Vender" alVolver={() => setBorrar(false)}>
        <h2 className="ce-titulo">¿Borrar esta venta y empezar de nuevo?</h2>
        <Boton clase="fuerte" onClick={() => setBorrar(false)}>No, seguir con esta</Boton>
        <Boton onClick={() => { vaciar(); setBorrar(false); }}>Sí, borrarla</Boton>
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo="Vender" alVolver={volver}>
      <h2 className="ce-titulo">Lleva {kilos(sumar(items))}</h2>
      {items.map((x, k) => (
        <button key={k} type="button" className="ce-fila" onClick={() => ir({ ver: 'venta', en: 'item', item: k })}><b>{x.texto}</b><span className="bien">{kilos(numero(x.kg))}</span></button>
      ))}
      <Boton onClick={() => ir({ ver: 'venta', en: 'producto' })}>Agregar otro producto</Boton>
      <Boton clase="fuerte" onClick={() => ir({ ver: 'venta', en: cliente ? 'mandar' : 'cliente' })}>Seguir</Boton>
      <Boton clase="chico" onClick={() => setBorrar(true)}>Borrar y empezar de nuevo</Boton>
    </Pantalla>
  );
}

const DE_A = 8;
const ESTADO = {
  pendiente: ['falta', 'Falta que la apruebe el gerente'], local: ['bien', 'Aprobada. Se la podés dar.'], reparto: ['bien', 'Aprobada. Va en el reparto.'], otra: ['bien', 'Aprobada'],
};

/** Lo que mandó hoy esta persona y cómo va. */
export function MisVentas({ volver }) {
  const { user } = useFirebase();
  const { pedidos, loading, error } = usePedidos(getLocalDateString());
  const [ver, setVer] = useState(DE_A);
  const por = (user?.email || '').toLowerCase();
  const mias = pedidos.filter((p) => p.revision?.por === por).reverse();
  return (
    <Pantalla titulo="Lo que vendí hoy" alVolver={volver}>
      {mias.slice(0, ver).map((p) => {
        const [clase, texto] = ESTADO[faltaRevisar(p) ? 'pendiente' : p.revision.destino] || ESTADO.otra;
        return (
          <div key={p.id} className="ce-fila" style={{ cursor: 'default' }}>
            <b>{nombreCliente(p.cliente)}</b>
            <span>{cuantos(p.renglones?.length || 0, 'producto', 'productos')}, {kilos(kilosDe(p))}</span>
            <span className={clase}>{texto}</span>
          </div>
        );
      })}
      {!mias.length && <p className="ce-texto">{loading ? 'Cargando…' : error ? 'No se pudo cargar. Fijate si hay señal.' : 'Hoy todavía no mandaste ninguna venta.'}</p>}
      <VerMas quedan={mias.length - ver} alVer={() => setVer(ver + DE_A)} />
    </Pantalla>
  );
}
