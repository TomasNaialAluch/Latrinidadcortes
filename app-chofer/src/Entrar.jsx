import { useState } from 'react';
import { entrarConClave } from 'mireparto-react/src/compartido/chofer.js';
import { Boton, Pantalla } from '../../src/equipo/ui';

const motivo = (e) => {
  if (!navigator.onLine || e?.code === 'auth/network-request-failed') return 'No hay señal. Para entrar la primera vez hace falta internet.';
  if (e?.code === 'auth/too-many-requests') return 'Probaste muchas veces. Esperá unos minutos.';
  if (e?.code === 'auth/user-disabled') return 'Tu usuario está bloqueado. Hablá con un gerente.';
  return 'El usuario o la clave no están bien. Fijate y probá de nuevo.';
};

export default function Entrar({ titulo = 'Reparto', frase = 'Entrá para ver tu reparto' }) {
  const [usuario, setUsuario] = useState('');
  const [clave, setClave] = useState('');
  const [error, setError] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const entrar = async (e) => {
    e.preventDefault();
    if (!usuario.trim() || !clave) { setError('Poné tu usuario y tu clave.'); return; }
    setOcupado(true); setError('');
    try { await entrarConClave(usuario, clave); } catch (err) { setError(motivo(err)); setOcupado(false); }
  };
  return (
    <Pantalla titulo={titulo}>
      <h2 className="ce-titulo">{frase}</h2>
      <form className="ac-form" onSubmit={entrar} noValidate>
        <label className="ac-campo">Tu usuario<input value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck="false" /></label>
        {/* La clave se ve mientras se escribe: se equivocan menos, y el celular es de cada uno. */}
        <label className="ac-campo">Tu clave<input value={clave} onChange={(e) => setClave(e.target.value)} autoComplete="current-password" autoCapitalize="none" autoCorrect="off" spellCheck="false" /></label>
        {error && <div className="ce-aviso mal" role="alert">{error}</div>}
        <Boton type="submit" clase="fuerte" disabled={ocupado}>{ocupado ? 'Entrando…' : 'Entrar'}</Boton>
      </form>
      <p className="ce-texto">¿No tenés usuario? Pedíselo a un gerente.</p>
    </Pantalla>
  );
}
