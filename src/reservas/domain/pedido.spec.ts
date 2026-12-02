import { validarPedido } from './pedido';

describe('Pedido de turno desde el portal', () => {
  it('normaliza el teléfono y limpia los espacios', () => {
    const r = validarPedido({
      servicioId: 's1',
      fechaHora: '2026-12-07T13:00:00.000Z',
      nombre: '  Valentina   Gómez ',
      telefono: '0341 15 555-1234',
      comentario: '  ',
    });
    expect(r.errores).toEqual([]);
    expect(r.pedido).toMatchObject({
      nombre: 'Valentina Gómez',
      telefono: '+5493415551234',
      comentario: null,
    });
  });

  it('acepta varios servicios, sin repetir', () => {
    const r = validarPedido({
      servicioIds: ['s1', 's2', 's1'],
      fechaHora: '2026-12-07T13:00:00.000Z',
      nombre: 'Ana',
      telefono: '341 555 1234',
    });
    expect(r.pedido?.servicioIds).toEqual(['s1', 's2']);
  });

  it('pide servicio, fecha, nombre y teléfono', () => {
    const r = validarPedido({});
    expect(r.pedido).toBeNull();
    expect(r.errores).toHaveLength(4);
  });
});
