// La app de los gerentes en el celular: el asistente y, arriba, el aviso de lo que mandó o cargó el operario y de cómo va el
// reparto. El servidor revisa en cada pedido quién es, y cada tarjeta se confirma con los permisos de quien está conectado.
import { useCallback, useEffect, useState } from 'react';
import { despertar, interpretar, preguntarEnVivo } from 'mireparto-react/src/compartido/gerente.js';
import { salir } from 'mireparto-react/src/compartido/sesion.js';
import { getLocalDateString, useVentasOperario } from 'mireparto-react/src/compartido/ventas.js';
import PantallaCelu from './PantallaCelu';
import { olvidarCharlas } from './charlaGuardada';
import { usePaso } from './usePaso';
import AvisoOperario, { useKilosVistos, useSonidoOperario } from './ventas/AvisoOperario';
import VentasGerente from './ventas/VentasGerente';
import { useNovedadesReparto } from 'mireparto-react/src/compartido/reparto.js';
import AvisoReparto, { useRepartoVisto, useSonidoReparto } from './reparto/AvisoReparto';
import RepartoGerente from './reparto/RepartoGerente';
import UsuariosGerente from './usuarios/UsuariosGerente';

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
  const enUsuarios = pasos.paso.ver === 'usuarios';
  return (
    <>
      {enReparto && <RepartoGerente datos={reparto} alVer={visto.marcar} volver={pasos.volver} />}
      {enUsuarios && <UsuariosGerente {...pasos} />}
      {enVentas && <VentasGerente {...pasos} datos={operario} borradores={borradores} alVerKilos={marcar} />}
      {/* El asistente queda armado aunque no se vea: al volver sigue la charla y lo que estaba sin confirmar. */}
      <div className="gv" hidden={enVentas || enReparto || enUsuarios}>
        <AvisoOperario ventas={operario.ventas} sinVer={sinVer} alAbrir={(ver) => { if (ver === 'kilos') marcar(); pasos.ir({ ver }); }} />
        <AvisoReparto sinVer={visto.sinVer} alAbrir={() => { visto.marcar(); pasos.ir({ ver: 'reparto' }); }} />
        <PantallaCelu chat={chat} interpretar={interpretar} alSalir={() => { olvidarCharlas(); salir(); }} />
      </div>
    </>
  );
}
