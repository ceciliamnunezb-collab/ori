// Reglas del catálogo de servicios: duración (RN-14), precio "a consultar"
// (RN-05) y días de seguimiento (RN-07).
import { validarServicio, vigenteEn } from './servicio';

const base = { nombre: 'Corte', duracionMin: 40, precio: 15000 };

describe('Validación de servicios', () => {
  it('acepta un servicio completo', () => {
    const r = validarServicio({
      ...base,
      categoria: ' Cortes ',
      diasSeguimiento: 20,
    });
    expect(r.errores).toEqual([]);
    expect(r.datos).toEqual({
      nombre: 'Corte',
      descripcion: null,
      categoria: 'Cortes',
      duracionMin: 40,
      precio: 15000,
      visibilidadPrecio: 'PUBLICO',
      diasSeguimiento: 20,
      activo: true,
      esCombo: false,
      incluye: [],
      vigenteDesde: null,
      vigenteHasta: null,
    });
  });

  it('guarda la descripción sin espacios de más y la limita a 500', () => {
    expect(
      validarServicio({ ...base, descripcion: '  Lavado, secado y brushing ' })
        .datos.descripcion,
    ).toBe('Lavado, secado y brushing');
    expect(
      validarServicio({ ...base, descripcion: '   ' }).datos.descripcion,
    ).toBeNull();
    expect(
      validarServicio({ ...base, descripcion: 'x'.repeat(501) }).errores,
    ).toContain('La descripción puede tener hasta 500 caracteres.');
  });

  it('sin precio queda "a consultar" (RN-05)', () => {
    const r = validarServicio({
      ...base,
      precio: '',
      visibilidadPrecio: 'PUBLICO',
    });
    expect(r.errores).toEqual([]);
    expect(r.datos.precio).toBeNull();
    expect(r.datos.visibilidadPrecio).toBe('A_CONSULTAR');
  });

  it.each([0, 3, 42, 605, 1.5])('rechaza una duración de %p minutos', (d) => {
    expect(validarServicio({ ...base, duracionMin: d }).errores[0]).toContain(
      'duración',
    );
  });

  it('rechaza precio cero o negativo y seguimiento fuera de rango', () => {
    const r = validarServicio({ ...base, precio: -1, diasSeguimiento: 400 });
    expect(r.errores).toHaveLength(2);
  });

  it('puede quedar inactivo (RN-12)', () => {
    expect(validarServicio({ ...base, activo: false }).datos.activo).toBe(
      false,
    );
  });

  describe('combos', () => {
    const combo = { ...base, esCombo: true, incluye: ['a', 'b'] };

    it('pide al menos dos servicios distintos y precio', () => {
      expect(validarServicio({ ...combo, incluye: ['a'] }).errores).toContain(
        'El combo tiene que incluir al menos dos servicios.',
      );
      expect(
        validarServicio({ ...combo, incluye: ['a', 'a'] }).errores,
      ).toContain('Un servicio no se puede repetir en el combo.');
      expect(validarServicio({ ...combo, precio: '' }).errores).toContain(
        'El combo tiene que tener precio.',
      );
    });

    it('controla la vigencia', () => {
      expect(
        validarServicio({
          ...combo,
          vigenteDesde: '2026-12-01',
          vigenteHasta: '2026-12-31',
        }).errores,
      ).toEqual([]);
      expect(
        validarServicio({
          ...combo,
          vigenteDesde: '2026-12-31',
          vigenteHasta: '2026-12-01',
        }).errores,
      ).toContain('La vigencia termina antes de empezar.');
      expect(
        validarServicio({ ...combo, vigenteHasta: '2026-02-30' }).errores,
      ).toContain('La vigencia tiene que ser una fecha válida.');
    });

    it('un servicio simple no guarda servicios incluidos', () => {
      expect(
        validarServicio({ ...base, incluye: ['a', 'b'] }).datos.incluye,
      ).toEqual([]);
    });
  });

  it('vigenteEn: sin vigencia siempre; con vigencia, dentro del rango', () => {
    const v = { vigenteDesde: '2026-12-01', vigenteHasta: '2026-12-31' };
    expect(
      vigenteEn({ vigenteDesde: null, vigenteHasta: null }, '2027-01-01'),
    ).toBe(true);
    expect(vigenteEn(v, '2026-12-31')).toBe(true);
    expect(vigenteEn(v, '2027-01-01')).toBe(false);
    expect(vigenteEn(v, '2026-11-30')).toBe(false);
  });
});
