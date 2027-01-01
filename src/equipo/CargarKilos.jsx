import { useState } from 'react';
import { leerKg, pareceRaro } from 'mireparto-react/src/compartido/operario.js';
import { kilos } from './ventas/textos';
import { Boton, Numero, Pantalla } from './ui';

/** Un número grande y un botón. Si parece un error de dedo, pregunta antes de guardar. */
export default function CargarKilos({ titulo, arriba, detalle, inicial = '', comparar, minimo = 0, volver, guardar }) {
  const [texto, setTexto] = useState(inicial);
  const [aviso, setAviso] = useState('');
  const [dudoso, setDudoso] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const mandar = async (kg) => {
    setGuardando(true); setAviso('');
    try { await guardar(kg); }
    catch { setAviso('No se guardó. Fijate si hay señal y probá de nuevo.'); setGuardando(false); setDudoso(null); }
  };
  const aceptar = () => {
    if (guardando) return;
    const { kg, error } = leerKg(texto);
    if (error || kg < minimo) { setAviso(error || 'Poné los kilos.'); return; }
    if (pareceRaro(kg, comparar)) { setDudoso(kg); return; }
    mandar(kg);
  };
  if (dudoso != null) {
    return (
      <Pantalla titulo={titulo} alVolver={() => setDudoso(null)}>
        <h2 className="ce-titulo">¿Son {kilos(dudoso)}?</h2>
        <p className="ce-texto">{arriba}. {detalle}</p>
        <Boton clase="fuerte alto" disabled={guardando} onClick={() => mandar(dudoso)}>{guardando ? 'Guardando…' : 'Sí, está bien'}</Boton>
        <Boton onClick={() => setDudoso(null)}>No, lo corrijo</Boton>
      </Pantalla>
    );
  }
  return (
    <Pantalla titulo={titulo} alVolver={volver}>
      <h2 className="ce-titulo">{arriba}</h2>
      {detalle && <p className="ce-texto">{detalle}</p>}
      <Numero etiqueta={`Kilos de ${arriba}`} unidad="kg" valor={texto} alCambiar={(t) => { setTexto(t); setAviso(''); }} alAceptar={aceptar} />
      {aviso && <div className="ce-aviso mal" role="alert">{aviso}</div>}
      <Boton clase="fuerte" disabled={guardando} onClick={aceptar}>{guardando ? 'Guardando…' : 'Guardar'}</Boton>
    </Pantalla>
  );
}
