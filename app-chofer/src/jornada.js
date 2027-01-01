// Cuándo se comparte la ubicación y cuándo se corta sola. Lógica pura.
const HORA = 3600_000;
export const MAXIMO_MS = 14 * HORA; // nadie reparte más que esto: se olvidó de tocar "Terminar"
export const VUELTA_MS = 1 * HORA; // después de la última entrega, para la vuelta al negocio

/** ¿Lo que había quedado en curso es de este reparto y de hoy? */
export const corresponde = (guardado, repartoId, fecha) => !!repartoId && guardado?.repartoId === repartoId && guardado.fecha === fecha;

/** Para que nunca se siga a nadie fuera del reparto, aunque se olvide de terminarlo. `termino`: cuándo entregó lo último (o 0). */
export const debeCortar = ({ desde, termino, ahora }) => ahora - desde > MAXIMO_MS || (termino > 0 && ahora - termino > VUELTA_MS);
