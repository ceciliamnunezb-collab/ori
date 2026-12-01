// Reglas del catálogo de servicios: duración (RN-14), precio "a consultar"
// (RN-05) y días de seguimiento (RN-07).
import { validarServicio } from './servicio';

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
      categoria: 'Cortes',
      duracionMin: 40,
      precio: 15000,
      visibilidadPrecio: 'PUBLICO',
      diasSeguimiento: 20,
      activo: true,
    });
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
});
