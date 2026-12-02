// Regla de disponibilidad (RN-13): caminos de la prueba de caja blanca
// y valores límite del fin del turno.
import { Turno } from '../turno.entity';
import { Confirmado } from '../estados/confirmado';
import { ReglaDisponibilidad } from './regla-disponibilidad';
import { IDisponibilidadRepository } from '../puertos/disponibilidad-repository.port';

const turno = (fecha: string, duracionMin = 60) =>
  new Turno({
    id: 't',
    profesionalId: 'p',
    clienteId: 'c',
    fechaHora: new Date(fecha),
    duracionMin,
    estado: new Confirmado(),
  });

const franja = { horaInicio: '09:00', horaFin: '15:00' };
const regla = (bloqueos: { motivo: string | null }[], franjas: object[]) =>
  new ReglaDisponibilidad({
    buscarBloqueos: () => Promise.resolve(bloqueos),
    buscarFranjas: () => Promise.resolve(franjas),
  } as unknown as IDisponibilidadRepository);

// Martes 15/12/2026; el lunes 14/12 no tiene franjas
const martes = (hora: string) => `2026-12-15T${hora}:00`;

describe('ReglaDisponibilidad (RN-13)', () => {
  it('C1: fecha bloqueada con motivo', async () => {
    const r = await regla([{ motivo: 'Vacaciones' }], [franja]).validar(
      turno(martes('10:00')),
    );
    expect(r.errores).toEqual([
      'El profesional no atiende esa fecha: Vacaciones.',
    ]);
  });

  it('C2: fecha bloqueada sin motivo', async () => {
    const r = await regla([{ motivo: null }], [franja]).validar(
      turno(martes('10:00')),
    );
    expect(r.errores).toEqual(['El profesional no atiende esa fecha.']);
  });

  it('C3: día sin atención', async () => {
    const r = await regla([], []).validar(turno('2026-12-14T10:00:00'));
    expect(r.errores).toEqual(['El profesional no atiende ese día.']);
  });

  it('C4: empieza dentro de la franja pero termina después del cierre', async () => {
    const r = await regla([], [franja]).validar(turno(martes('14:30'), 120));
    expect(r.errores).toEqual([
      'El turno no entra completo en el horario de atención.',
    ]);
  });

  it('C5: entra completo', async () => {
    const r = await regla([], [franja]).validar(turno(martes('10:00'), 120));
    expect(r.esValido).toBe(true);
  });

  it.each([
    ['09:00', 60, true], // empieza justo cuando abre
    ['08:59', 60, false], // un minuto antes de abrir
    ['13:00', 120, true], // termina justo al cerrar
    ['13:01', 120, false], // termina un minuto después
    ['15:00', 30, false], // empieza al cerrar
  ])('límite: %s con %i min → válido %s', async (hora, duracion, valido) => {
    const r = await regla([], [franja]).validar(turno(martes(hora), duracion));
    expect(r.esValido).toBe(valido);
  });

  it('con dos franjas, el turno tiene que entrar completo en una de ellas', async () => {
    const franjas = [
      { horaInicio: '09:00', horaFin: '12:00' },
      { horaInicio: '14:00', horaFin: '18:00' },
    ];
    expect(
      (await regla([], franjas).validar(turno(martes('11:00'), 120))).esValido,
    ).toBe(false);
    expect(
      (await regla([], franjas).validar(turno(martes('14:00'), 120))).esValido,
    ).toBe(true);
  });
});
