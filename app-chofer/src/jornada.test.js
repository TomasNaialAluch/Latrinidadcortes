import { describe, expect, it } from 'vitest';
import { corresponde, debeCortar } from './jornada';

const H = 3600_000;
describe('la ubicación es solo durante el reparto', () => {
  it('se corta una hora después de la última entrega, o a las 14 horas', () => {
    expect(debeCortar({ desde: 0, termino: 0, ahora: 8 * H })).toBe(false);
    expect(debeCortar({ desde: 0, termino: 5 * H, ahora: 5.5 * H })).toBe(false);
    expect(debeCortar({ desde: 0, termino: 5 * H, ahora: 6.1 * H })).toBe(true);
    expect(debeCortar({ desde: 0, termino: 0, ahora: 14.1 * H })).toBe(true);
  });
  it('si Android cerró la app, sigue solo con el mismo reparto y el mismo día', () => {
    const g = { repartoId: 'r1', fecha: '2027-01-02', desde: 0 };
    expect(corresponde(g, 'r1', '2027-01-02')).toBe(true);
    expect(corresponde(g, 'r2', '2027-01-02')).toBe(false);
    expect(corresponde(g, 'r1', '2027-01-03')).toBe(false);
    expect(corresponde(null, undefined, '2027-01-02')).toBe(false);
  });
});
