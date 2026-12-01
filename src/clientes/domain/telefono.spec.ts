// RN-16 / RN-17: el mismo número, escrito de distintas formas, queda igual.
import { normalizarTelefono } from './telefono';

describe('Normalización de teléfono (RN-17)', () => {
  it.each([
    '341 555 1234',
    '3415551234',
    '0341 15 555-1234',
    '(0341) 155-551234',
    '341 15 5551234',
    '+54 9 341 555 1234',
    '+54 341 555 1234',
    '54 9 341 5551234',
  ])('"%s" se guarda como +5493415551234', (entrada) => {
    expect(normalizarTelefono(entrada)).toEqual({
      ok: true,
      valor: '+5493415551234',
    });
  });

  it('respeta las características de 2 y 4 dígitos', () => {
    expect(normalizarTelefono('011 15 4444 5555')).toEqual({
      ok: true,
      valor: '+5491144445555',
    });
    expect(normalizarTelefono('03464 15 44 5566')).toEqual({
      ok: true,
      valor: '+5493464445566',
    });
  });

  it('deja tal cual un número de otro país escrito con +', () => {
    expect(normalizarTelefono('+598 99 123 456')).toEqual({
      ok: true,
      valor: '+59899123456',
    });
  });

  it('rechaza un número sin característica o vacío', () => {
    expect(normalizarTelefono('555 1234').ok).toBe(false);
    expect(normalizarTelefono('  ')).toEqual({
      ok: false,
      error: 'El teléfono es obligatorio.',
    });
  });
});
