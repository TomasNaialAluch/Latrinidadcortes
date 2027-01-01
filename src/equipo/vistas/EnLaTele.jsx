// Pone en la pantalla del negocio lo mismo que se está mirando en el celular.
import { useEffect, useState } from 'react';
import { cambiarPantalla, getLocalDateString, pantallaAbierta } from 'mireparto-react/src/compartido/gerente.js';

const EnLaTele = ({ que, texto = 'Mostrar en la tele' }) => {
  const [estado, setEstado] = useState('');
  const clave = JSON.stringify(que);
  useEffect(() => setEstado(''), [clave]); // cambió lo que se mira: la tele todavía muestra lo de antes
  if (que.fecha < getLocalDateString()) return null; // la pantalla del negocio no muestra días pasados
  const mandar = async () => {
    setEstado('mandando');
    try {
      await cambiarPantalla(que);
      setEstado(await pantallaAbierta() ? 'listo' : 'cerrada');
    } catch (e) { console.error(e); setEstado('mal'); }
  };
  return (
    <>
      <button type="button" className="vp-boton" disabled={estado === 'mandando'} onClick={mandar}>{estado === 'mandando' ? 'Mandando…' : texto}</button>
      {estado && estado !== 'mandando' && (
        <p className={`vp-estado vp-estado--${estado === 'listo' ? 'guardado' : 'mal'}`} role="status">
          {{ listo: '✔ Ya se ve en la tele', cerrada: 'La pantalla del negocio está cerrada. Se va a ver cuando la abran.', mal: 'No se pudo. Probá de nuevo.' }[estado]}
        </p>
      )}
    </>
  );
};
export default EnLaTele;
