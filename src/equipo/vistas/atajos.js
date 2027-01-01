// Pedidos que se entienden sin la IA, así contestan en el momento: "mostrame la grilla", "la lista de mañana", "pedidos del
// reparto 2". Solo si la frase dice eso y nada más: ante cualquier otra palabra (un cliente, la tele) contesta la IA.
const limpio = (t) => String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[¿?¡!.,]/g, ' ').replace(/\s+/g, ' ').trim();
const FRASE = /^(?:(?:mostra(?:me|r)?|mostrarme|muestra(?:me)?|dame|pasame|abri(?:me)?|quiero ver|ver|a ver|veamos)\s+)?(?:(?:la|las|los|el)\s+)?(grilla|lista|pedidos)(?:\s+de(?:\s+los)?\s+pedidos)?((?:\s+(?:de|del|para|en)(?:\s+el)?\s+(?:hoy|manana|reparto\s+\d{1,2}))*)(?:\s+por favor)?$/;

/** { forma, dia: 0 | 1, reparto: número o null } o null si tiene que contestar la IA. */
export const entenderSolo = (texto) => {
  const m = FRASE.exec(limpio(texto));
  if (!m) return null;
  return { forma: m[1] === 'lista' ? 'lista' : 'grilla', dia: /\bmanana\b/.test(m[2]) ? 1 : 0, reparto: Number(/reparto (\d+)/.exec(m[2])?.[1]) || null };
};
