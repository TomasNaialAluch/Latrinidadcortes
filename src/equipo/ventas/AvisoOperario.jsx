// La franja de arriba en la app de gerentes: aparece cuando el operario mandó una venta o cargó kilos, y suena.
import { useEffect, useRef, useState } from 'react';
import { destrabar, sonar } from 'mireparto-react/src/compartido/ventas.js';
import { textoDelAviso } from './textos';

const CLAVE = 'trinidad_kilos_vistos_v1';
const REPETIR_MS = 120_000;
const leerVisto = () => { try { return Number(localStorage.getItem(CLAVE)) || 0; } catch { return 0; } };

/** Hasta qué momento ya vio los kilos este celular. Los kilos no se resuelven: con mirarlos alcanza. */
export const useKilosVistos = (cargas) => {
  const [visto, setVisto] = useState(leerVisto);
  const marcar = () => {
    const ultimo = Math.max(visto, ...cargas.map((c) => c.momento));
    if (ultimo <= visto) return;
    try { localStorage.setItem(CLAVE, String(ultimo)); } catch { /* se marca solo mientras está abierta */ }
    setVisto(ultimo);
  };
  return { sinVer: cargas.filter((c) => c.momento > visto), marcar };
};

/**
 * Suena una vez por cada venta y una vez por cada pedido con kilos, aunque le carguen seis cortes. Lo que ya estaba al abrir no
 * suena, salvo las ventas. Mientras quede una venta sin aprobar, se repite cada dos minutos.
 */
export const useSonidoOperario = ({ ventas, cargas, loading }) => {
  const sonaron = useRef(null);
  const hay = ventas.length > 0;
  useEffect(() => {
    window.addEventListener('pointerdown', destrabar);
    return () => window.removeEventListener('pointerdown', destrabar);
  }, []);
  useEffect(() => {
    if (loading) return;
    const claves = [...ventas.map((v) => `v${v.id}`), ...cargas.map((c) => `k${c.id}`)];
    const primera = !sonaron.current;
    sonaron.current ||= new Set();
    const nuevas = claves.filter((k) => !sonaron.current.has(k));
    nuevas.forEach((k) => sonaron.current.add(k));
    if (nuevas.some((k) => !primera || k[0] === 'v')) sonar();
  }, [ventas, cargas, loading]);
  useEffect(() => {
    if (!hay) return undefined;
    const t = setInterval(sonar, REPETIR_MS);
    return () => clearInterval(t);
  }, [hay]);
};

export default function AvisoOperario({ ventas, sinVer, alAbrir }) {
  const texto = textoDelAviso(ventas, sinVer.length);
  if (!texto) return null;
  return <button type="button" className="gv-aviso" role="status" onClick={() => alAbrir(ventas.length ? 'ventas' : 'kilos')}><span>{texto}</span><span>Ver</span></button>;
}
