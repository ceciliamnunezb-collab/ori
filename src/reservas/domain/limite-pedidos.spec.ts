import { LimiteDePedidos } from './limite-pedidos';

describe('Límite de pedidos del portal', () => {
  it('deja pedir hasta el máximo y vuelve a dejar pasado el rato', () => {
    const limite = new LimiteDePedidos(2, 60_000);
    expect(limite.permitir('1.1.1.1', 0)).toBe(true);
    expect(limite.permitir('1.1.1.1', 1000)).toBe(true);
    expect(limite.permitir('1.1.1.1', 2000)).toBe(false);
    expect(limite.permitir('2.2.2.2', 2000)).toBe(true); // otra dirección
    expect(limite.permitir('1.1.1.1', 61_000)).toBe(true);
  });
});
