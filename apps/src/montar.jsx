// La puerta de las apps del equipo: entrar una vez, revisar que sea su app y mostrar sus pantallas, que son las de la página.
// Qué puede ver cada uno lo deciden las reglas de la base y las funciones: acá solo se muestra lo que corresponde.
import '@fontsource/montserrat/400.css';
import '@fontsource/montserrat/600.css';
import '@fontsource/montserrat/700.css';
import '@fontsource/montserrat/800.css';
import './app.css';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, useSearchParams } from 'react-router-dom';
import { ES_PRUEBA, FirebaseProvider, salir, useFirebase } from 'mireparto-react/src/compartido/sesion.js';
import Entrar from '../../app-chofer/src/Entrar';
import { Boton, Pantalla } from '../../src/equipo/ui';
import { alTocarAtras, recibirDescargas } from './celular';

/** `Pagina`: sus pantallas. `puede(acceso)`: si es su app. `conSalir`: la página ya trae su propio botón para salir. */
export const montar = ({ titulo, frase, ajena, puede, Pagina, conSalir = false }) => {
  const Salir = () => <div className="ce-salir"><Boton clase="chico" onClick={() => salir()}>Salir de mi cuenta</Boton></div>;
  const Mensaje = ({ texto, children }) => <Pantalla titulo={titulo}><p className="ce-titulo" role="status">{texto}</p>{children}</Pantalla>;
  const deNuevo = () => window.location.replace('/');

  const Puerta = () => {
    const { user, loading, revisandoAcceso, sinAcceso, sesionCerrada, acceso, error } = useFirebase();
    const [params] = useSearchParams();
    if (error) return <Mensaje texto="No se pudo abrir."><Boton clase="fuerte" onClick={deNuevo}>Probar de nuevo</Boton></Mensaje>;
    if (sesionCerrada) return <Mensaje texto="Un gerente cerró tu sesión en este celular."><Boton clase="fuerte" onClick={deNuevo}>Volver a entrar</Boton></Mensaje>;
    if (loading) return <Mensaje texto="Un momento…" />;
    if (!user) return <Entrar titulo={titulo} frase={frase} />;
    if (revisandoAcceso) return <Mensaje texto="Un momento…" />;
    if (sinAcceso) return <Mensaje texto="Ahora no podés entrar."><p className="ce-texto">Puede ser que estés fuera de tu horario. Si no es eso, hablá con un gerente.</p><Salir /></Mensaje>;
    if (!acceso.listo) return <Mensaje texto="No hay señal."><Boton clase="fuerte" onClick={deNuevo}>Probar de nuevo</Boton></Mensaje>;
    if (!puede(acceso)) return <Mensaje texto={ajena}><p className="ce-texto">Si te la tienen que habilitar, hablá con un gerente.</p><Salir /></Mensaje>;
    return (
      <>
        <Pagina />
        {!conSalir && [...params].length === 0 && <div className="ce ce-pie"><div className="ce-cuerpo"><Salir /></div></div>}
      </>
    );
  };

  recibirDescargas();
  alTocarAtras(() => { if (!window.location.search) return false; window.history.back(); return true; });
  createRoot(document.getElementById('app')).render(
    <FirebaseProvider app="trinidad">
      <BrowserRouter>
        {ES_PRUEBA && <div className="ce-prueba" role="note">Prueba: datos de mentira</div>}
        <Puerta />
      </BrowserRouter>
    </FirebaseProvider>,
  );
};
