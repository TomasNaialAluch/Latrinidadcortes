// El asistente de los gerentes en el celular. El servidor revisa en cada pedido quién es, y cada tarjeta se confirma con
// los permisos de quien está conectado.
import { useCallback, useEffect } from 'react';
import { despertar, interpretar, preguntarEnVivo } from 'mireparto-react/src/compartido/gerente.js';
import { salir } from 'mireparto-react/src/compartido/sesion.js';
import PantallaCelu from './PantallaCelu';
import { olvidarCharlas } from './charlaGuardada';

const SE_DUERME_MS = 10 * 60_000;

export default function Gerente() {
  const chat = useCallback(({ mensajes, pantalla }, alAvanzar) => preguntarEnVivo({ mensajes, pantalla, motor: 'rapido', vistas: true }, alAvanzar), []);
  // Al abrir la app, o volver a ella después de un rato, el servidor se va despertando mientras la persona piensa qué pedir.
  useEffect(() => {
    let ultima = 0;
    const avisar = () => { if (document.visibilityState === 'visible' && Date.now() - ultima > SE_DUERME_MS) { ultima = Date.now(); despertar(); } };
    avisar();
    document.addEventListener('visibilitychange', avisar);
    return () => document.removeEventListener('visibilitychange', avisar);
  }, []);
  return <PantallaCelu chat={chat} interpretar={interpretar} alSalir={() => { olvidarCharlas(); salir(); }} />;
}
