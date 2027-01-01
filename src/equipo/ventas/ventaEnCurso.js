// La venta que el operario está armando queda guardada en el celular: si entra una llamada o se cierra la página, sigue ahí.
import { useEffect, useState } from 'react';
import { nuevoIdVenta } from 'mireparto-react/src/compartido/operario.js';

const CLAVE = 'trinidad_venta_en_curso_v1';
const nueva = () => ({ id: nuevoIdVenta(), items: [], cliente: null });
const guardada = (dueno) => {
  try { const v = JSON.parse(localStorage.getItem(CLAVE)); return v?.id && v.dueno === dueno && Array.isArray(v.items) ? v : null; } catch { return null; }
};

/** { venta: { id, items: [{ corteId, texto, kg }], cliente: { id, nombre, sinFicha } | null }, cambiar, vaciar } */
export const useVentaEnCurso = (dueno) => {
  const [venta, setVenta] = useState(() => guardada(dueno) || nueva());
  useEffect(() => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ ...venta, dueno })); } catch { /* sigue en pantalla */ }
  }, [venta, dueno]);
  return { venta, cambiar: (c) => setVenta((v) => ({ ...v, ...c(v) })), vaciar: () => setVenta(nueva()) };
};
