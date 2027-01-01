// La franja de la app de gerentes con lo último que informó el chofer. Suena cuando entrega o cuando no pudo entregar.
import { useEffect, useRef, useState } from 'react';
import { destrabar, sonar } from 'mireparto-react/src/compartido/ventas.js';

const CLAVE = 'trinidad_reparto_visto_v1';
const leerVisto = () => { try { return Number(localStorage.getItem(CLAVE)) || 0; } catch { return 0; } };

/** Lo que este celular todavía no miró. */
export const useRepartoVisto = (novedades) => {
  const [visto, setVisto] = useState(leerVisto);
  const marcar = () => {
    const ultimo = novedades[0]?.momento || 0;
    if (ultimo <= visto) return;
    try { localStorage.setItem(CLAVE, String(ultimo)); } catch { /* vale mientras está abierta */ }
    setVisto(ultimo);
  };
  return { sinVer: novedades.filter((n) => n.momento > visto), marcar };
};

/** Una vez por cada entrega. Lo que ya estaba al abrir no suena. */
export const useSonidoReparto = ({ novedades, loading }) => {
  const sonaron = useRef(null);
  useEffect(() => {
    window.addEventListener('pointerdown', destrabar);
    return () => window.removeEventListener('pointerdown', destrabar);
  }, []);
  useEffect(() => {
    if (loading) return;
    const claves = novedades.filter((n) => n.tipo !== 'camino').map((n) => `${n.id}${n.texto}`);
    const nuevas = sonaron.current ? claves.filter((k) => !sonaron.current.has(k)) : [];
    sonaron.current = new Set([...(sonaron.current || []), ...claves]);
    if (nuevas.length) sonar();
  }, [novedades, loading]);
};

export default function AvisoReparto({ sinVer, alAbrir }) {
  const n = sinVer[0];
  if (!n) return null;
  return <button type="button" className="gv-aviso" role="status" onClick={alAbrir}><span>{n.cliente}: {n.texto.toLowerCase()}.{n.detalle && ` ${n.detalle}.`}</span><span>Ver</span></button>;
}
