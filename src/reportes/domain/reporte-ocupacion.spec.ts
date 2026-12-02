import {
  armarReporteOcupacion,
  type DatosOcupacion,
} from './reporte-ocupacion';

// Semana del lunes 7 al domingo 13 de diciembre de 2026
const desde = new Date(2026, 11, 7);
const hasta = new Date(2026, 11, 14);
const turno = (dia: number, h: number, m: number, duracionMin: number) => ({
  inicio: new Date(2026, 11, dia, h, m),
  duracionMin,
});

// Martes y jueves de 9 a 13 (240 min), un turno a la vez
const base: DatosOcupacion = {
  franjas: [
    { diaSemana: 2, horaInicio: '09:00', horaFin: '13:00' },
    { diaSemana: 4, horaInicio: '09:00', horaFin: '13:00' },
  ],
  bloqueos: [],
  turnos: [],
  maxSimultaneos: 1,
};

describe('Reporte de ocupación', () => {
  it('cuenta solo los días que se atienden', () => {
    const r = armarReporteOcupacion(base, desde, hasta);
    expect(r.porDia.map((d) => d.fecha)).toEqual(['2026-12-08', '2026-12-10']);
    expect(r.disponibleMin).toBe(480);
    expect(r.porcentaje).toBe(0);
  });

  it('calcula el porcentaje por día y por día de la semana', () => {
    const r = armarReporteOcupacion(
      { ...base, turnos: [turno(8, 9, 0, 120), turno(10, 10, 0, 60)] },
      desde,
      hasta,
    );
    expect(r.porDia[0]).toMatchObject({ ocupadoMin: 120, porcentaje: 50 });
    expect(r.porDiaSemana.map((d) => [d.nombre, d.porcentaje])).toEqual([
      ['Martes', 50],
      ['Jueves', 25],
    ]);
    expect(r.porcentaje).toBe(37.5);
    expect(r.masOcupados).toEqual(['Martes']);
    expect(r.menosOcupados).toEqual(['Jueves']);
  });

  it('solo cuenta la parte del turno que cae dentro del horario', () => {
    // 12:00 a 14:00: solo 60 min caen antes de las 13
    const r = armarReporteOcupacion(
      { ...base, turnos: [turno(8, 12, 0, 120)] },
      desde,
      hasta,
    );
    expect(r.porDia[0].ocupadoMin).toBe(60);
  });

  it('con dos turnos a la vez, el tiempo disponible se duplica', () => {
    const r = armarReporteOcupacion(
      {
        ...base,
        maxSimultaneos: 2,
        turnos: [turno(8, 9, 0, 240), turno(8, 9, 0, 240)],
      },
      desde,
      hasta,
    );
    expect(r.porDia[0]).toMatchObject({ disponibleMin: 480, porcentaje: 100 });
  });

  it('un sobreturno no pasa del 100 %', () => {
    const r = armarReporteOcupacion(
      { ...base, turnos: [turno(8, 9, 0, 240), turno(8, 9, 0, 240)] },
      desde,
      hasta,
    );
    expect(r.porDia[0].porcentaje).toBe(100);
  });

  it('un día bloqueado no suma tiempo disponible ni entra en el promedio', () => {
    const r = armarReporteOcupacion(
      {
        ...base,
        bloqueos: [{ desde: '2026-12-10', hasta: '2026-12-10' }],
        turnos: [turno(8, 9, 0, 120)],
      },
      desde,
      hasta,
    );
    expect(r.porDia[1]).toMatchObject({ bloqueado: true, disponibleMin: 0 });
    expect(r.porDiaSemana.map((d) => d.nombre)).toEqual(['Martes']);
    expect(r.porcentaje).toBe(50);
    expect(r.masOcupados).toEqual([]); // con un solo día no hay comparación
  });

  it('si varios días empatan, los nombra a todos', () => {
    const r = armarReporteOcupacion(
      {
        ...base,
        franjas: [
          ...base.franjas,
          { diaSemana: 5, horaInicio: '09:00', horaFin: '13:00' },
        ],
        turnos: [turno(8, 9, 0, 60)],
      },
      desde,
      hasta,
    );
    expect(r.menosOcupados).toEqual(['Jueves', 'Viernes']);
  });
});
