// La app instalada del chofer: entrar una vez y ver el reparto. Las pantallas son las mismas de la página (src/equipo/Chofer.jsx).
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/montserrat/800.css';
import './app.css';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useSearchParams } from 'react-router-dom';
import { App as Celular } from '@capacitor/app';
import { ES_PRUEBA, FirebaseProvider, useFirebase } from 'mireparto-react/src/compartido/sesion.js';
import { salirDeLaApp } from 'mireparto-react/src/compartido/chofer.js';
import Chofer from '../../src/equipo/Chofer';
import { Boton, Pantalla } from '../../src/equipo/ui';
import Entrar from './Entrar';
import { alTocarAviso, avisar, useUbicacion } from './celular';

const APP = { instalada: true, useUbicacion, avisar, alTocarAviso };
const ACCESO = 'chofer_acceso'; // { uid, nombre }: quién entró, para poder abrir la app sin señal
const leer = () => { try { return JSON.parse(localStorage.getItem(ACCESO)); } catch { return null; } };

// El "atrás" de Android vuelve un paso; en la primera pantalla la app queda atrás, sin cerrarse, para no cortar la ubicación.
Celular.addListener('backButton', ({ canGoBack }) => { if (canGoBack && window.location.search) window.history.back(); else Celular.minimizeApp(); });

function Salir() {
  const [texto, setTexto] = useState('');
  const salir = async () => {
    setTexto('Un momento…');
    try {
      await salirDeLaApp();
      localStorage.removeItem(ACCESO);
      window.location.replace('/');
    } catch (e) { setTexto(e.message === 'sin-mandar' ? 'Todavía hay cosas sin mandar. Esperá a tener señal y probá de nuevo.' : 'No se pudo salir. Probá de nuevo.'); }
  };
  return <div className="ce-salir">{texto && <p className="ce-texto" role="status">{texto}</p>}<Boton clase="chico" onClick={salir}>Salir de mi cuenta</Boton></div>;
}

const Mensaje = ({ titulo, children }) => <Pantalla titulo="Reparto"><p className="ce-titulo" role="status">{titulo}</p>{children}</Pantalla>;

function Reparto() {
  const { user, loading, revisandoAcceso, sinAcceso, sesionCerrada, acceso, error } = useFirebase();
  const [params] = useSearchParams();
  const esChofer = acceso.listo && acceso.permisos.includes('chofer');
  useEffect(() => { if (user && esChofer) localStorage.setItem(ACCESO, JSON.stringify({ uid: user.uid, nombre: acceso.nombre })); }, [user, esChofer, acceso.nombre]);
  const rechazado = sinAcceso || sesionCerrada || (acceso.listo && !esChofer);
  useEffect(() => { if (rechazado) localStorage.removeItem(ACCESO); }, [rechazado]);

  if (error) return <Mensaje titulo="No se pudo abrir."><Boton clase="fuerte" onClick={() => window.location.reload()}>Probar de nuevo</Boton></Mensaje>;
  if (sesionCerrada) return <Mensaje titulo="Un gerente cerró tu sesión en este celular."><Boton clase="fuerte" onClick={() => window.location.replace('/')}>Volver a entrar</Boton></Mensaje>;
  if (loading) return <Mensaje titulo="Un momento…" />;
  if (!user) return <Entrar />;
  if (sinAcceso) return <Mensaje titulo="Ahora no podés entrar."><p className="ce-texto">Puede ser que estés fuera de tu horario. Si no es eso, hablá con un gerente.</p><Salir /></Mensaje>;
  if (acceso.listo && !esChofer) return <Mensaje titulo="Esta app es para los choferes."><p className="ce-texto">Pedile a un gerente el permiso de chofer.</p><Salir /></Mensaje>;
  // Sin señal la base no contesta quién es: vale lo último que contestó en este celular. Lo que anote igual lo revisa la base.
  const guardado = leer();
  const conocido = esChofer ? acceso : guardado?.uid === user.uid ? { ...acceso, nombre: guardado.nombre } : null;
  if (!conocido) {
    return revisandoAcceso ? <Mensaje titulo="Un momento…" />
      : <Mensaje titulo="No hay señal."><Boton clase="fuerte" onClick={() => window.location.reload()}>Probar de nuevo</Boton></Mensaje>;
  }
  return (
    <>
      <Chofer app={APP} acceso={conocido} />
      {[...params].length === 0 && <div className="ce ce-pie"><div className="ce-cuerpo"><Salir /></div></div>}
    </>
  );
}

createRoot(document.getElementById('app')).render(
  <FirebaseProvider app="trinidad">
    <BrowserRouter>
      {ES_PRUEBA && <div className="ce-prueba" role="note">Prueba: datos de mentira</div>}
      <Reparto />
    </BrowserRouter>
  </FirebaseProvider>,
);
