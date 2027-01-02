// "Trinidad Operarios": cargar kilos, vender y contar la cámara. Un gerente también puede usarla.
import Operario from '../../src/equipo/Operario';
import { trabajosDe } from '../../src/equipo/trabajos';
import { montar } from './montar';

montar({
  titulo: 'Mi trabajo', frase: 'Entrá para empezar', ajena: 'Esta app es para los operarios.',
  puede: (acceso) => trabajosDe(acceso).some((t) => t === 'operario' || t === 'gerente'), Pagina: Operario,
});
