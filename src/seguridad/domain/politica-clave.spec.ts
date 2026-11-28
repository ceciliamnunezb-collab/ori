// RN-34: al menos 8 caracteres, una letra y un número.
import { PoliticaClave } from './politica-clave';

describe('RN-34: política de clave', () => {
  it('acepta una clave que cumple todo', () => {
    expect(PoliticaClave.validar('Ori2026!')).toEqual([]);
  });

  it('valores límite del largo: 7 no alcanza, 8 sí', () => {
    expect(PoliticaClave.validar('abc1234')).toHaveLength(1);
    expect(PoliticaClave.validar('abcd1234')).toEqual([]);
  });

  it('rechaza sin números y sin letras', () => {
    expect(PoliticaClave.validar('solamenteletras')).toEqual([
      'La clave debe tener al menos un número.',
    ]);
    expect(PoliticaClave.validar('12345678')).toEqual([
      'La clave debe tener al menos una letra.',
    ]);
  });

  it('una clave vacía informa los tres problemas', () => {
    expect(PoliticaClave.validar('')).toHaveLength(3);
  });
});
