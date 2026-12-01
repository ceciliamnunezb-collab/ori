// Portal de reservas: horarios que se le ofrecen a la clienta
import {
  fechaLocal,
  horariosLibres,
  type ParametrosHorarios,
} from './horarios-libres';

// Lunes 7/12/2026 a las 8:00 (hora del negocio)
const ahora = fechaLocal('2026-12-07', '08:00');

const base = (
  cambios: Partial<ParametrosHorarios> = {},
): ParametrosHorarios => ({
  ahora,
  ventanaDias: 7,
  intervaloMin: 30,
  duracionMin: 60,
  maxSimultaneos: 1,
  franjas: [
    { diaSemana: 1, horaInicio: '09:00', horaFin: '12:00' }, // lunes
    { diaSemana: 2, horaInicio: '09:00', horaFin: '11:00' }, // martes
    { diaSemana: 2, horaInicio: '15:00', horaFin: '17:00' },
  ],
  bloqueos: [],
  ocupados: [],
  ...cambios,
});

const del = (dias: ReturnType<typeof horariosLibres>, fecha: string) =>
  dias.find((d) => d.fecha === fecha)?.horarios;

describe('Horarios libres del portal', () => {
  it('ofrece los inicios en los que el turno entero entra en la franja', () => {
    // lunes 9 a 12, turno de 1 h cada 30 min: el último empieza a las 11
    expect(del(horariosLibres(base()), '2026-12-07')).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '10:30',
      '11:00',
    ]);
  });

  it('junta las franjas del día (mañana y tarde)', () => {
    expect(del(horariosLibres(base()), '2026-12-08')).toEqual([
      '09:00',
      '09:30',
      '10:00',
      '15:00',
      '15:30',
      '16:00',
    ]);
  });

  it('los días que no atiende vienen vacíos', () => {
    expect(del(horariosLibres(base()), '2026-12-09')).toEqual([]);
  });

  it('no ofrece horarios que ya pasaron', () => {
    const dias = horariosLibres(
      base({ ahora: fechaLocal('2026-12-07', '10:10') }),
    );
    expect(del(dias, '2026-12-07')).toEqual(['10:30', '11:00']);
  });

  it('respeta la ventana de reserva (RN-18)', () => {
    const dias = horariosLibres(base({ ventanaDias: 1 }));
    expect(dias.map((d) => d.fecha)).toEqual(['2026-12-07', '2026-12-08']);
    // el martes solo hasta la misma hora de "ahora" (8:00): nada
    expect(del(dias, '2026-12-08')).toEqual([]);
  });

  it('los días bloqueados vienen vacíos', () => {
    const dias = horariosLibres(
      base({ bloqueos: [{ desde: '2026-12-07', hasta: '2026-12-07' }] }),
    );
    expect(del(dias, '2026-12-07')).toEqual([]);
    expect(del(dias, '2026-12-08')).not.toEqual([]); // el martes sí
  });

  it('saca los horarios que se pisan con un turno tomado (RN-03)', () => {
    const dias = horariosLibres(
      base({
        ocupados: [
          { inicio: fechaLocal('2026-12-07', '10:00'), duracionMin: 60 },
        ],
      }),
    );
    // un turno de 1 h a las 9:30 terminaría 10:30 y se pisa; a las 11 ya no
    expect(del(dias, '2026-12-07')).toEqual(['09:00', '11:00']);
  });

  it('con 2 simultáneos, un turno tomado no saca el horario', () => {
    const dias = horariosLibres(
      base({
        maxSimultaneos: 2,
        ocupados: [
          { inicio: fechaLocal('2026-12-07', '10:00'), duracionMin: 60 },
        ],
      }),
    );
    expect(del(dias, '2026-12-07')).toContain('10:00');
  });
});
