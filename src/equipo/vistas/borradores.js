// Los kilos que se están escribiendo, guardados en este celular letra por letra hasta que la base confirma que los tiene.
// Si se corta la señal o se cierra la app, al volver siguen ahí. `antes`: lo que decía la base cuando se empezó a escribir.
const CLAVE = 'trinidad_kilos_sin_guardar';
const DIA_MS = 24 * 3600_000;
const leerTodos = () => { try { return JSON.parse(localStorage.getItem(CLAVE)) || {}; } catch { return {}; } };
const escribir = (todos) => { try { localStorage.setItem(CLAVE, JSON.stringify(todos)); } catch { /* sin lugar: queda solo en la pantalla */ } };
const id = (pedido, renglon) => `${pedido}/${renglon}`;

export const leerBorrador = (pedido, renglon, ahora = Date.now()) => {
  const b = leerTodos()[id(pedido, renglon)];
  return b && ahora - b.en < DIA_MS ? b : null;
};
export const anotarBorrador = (pedido, renglon, texto, antes, ahora = Date.now()) => {
  const vivos = Object.fromEntries(Object.entries(leerTodos()).filter(([, b]) => ahora - b.en < DIA_MS));
  escribir({ ...vivos, [id(pedido, renglon)]: { texto, antes, en: ahora } });
};
export const borrarBorrador = (pedido, renglon) => { const t = leerTodos(); delete t[id(pedido, renglon)]; escribir(t); };
export const olvidarBorradores = () => { try { localStorage.removeItem(CLAVE); } catch { /* nada */ } };
