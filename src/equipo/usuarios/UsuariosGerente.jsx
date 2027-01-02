// La app de gerentes: quién entra (chofer, operario, gerente), crear a alguien, cambiarle la clave, qué puede hacer y bloquearlo.
// Todo lo revisa y lo guarda el servidor. La clave se escribe en el formulario y va derecho: no pasa por el asistente.
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  actualizarPersona, crearPersona, desdeFicha, direccionEquipo, FormPersona, horarioDe, leerTodos, nombreTrabajo, textoHorario, usuarioVisible,
} from 'mireparto-react/src/compartido/gerente.js';
import { filtrarPorTexto } from 'mireparto-react/src/compartido/ventas.js';
import { Boton, Dos, Pantalla, VerMas } from '../ui';
import Aparatos from './Aparatos';

const DE_A = 8;
const mensaje = (e) => (/^(internal|not-found|unavailable)$/i.test(e?.message || '') || !e?.message ? 'No se pudo. Fijate si hay señal y probá de nuevo.' : e.message);
const puede = (p) => p.activo !== false;

/** `paso.que`: nueva, ver, clave, editar, bloquear o aparatos. A quién se eligió no va en la dirección, porque puede ser un mail. */
export default function UsuariosGerente({ paso, ir, cambiar, volver }) {
  const [personas, setPersonas] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [trabajando, setTrabajando] = useState(false);
  const [elegida, setElegida] = useState(null);
  const [q, setQ] = useState('');
  const [ver, setVer] = useState('si');
  const [hasta, setHasta] = useState(DE_A);
  const enCurso = useRef(false);

  const cargar = useCallback(async () => {
    try {
      const todas = await leerTodos('equipo');
      setPersonas(todas.sort((a, b) => String(a.nombre || a.id).localeCompare(String(b.nombre || b.id))));
    } catch (e) { console.error(e); setError('No se pudo cargar. Fijate si hay señal.'); }
  }, []);
  useEffect(() => { cargar(); }, [cargar]);
  const { que } = paso;
  useEffect(() => { setError(''); window.scrollTo(0, 0); }, [que]);

  const p = personas?.find((x) => x.id === elegida);
  const nombre = p?.nombre || (p && usuarioVisible(p.id));
  const abrir = (x) => { setElegida(x.id); setAviso(''); ir({ ver: 'usuarios', que: 'ver' }); };
  /** Guarda y vuelve a lo anterior con el aviso. Dos toques seguidos no guardan dos veces. */
  const guardar = async (fn, listo) => {
    if (enCurso.current) return;
    enCurso.current = true; setTrabajando(true); setError('');
    try { await fn(); await cargar(); setAviso(listo); volver(); } catch (e) { console.error(e); setError(mensaje(e)); window.scrollTo(0, 0); } finally { enCurso.current = false; setTrabajando(false); }
  };
  const mal = error && <div className="ce-aviso mal" role="alert">{error}</div>;
  const bien = aviso && <div className="ce-aviso bien" role="status">{aviso}</div>;

  if (que === 'nueva') {
    const crear = (f, clave) => guardar(
      () => crearPersona({ nombre: f.nombre.trim(), usuario: f.usuario.trim(), clave, permisos: f.permisos, horario: horarioDe(f) }),
      <>Listo, ya puede entrar. Pasale en mano el usuario <b>{f.usuario.trim().toLowerCase()}</b> y la clave. Entra en <b>{direccionEquipo().replace(/^https?:\/\//, '')}</b></>,
    );
    return <Pantalla titulo="Usuario nuevo" alVolver={volver}>{mal}<div className="fp-grande"><FormPersona trabajando={trabajando} textoGuardar="Crear usuario" alGuardar={crear} /></div></Pantalla>;
  }

  if (que && p) {
    if (que === 'aparatos') return <Aparatos persona={p} nombre={nombre} volver={volver} />;
    if (que === 'clave') {
      return (
        <Pantalla titulo="Cambiar la clave" alVolver={volver}>
          <h2 className="ce-titulo">{nombre}</h2>
          {mal}
          <p className="ce-texto">Se le cierra la app y tiene que entrar con la clave nueva.</p>
          <div className="fp-grande"><FormPersona modo="clave" trabajando={trabajando} textoGuardar="Cambiar la clave" alGuardar={(_, clave) => guardar(() => actualizarPersona({ mail: p.id, clave }), 'Clave cambiada. Pasásela en mano.')} /></div>
        </Pantalla>
      );
    }
    if (que === 'editar') {
      return (
        <Pantalla titulo="Cambiar datos" alVolver={volver}>{mal}
          <div className="fp-grande"><FormPersona modo="editar" inicial={desdeFicha(p)} trabajando={trabajando} textoGuardar="Guardar" alGuardar={(f) => guardar(() => actualizarPersona({ mail: p.id, nombre: f.nombre.trim(), permisos: f.permisos, horario: horarioDe(f) }), 'Cambios guardados.')} /></div>
        </Pantalla>
      );
    }
    if (que === 'bloquear') {
      return (
        <Pantalla titulo="Bloquear" alVolver={volver}>
          <h2 className="ce-titulo">¿Bloquear a {nombre}?</h2>
          {mal}
          <p className="ce-texto">No va a poder entrar y se le cierra la app ahora. Después lo podés habilitar de nuevo.</p>
          <Boton clase="fuerte" disabled={trabajando} onClick={volver}>No, dejarlo</Boton>
          <Boton disabled={trabajando} onClick={() => guardar(() => actualizarPersona({ mail: p.id, activo: false }), 'Ya no puede entrar.')}>{trabajando ? 'Guardando…' : 'Sí, bloquear'}</Boton>
        </Pantalla>
      );
    }
    const otro = (x) => { setAviso(''); ir({ ver: 'usuarios', que: x }); };
    const habilitar = async () => {
      setTrabajando(true); setError('');
      try { await actualizarPersona({ mail: p.id, activo: true }); await cargar(); setAviso('Ya puede entrar de nuevo.'); } catch (e) { setError(mensaje(e)); } finally { setTrabajando(false); }
    };
    return (
      <Pantalla titulo="Usuario" alVolver={volver}>
        {mal}{bien}
        <div className="ce-tarjeta">
          <b>{nombre}</b>
          <span>Usuario: {usuarioVisible(p.id)}</span>
          <span>{(p.permisos || []).map(nombreTrabajo).join(', ')}</span>
          <span>{textoHorario(p.horario)}</span>
          {!puede(p) && <span className="falta">Bloqueado: no puede entrar</span>}
        </div>
        <Boton onClick={() => otro('clave')}>Cambiar la clave</Boton>
        <Boton onClick={() => otro('editar')}>Cambiar qué puede hacer</Boton>
        <Boton onClick={() => otro('aparatos')}>Ver desde dónde entra</Boton>
        {puede(p) ? <Boton clase="chico" onClick={() => otro('bloquear')}>Bloquear</Boton> : <Boton clase="fuerte" disabled={trabajando} onClick={habilitar}>Habilitar de nuevo</Boton>}
      </Pantalla>
    );
  }

  const bloqueadas = (personas || []).filter((x) => !puede(x));
  const base = (personas || []).filter((x) => (ver === 'no' && bloqueadas.length ? !puede(x) : puede(x)));
  const lista = filtrarPorTexto(base, q, (x) => `${x.nombre || ''} ${usuarioVisible(x.id)} ${(x.permisos || []).map(nombreTrabajo).join(' ')}`);
  return (
    <Pantalla titulo="Usuarios del equipo" alVolver={que ? () => cambiar({ ver: 'usuarios' }) : volver}>
      {mal}{bien}
      <Boton clase="fuerte" onClick={() => { setAviso(''); ir({ ver: 'usuarios', que: 'nueva' }); }}>Crear un usuario</Boton>
      {bloqueadas.length > 0 && <Dos valor={ver} alElegir={(v) => { setVer(v); setHasta(DE_A); }} opciones={[['si', `Entran ${personas.length - bloqueadas.length}`], ['no', `Bloqueados ${bloqueadas.length}`]]} />}
      {(base.length > DE_A || q) && <input type="search" className="ce-buscar" placeholder="Buscar por nombre" aria-label="Buscar por nombre" value={q} onChange={(e) => { setQ(e.target.value); setHasta(DE_A); }} />}
      {lista.slice(0, hasta).map((x) => (
        <button key={x.id} type="button" className="ce-fila" onClick={() => abrir(x)}>
          <b>{x.nombre || usuarioVisible(x.id)}</b>
          <span>{(x.permisos || []).map(nombreTrabajo).join(', ')}</span>
        </button>
      ))}
      {!lista.length && !error && <p className="ce-texto">{!personas ? 'Cargando…' : q ? 'No hay nadie con ese nombre.' : 'Todavía no hay nadie. Tocá "Crear un usuario".'}</p>}
      <VerMas quedan={lista.length - hasta} alVer={() => setHasta(hasta + DE_A)} />
    </Pantalla>
  );
}
