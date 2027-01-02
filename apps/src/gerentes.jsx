// "Trinidad Gerentes": el asistente, lo del operario y cómo va el reparto.
import Gerente from '../../src/equipo/Gerente';
import { trabajosDe } from '../../src/equipo/trabajos';
import { montar } from './montar';

montar({
  titulo: 'Gerentes', frase: 'Entrá con tu usuario de gerente', ajena: 'Esta app es para los gerentes.',
  puede: (acceso) => trabajosDe(acceso).includes('gerente'), Pagina: Gerente, conSalir: true,
});
