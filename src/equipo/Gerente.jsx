// La app de los gerentes en el celular: el asistente y, arriba, el aviso de lo que mandó o cargó el operario y de cómo va el
// reparto. El servidor revisa en cada pedido quién es, y cada tarjeta se confirma con los permisos de quien está conectado.
import { useCallback, useState } from 'react';
import { interpretar, preguntar } from 'mireparto-react/src/compartido/gerente.js';
import { salir } from 'mireparto-react/src/compartido/sesion.js';
import { getLocalDateString, useVentasOperario } from 'mireparto-react/src/compartido/ventas.js';
import PantallaCelu from './PantallaCelu';
import { olvidarCharla } from './charlaGuardada';
import { usePaso } from './usePaso';
import AvisoOperario, { useKilosVistos, useSonidoOperario } from './ventas/AvisoOperario';
import VentasGerente from './ventas/VentasGerente';
import { useNovedadesReparto } from 'mireparto-react/src/compartido/reparto.js';
import AvisoReparto, { useRepartoVisto, useSonidoReparto } from './reparto/AvisoReparto';
import RepartoGerente from './reparto/RepartoGerente';

export default function Gerente() {
  const chat = useCallback(({ mensajes, pantalla }) => preguntar({ mensajes, pantalla, motor: 'rapido' }), []);
  const pasos = usePaso();
  const operario = useVentasOperario(getLocalDateString());
  const borradores = useState({});
  const { sinVer, marcar } = useKilosVistos(operario.cargas);
  useSonidoOperario(operario);
  const reparto = useNovedadesReparto(getLocalDateString());
  const visto = useRepartoVisto(reparto.novedades);
  useSonidoReparto(reparto);
  const enVentas = ['ventas', 'kilos'].includes(pasos.paso.ver);
  const enReparto = pasos.paso.ver === 'reparto';
  return (
    <>
      {enReparto && <RepartoGerente datos={reparto} alVer={visto.marcar} volver={pasos.volver} />}
      {enVentas && <VentasGerente {...pasos} datos={operario} borradores={borradores} alVerKilos={marcar} />}
      {/* El asistente queda armado aunque no se vea: al volver sigue la charla y lo que estaba sin confirmar. */}
      <div className="gv" hidden={enVentas || enReparto}>
        <AvisoOperario ventas={operario.ventas} sinVer={sinVer} alAbrir={(ver) => { if (ver === 'kilos') marcar(); pasos.ir({ ver }); }} />
        <AvisoReparto sinVer={visto.sinVer} alAbrir={() => { visto.marcar(); pasos.ir({ ver: 'reparto' }); }} />
        <PantallaCelu chat={chat} interpretar={interpretar} alSalir={() => { olvidarCharla(); salir(); }} />
      </div>
    </>
  );
}
