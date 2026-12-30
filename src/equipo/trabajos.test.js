import { describe, expect, it } from 'vitest';
import { trabajosDe } from './trabajos';

describe('trabajosDe', () => {
  it('cada uno recibe solo lo suyo', () => {
    expect(trabajosDe({ esGerente: true })).toEqual(['gerente']);
    expect(trabajosDe({ permisos: ['gerente'] })).toEqual(['gerente']);
    expect(trabajosDe({ permisos: ['kilos'] })).toEqual(['operario']);
    expect(trabajosDe({ permisos: ['chofer'] })).toEqual(['chofer']);
    expect(trabajosDe({ permisos: ['chofer', 'kilos'] })).toEqual(['operario', 'chofer']);
  });
  it('quien solo factura o arma repartos trabaja en la compu; sin permisos, nada', () => {
    expect(trabajosDe({ permisos: ['facturar', 'reparto'] })).toEqual([]);
    expect(trabajosDe()).toEqual([]);
  });
});
