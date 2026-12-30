// El asistente de los gerentes en el celular. El servidor revisa en cada pedido quién es, y cada tarjeta se confirma con
// los permisos de quien está conectado.
import { useCallback } from 'react';
import { interpretar, preguntar } from 'mireparto-react/src/compartido/gerente.js';
import { salir } from 'mireparto-react/src/compartido/sesion.js';
import PantallaCelu from './PantallaCelu';
import { olvidarCharla } from './charlaGuardada';

export default function Gerente() {
  const chat = useCallback(({ mensajes, pantalla }) => preguntar({ mensajes, pantalla, motor: 'rapido' }), []);
  return <PantallaCelu chat={chat} interpretar={interpretar} alSalir={() => { olvidarCharla(); salir(); }} />;
}
