// Lo que la app de los clientes le suma a "Mi cuenta" de la página: guardar los comprobantes en las fotos y el botón "atrás".
import { alTocarAtras, recibirDescargas } from './celular';

recibirDescargas();
alTocarAtras(() => {
  const abierto = document.querySelector('dialog[open]');
  if (abierto) { abierto.close(); return true; }
  // En la primera pantalla no hay a dónde volver, aunque en el historial haya quedado el paso de ingresar.
  if (document.querySelector('[data-vista="inicio"]:not([hidden]), [data-vista="ingreso"]:not([hidden])') || !window.history.state?.cuenta) return false;
  window.history.back();
  return true;
});
