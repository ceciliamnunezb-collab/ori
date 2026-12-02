// Reporte de ingresos: totales, reparto por servicio, filtros y serie.
import {
  armarReporteIngresos,
  inicioDePeriodo,
  repartirImporte,
  type CobroParaReporte,
  type FiltrosIngresos,
} from './reporte-ingresos';

const corte = { id: 's-corte', nombre: 'Corte', precioAplicado: 15000 };
const color = { id: 's-color', nombre: 'Coloración', precioAplicado: 30000 };
const peinado = { id: 's-peinado', nombre: 'Peinado', precioAplicado: null };

function cobro(
  fecha: string,
  importe: number,
  medioPago: CobroParaReporte['medioPago'],
  servicios: CobroParaReporte['servicios'],
): CobroParaReporte {
  return {
    fechaHora: new Date(fecha),
    importe,
    medioPago,
    clienta: 'Valentina Ruiz',
    servicios,
  };
}

const cobros = [
  cobro('2026-11-02T11:00:00', 15000, 'EFECTIVO', [corte]),
  cobro('2026-11-03T15:00:00', 40500, 'TRANSFERENCIA', [corte, color]), // 10 % menos
  cobro('2026-11-12T10:00:00', 8000, 'EFECTIVO', [peinado]),
  cobro('2026-12-01T10:00:00', 15000, 'EFECTIVO', [corte]), // fuera del período
];

const noviembre: FiltrosIngresos = {
  desde: new Date('2026-11-01T00:00:00'),
  hasta: new Date('2026-12-01T00:00:00'),
  medioPago: null,
  servicioId: null,
  agrupar: 'semana',
};

describe('Reparto del importe entre servicios', () => {
  it('es proporcional al precio de cada servicio y suma el total', () => {
    const partes = repartirImporte(cobros[1]);
    expect(partes.map((p) => p.importe)).toEqual([13500, 27000]);
  });

  it('sin precios se reparte en partes iguales', () => {
    const c = cobro('2026-11-01T10:00:00', 9000, 'EFECTIVO', [
      peinado,
      { ...peinado, id: 'x' },
    ]);
    expect(repartirImporte(c).map((p) => p.importe)).toEqual([4500, 4500]);
  });
});

describe('Reporte de ingresos', () => {
  it('suma el período y deja afuera lo que no corresponde', () => {
    const r = armarReporteIngresos(cobros, noviembre);
    expect(r.total).toBe(63500);
    expect(r.cantidad).toBe(3);
    expect(r.promedio).toBe(21166.67);
  });

  it('agrupa por medio de pago y por servicio, de mayor a menor', () => {
    const r = armarReporteIngresos(cobros, noviembre);
    expect(r.porMedioPago).toEqual([
      { medio: 'TRANSFERENCIA', total: 40500, cantidad: 1 },
      { medio: 'EFECTIVO', total: 23000, cantidad: 2 },
    ]);
    expect(r.porServicio).toEqual([
      { id: 's-corte', nombre: 'Corte', total: 28500, cantidad: 2 },
      { id: 's-color', nombre: 'Coloración', total: 27000, cantidad: 1 },
      { id: 's-peinado', nombre: 'Peinado', total: 8000, cantidad: 1 },
    ]);
  });

  it('con filtro de servicio cuenta solo la parte de ese servicio', () => {
    const r = armarReporteIngresos(cobros, {
      ...noviembre,
      servicioId: 's-corte',
    });
    expect(r.total).toBe(28500);
    expect(r.detalle.map((d) => d.importe)).toEqual([15000, 13500]);
  });

  it('filtra por medio de pago', () => {
    const r = armarReporteIngresos(cobros, {
      ...noviembre,
      medioPago: 'EFECTIVO',
    });
    expect(r.total).toBe(23000);
    expect(r.porMedioPago).toHaveLength(1);
  });

  it('arma la serie semanal completa, con ceros', () => {
    const r = armarReporteIngresos(cobros, noviembre);
    expect(r.serie).toEqual([
      { inicio: '2026-10-26', total: 0 },
      { inicio: '2026-11-02', total: 55500 },
      { inicio: '2026-11-09', total: 8000 },
      { inicio: '2026-11-16', total: 0 },
      { inicio: '2026-11-23', total: 0 },
      { inicio: '2026-11-30', total: 0 },
    ]);
  });

  it('agrupa por mes', () => {
    const r = armarReporteIngresos(cobros, {
      ...noviembre,
      hasta: new Date('2027-01-01T00:00:00'),
      agrupar: 'mes',
    });
    expect(r.serie).toEqual([
      { inicio: '2026-11-01', total: 63500 },
      { inicio: '2026-12-01', total: 15000 },
    ]);
  });

  it('un período sin cobros da ceros', () => {
    const r = armarReporteIngresos([], noviembre);
    expect([r.total, r.cantidad, r.promedio]).toEqual([0, 0, 0]);
  });
});

describe('Inicio de período', () => {
  it('la semana empieza el lunes', () => {
    expect(inicioDePeriodo(new Date('2026-11-29T20:00:00'), 'semana')).toEqual(
      new Date('2026-11-23T00:00:00'),
    );
  });
});

describe('transferencias sin verificar', () => {
  it('se cuentan aparte, sin dejar de sumar al total', () => {
    const base = {
      clienta: 'Ana',
      servicios: [{ id: 's', nombre: 'Corte', precioAplicado: 1000 }],
    };
    const r = armarReporteIngresos(
      [
        {
          ...base,
          fechaHora: new Date(2026, 10, 3, 10),
          importe: 1000,
          medioPago: 'TRANSFERENCIA',
          transferenciaVerificada: false,
        },
        {
          ...base,
          fechaHora: new Date(2026, 10, 4, 10),
          importe: 2000,
          medioPago: 'TRANSFERENCIA',
          transferenciaVerificada: true,
        },
        {
          ...base,
          fechaHora: new Date(2026, 10, 5, 10),
          importe: 500,
          medioPago: 'EFECTIVO',
        },
      ],
      {
        desde: new Date(2026, 10, 1),
        hasta: new Date(2026, 11, 1),
        medioPago: null,
        servicioId: null,
        agrupar: 'mes',
      },
    );
    expect(r.total).toBe(3500);
    expect(r.porVerificar).toEqual({ total: 1000, cantidad: 1 });
    expect(r.detalle.map((d) => d.porVerificar)).toEqual([true, false, false]);
  });
});
