import { describe, expect, it } from 'vitest';
import { aTexto, kilos, textoDelAviso } from './textos';

const v = (nombre) => ({ revision: { nombre } });
describe('textos de ventas', () => {
  it('la franja junta todo en una línea', () => {
    expect(textoDelAviso([], 0)).toBe('');
    expect(textoDelAviso([v('Juan')], 0)).toBe('Juan mandó 1 venta');
    expect(textoDelAviso([v('Juan'), v('Juan')], 1)).toBe('Juan mandó 2 ventas y hay kilos nuevos en 1 pedido');
    expect(textoDelAviso([v('Juan'), v('Ema')], 0)).toBe('El equipo mandó 2 ventas');
    expect(textoDelAviso([], 3)).toBe('Kilos nuevos en 3 pedidos');
  });
  it('los kilos van con coma', () => {
    expect(aTexto(12.5)).toBe('12,5');
    expect(kilos(12.5)).toBe('12,5 kg');
  });
});
