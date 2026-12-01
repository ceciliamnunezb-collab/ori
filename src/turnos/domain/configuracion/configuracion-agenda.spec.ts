// Reglas de la configuración de la agenda: simultáneos (RN-03),
// horario de atención (RN-23) y fechas bloqueadas.
import {
  validarBloqueo,
  validarFranjas,
  validarMaxSimultaneos,
} from './configuracion-agenda';

describe('Turnos simultáneos (RN-03)', () => {
  it.each([1, 2, 10])('acepta %p', (n) => {
    expect(validarMaxSimultaneos(n)).toEqual([]);
  });

  it.each([0, 11, 1.5, -1, '2', null])('rechaza %p', (n) => {
    expect(validarMaxSimultaneos(n)[0]).toContain('entre 1 y 10');
  });
});

describe('Horario de atención (RN-23)', () => {
  it('acepta un horario cortado en dos franjas el mismo día', () => {
    expect(
      validarFranjas([
        { diaSemana: 1, horaInicio: '09:00', horaFin: '13:00' },
        { diaSemana: 1, horaInicio: '15:00', horaFin: '20:00' },
      ]),
    ).toEqual([]);
  });

  it('acepta una franja que empieza justo cuando termina otra', () => {
    expect(
      validarFranjas([
        { diaSemana: 2, horaInicio: '09:00', horaFin: '13:00' },
        { diaSemana: 2, horaInicio: '13:00', horaFin: '18:00' },
      ]),
    ).toEqual([]);
  });

  it('un horario vacío es válido (no atiende ningún día)', () => {
    expect(validarFranjas([])).toEqual([]);
  });

  it('rechaza una franja que termina antes de empezar', () => {
    const errores = validarFranjas([
      { diaSemana: 3, horaInicio: '18:00', horaFin: '09:00' },
    ]);
    expect(errores[0]).toContain('miércoles');
    expect(errores[0]).toContain('terminar después de empezar');
  });

  it('rechaza franjas superpuestas del mismo día', () => {
    const errores = validarFranjas([
      { diaSemana: 5, horaInicio: '09:00', horaFin: '14:00' },
      { diaSemana: 5, horaInicio: '13:00', horaFin: '18:00' },
    ]);
    expect(errores).toEqual([
      'El viernes, las franjas 09:00–14:00 y 13:00–18:00 se superponen.',
    ]);
  });

  it('rechaza días y horas con formato inválido', () => {
    expect(
      validarFranjas([{ diaSemana: 7, horaInicio: '09:00', horaFin: '10:00' }]),
    ).toEqual(['Hay una franja con un día inválido.']);
    expect(
      validarFranjas([{ diaSemana: 1, horaInicio: '9', horaFin: '25:00' }])[0],
    ).toContain('formato inválido');
  });
});

describe('Fechas bloqueadas', () => {
  const hoy = '2026-12-01';

  it('acepta un bloqueo de un solo día o de varios', () => {
    const navidad = {
      fechaInicio: '2026-12-24',
      fechaFin: '2026-12-25',
      motivo: 'Navidad',
    };
    expect(validarBloqueo(navidad, hoy)).toEqual([]);
    expect(validarBloqueo({ ...navidad, fechaFin: '2026-12-24' }, hoy)).toEqual(
      [],
    );
  });

  it('rechaza un rango invertido, vencido o sin motivo', () => {
    expect(
      validarBloqueo(
        { fechaInicio: '2026-12-26', fechaFin: '2026-12-24', motivo: 'x' },
        hoy,
      )[0],
    ).toContain('anterior');
    expect(
      validarBloqueo(
        { fechaInicio: '2026-11-01', fechaFin: '2026-11-02', motivo: 'x' },
        hoy,
      ),
    ).toEqual(['No se puede bloquear un período que ya pasó.']);
    expect(
      validarBloqueo(
        { fechaInicio: '2026-12-24', fechaFin: '2026-12-24', motivo: '  ' },
        hoy,
      ),
    ).toEqual(['Indicá el motivo del bloqueo.']);
  });

  it('rechaza fechas con formato inválido', () => {
    expect(
      validarBloqueo(
        { fechaInicio: '24/12/2026', fechaFin: '2026-12-24', motivo: 'x' },
        hoy,
      ),
    ).toEqual(['Las fechas del bloqueo son inválidas.']);
  });
});
