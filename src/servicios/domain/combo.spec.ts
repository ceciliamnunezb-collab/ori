// Composite: el combo responde como un servicio y sabe lo que suman los suyos
import { Combo, ServicioSimple } from './combo';

const color = new ServicioSimple('Color', 90, 60000);
const corte = new ServicioSimple('Corte', 40, 15000);
const peinado = new ServicioSimple('Peinado', 30, null);

describe('Combo (Composite)', () => {
  it('tiene duración y precio propios, como cualquier servicio', () => {
    const combo = new Combo('Diciembre', [color, corte], 120, 65000);
    expect(combo.duracionMin()).toBe(120);
    expect(combo.precio()).toBe(65000);
  });

  it('sugiere la duración sumando sus servicios', () => {
    expect(new Combo('X', [color, corte], 120, 65000).duracionSugerida()).toBe(
      130,
    );
  });

  it('calcula el precio por separado y el ahorro', () => {
    const combo = new Combo('X', [color, corte], 130, 65000);
    expect(combo.precioPorSeparado()).toBe(75000);
    expect(combo.ahorro()).toBe(10000);
  });

  it('sin precio de referencia si algún servicio es a consultar', () => {
    const combo = new Combo('X', [corte, peinado], 70, 20000);
    expect(combo.precioPorSeparado()).toBeNull();
    expect(combo.ahorro()).toBe(0);
  });
});
