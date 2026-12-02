import {
  armarReporteInactivos,
  type ClienteConVisitas,
} from './reporte-inactivos';

const ahora = new Date(2026, 11, 2, 10, 0); // 2 de diciembre de 2026
const haceDias = (n: number) => new Date(2026, 11, 2 - n, 15, 0);

function cliente(
  id: string,
  diasVisitas: number[],
  extra: Partial<ClienteConVisitas> = {},
): ClienteConVisitas {
  return {
    id,
    nombre: id,
    telefono: '+5493415551234',
    esHabitual: false,
    visitas: diasVisitas.map((d) => ({
      fecha: haceDias(d),
      servicios: ['Corte'],
    })),
    tieneTurnoProximo: false,
    ...extra,
  };
}

describe('Reporte de clientes inactivos', () => {
  it('lista a quien no viene hace 60 días o más, del más antiguo al más reciente', () => {
    const r = armarReporteInactivos(
      [cliente('a', [61]), cliente('b', [200]), cliente('c', [10])],
      { dias: 60, soloHabituales: false },
      ahora,
    );
    expect(r.inactivos.map((c) => c.id)).toEqual(['b', 'a']);
    expect(r.inactivos[1].diasSinVenir).toBe(61);
  });

  it('valor límite: justo 60 días es inactivo; 59, no', () => {
    const r = armarReporteInactivos(
      [cliente('justo', [60]), cliente('casi', [59])],
      { dias: 60, soloHabituales: false },
      ahora,
    );
    expect(r.inactivos.map((c) => c.id)).toEqual(['justo']);
  });

  it('toma la última visita, no la primera', () => {
    const r = armarReporteInactivos(
      [cliente('a', [300, 20])],
      { dias: 60, soloHabituales: false },
      ahora,
    );
    expect(r.inactivos).toHaveLength(0);
  });

  it('no cuenta a quien ya tiene un turno próximo ni a quien nunca vino', () => {
    const r = armarReporteInactivos(
      [
        cliente('con-turno', [100], { tieneTurnoProximo: true }),
        cliente('nunca', []),
      ],
      { dias: 60, soloHabituales: false },
      ahora,
    );
    expect(r.inactivos).toHaveLength(0);
    expect(r.clientesConVisitas).toBe(1); // "nunca" no entra en la base
  });

  it('habituales: marcados en la ficha o con 3 visitas o más', () => {
    const r = armarReporteInactivos(
      [
        cliente('tres', [70, 120, 200]),
        cliente('marcada', [90], { esHabitual: true }),
        cliente('una', [90]),
      ],
      { dias: 60, soloHabituales: true },
      ahora,
    );
    expect(r.inactivos.map((c) => c.id).sort()).toEqual(['marcada', 'tres']);
    expect(r.clientesConVisitas).toBe(2);
  });

  it('agrupa por franja y calcula el porcentaje sobre la base', () => {
    const r = armarReporteInactivos(
      [
        cliente('a', [65]),
        cliente('b', [95]),
        cliente('c', [400]),
        cliente('d', [5]),
      ],
      { dias: 60, soloHabituales: false },
      ahora,
    );
    expect(r.porRango).toEqual([
      { rango: '60 a 89 días', desde: 60, cantidad: 1 },
      { rango: '3 a 6 meses', desde: 90, cantidad: 1 },
      { rango: 'Más de 6 meses', desde: 180, cantidad: 1 },
    ]);
    expect(r.porcentaje).toBe(75);
  });
});
