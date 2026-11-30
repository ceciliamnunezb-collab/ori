// Agenda: marca de superposiciones (RN-03) y límites del período consultado.
import {
  ConsultarAgendaUseCase,
  marcarSuperposiciones,
} from './consultar-agenda.use-case';
import type {
  EstadoAgenda,
  IConsultaAgenda,
  TurnoAgenda,
} from '../domain/puertos/consulta-agenda.port';
import type { IDisponibilidadRepository } from '../domain/puertos/disponibilidad-repository.port';

const DEBI = 'prof-debi';

function turno(
  id: string,
  hora: string,
  duracionMin: number,
  estado: EstadoAgenda = 'CONFIRMADO',
  profesionalId = DEBI,
): TurnoAgenda {
  return {
    id,
    profesionalId,
    fechaHora: new Date(`2026-12-01T${hora}:00`),
    duracionMin,
    estado,
    observaciones: null,
    cliente: { id: 'c1', nombre: 'Valentina Ruiz', telefono: '+5493411234567' },
    servicios: [],
    cobro: null,
  };
}

const maximos = new Map([[DEBI, 2]]);

describe('Agenda: superposiciones (RN-03)', () => {
  it('cuenta los turnos activos que se pisan con cada uno', () => {
    const r = marcarSuperposiciones(
      [
        turno('a', '10:00', 90),
        turno('b', '10:30', 30),
        turno('c', '12:00', 30),
      ],
      maximos,
    );
    expect(r.map((t) => t.simultaneos)).toEqual([1, 1, 0]);
    expect(r[0].maxSimultaneos).toBe(2);
    expect(r[0].fin).toEqual(new Date('2026-12-01T11:30:00'));
  });

  it('un turno que termina justo cuando empieza otro no se superpone', () => {
    const r = marcarSuperposiciones(
      [turno('a', '10:00', 60), turno('b', '11:00', 30)],
      maximos,
    );
    expect(r.map((t) => t.simultaneos)).toEqual([0, 0]);
  });

  it('los cancelados, rechazados y ausentes liberan su franja', () => {
    const r = marcarSuperposiciones(
      [
        turno('a', '10:00', 60),
        turno('b', '10:00', 60, 'CANCELADO'),
        turno('c', '10:00', 60, 'AUSENTE'),
        turno('d', '10:00', 60, 'PENDIENTE'),
      ],
      maximos,
    );
    expect(r.map((t) => t.simultaneos)).toEqual([1, 0, 0, 1]);
  });

  it('solo compara turnos del mismo profesional', () => {
    const r = marcarSuperposiciones(
      [turno('a', '10:00', 60), turno('b', '10:00', 60, 'CONFIRMADO', 'otra')],
      maximos,
    );
    expect(r.map((t) => t.simultaneos)).toEqual([0, 0]);
    expect(r[1].maxSimultaneos).toBe(1); // sin dato: un turno a la vez
  });
});

describe('ConsultarAgendaUseCase', () => {
  const consulta: IConsultaAgenda = {
    turnosEntre: jest.fn().mockResolvedValue([turno('a', '10:00', 60)]),
    serviciosActivos: jest.fn(),
    buscarClientes: jest.fn(),
  };
  const disponibilidad = {
    obtenerMaxSimultaneos: jest.fn().mockResolvedValue(2),
  } as unknown as IDisponibilidadRepository;
  const caso = new ConsultarAgendaUseCase(consulta, disponibilidad);

  it('devuelve los turnos del período con la capacidad del profesional', async () => {
    const r = await caso.ejecutar(
      new Date('2026-11-30T00:00:00'),
      new Date('2026-12-07T00:00:00'),
    );
    expect(r.exito).toBe(true);
    expect(r.valor![0].maxSimultaneos).toBe(2);
  });

  it('rechaza un período invertido', async () => {
    const r = await caso.ejecutar(
      new Date('2026-12-07T00:00:00'),
      new Date('2026-11-30T00:00:00'),
    );
    expect(r.errores[0]).toContain('posterior');
  });

  it('rechaza un período de más de 62 días', async () => {
    const r = await caso.ejecutar(
      new Date('2026-01-01T00:00:00'),
      new Date('2026-04-01T00:00:00'),
    );
    expect(r.errores[0]).toContain('62 días');
  });
});
