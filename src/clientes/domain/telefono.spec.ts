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

  it('controla el largo según el país (10 dígitos después del +1)', () => {
    expect(normalizarTelefono('+1 212 453 6987')).toEqual({
      ok: true,
      valor: '+12124536987',
    });
    expect(normalizarTelefono('+1 213 5454')).toEqual({
      ok: false,
      error: 'Un número de Estados Unidos tiene 10 dígitos después del +1.',
    });
    expect(normalizarTelefono('+55 11 91234 5678').ok).toBe(true); // Brasil 11
    expect(normalizarTelefono('+55 11 1234 5678').ok).toBe(true); // Brasil 10
    expect(normalizarTelefono('+55 11 123 456').ok).toBe(false);
  });

  it('a un país que no está en la lista solo le controla el largo general', () => {
    expect(normalizarTelefono('+81 90 1234 5678').ok).toBe(true); // Japón
    expect(normalizarTelefono('+81 123').ok).toBe(false);
  });
});
