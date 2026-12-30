// La parte del equipo (operarios, choferes y gerentes) en el celular. Se llega desde /cuenta, después de ingresar.
// Cada pantalla es un archivo aparte que se baja recién cuando se sabe quién es: un cliente nunca baja nada de esto, y un
// operario no baja lo del gerente.
import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useSearchParams } from 'react-router-dom';
import { ES_PRUEBA, FirebaseProvider, salir, useFirebase } from 'mireparto-react/src/compartido/sesion.js';
import { trabajosDe } from './trabajos';
import { Boton, Pantalla } from './ui';

const PANTALLAS = {
  operario: { nombre: 'Kilos y cámara', Pagina: lazy(() => import('./Operario')) },
  chofer: { nombre: 'Mis entregas', Pagina: lazy(() => import('./Chofer')) },
  gerente: { nombre: 'Asistente', Pagina: lazy(() => import('./Gerente')) },
};
const Espera = ({ children = 'Un momento…' }) => <Pantalla titulo="La Trinidad"><p className="ce-texto" role="status">{children}</p></Pantalla>;
const Salir = () => <div className="ce-salir"><Boton clase="chico" onClick={salir}>Salir de mi cuenta</Boton></div>;

function Equipo() {
  const { user, loading, revisandoAcceso, sinAcceso, sesionCerrada, acceso, error } = useFirebase();
  const [elegido, setElegido] = useState(null);
  const [params] = useSearchParams();
  // Se ingresa siempre por /cuenta: quien no ingresó, salió o es un cliente, va ahí.
  const afuera = !loading && !error && !sesionCerrada && (!user || user.isAnonymous);
  useEffect(() => { if (afuera) window.location.replace('/cuenta'); }, [afuera]);

  if (error) return <Espera>No se pudo conectar. Fijate si hay señal y volvé a abrir la página.</Espera>;
  if (sesionCerrada) {
    return (
      <Pantalla titulo="La Trinidad">
        <p className="ce-titulo">Un gerente cerró tu sesión en este aparato.</p>
        <Boton clase="fuerte" onClick={() => window.location.assign('/cuenta')}>Volver a entrar</Boton>
      </Pantalla>
    );
  }
  if (loading || afuera || revisandoAcceso) return <Espera />;
  if (sinAcceso) {
    return (
      <Pantalla titulo="La Trinidad">
        <p className="ce-titulo">Ahora no podés entrar.</p>
        <p className="ce-texto">Puede ser que estés fuera de tu horario. Si no es eso, hablá con un gerente.</p>
        <Boton onClick={() => window.location.assign('/cuenta')}>Soy cliente</Boton>
        <Salir />
      </Pantalla>
    );
  }
  if (!acceso.listo) {
    return <Pantalla titulo="La Trinidad"><p className="ce-titulo">No hay señal.</p><Boton clase="fuerte" onClick={() => window.location.reload()}>Probar de nuevo</Boton></Pantalla>;
  }
  const trabajos = trabajosDe(acceso);
  if (!trabajos.length) {
    return (
      <Pantalla titulo="La Trinidad">
        <p className="ce-titulo">Tu trabajo se hace en la compu.</p>
        <p className="ce-texto">Entrá a Mi Reparto con este mismo usuario.</p>
        <Salir />
      </Pantalla>
    );
  }
  const trabajo = trabajos.length === 1 ? trabajos[0] : elegido;
  if (!trabajo) {
    return (
      <Pantalla titulo="La Trinidad">
        <h2 className="ce-titulo">¿Qué vas a hacer?</h2>
        {trabajos.map((t) => <Boton key={t} clase="fuerte alto" onClick={() => setElegido(t)}>{PANTALLAS[t].nombre}</Boton>)}
        <Salir />
      </Pantalla>
    );
  }
  const { Pagina } = PANTALLAS[trabajo];
  const alPrincipio = [...params].length === 0;
  return (
    <Suspense fallback={<Espera />}>
      <Pagina />
      {/* El asistente del gerente tiene su propio "Salir" */}
      {trabajo !== 'gerente' && alPrincipio && (
        <div className="ce ce-pie"><div className="ce-cuerpo">
          {trabajos.length > 1 && <Boton clase="chico" onClick={() => setElegido(null)}>Hacer otra cosa</Boton>}
          <Salir />
        </div></div>
      )}
    </Suspense>
  );
}

createRoot(document.getElementById('equipo')).render(
  <FirebaseProvider app="trinidad">
    <BrowserRouter>
      {ES_PRUEBA && <div className="ce-prueba" role="note">Prueba: datos de mentira</div>}
      <Equipo />
    </BrowserRouter>
  </FirebaseProvider>
);
