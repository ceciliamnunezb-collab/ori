// Patrón State: transiciones del ciclo de vida (RN-01), incluido Ausente.
import { Turno } from '../turno.entity';
import { Confirmado } from './confirmado';
import { Pendiente } from './pendiente';
import { TransicionInvalidaError } from '../errors/transicion-invalida.error';
import { EstadoTurno } from './estado-turno';

const turnoEn = (estado: EstadoTurno) =>
  new Turno({
    id: 't1',
    profesionalId: 'p',
    clienteId: 'c',
    fechaHora: new Date(),
    duracionMin: 60,
    estado,
  });

describe('Ciclo de vida del turno (State)', () => {
  it('Pendiente se puede reprogramar y sigue Pendiente', () => {
    const t = turnoEn(new Pendiente());
    const nueva = new Date(2026, 11, 4, 14, 0);
    t.reprogramar(nueva);
    expect(t.getFechaHora).toEqual(nueva);
    expect(t.nombreEstado).toBe('PENDIENTE');
  });

  it('Confirmado se puede reprogramar y sigue Confirmado', () => {
    const t = turnoEn(new Confirmado());
    const nueva = new Date(2026, 11, 4, 15, 0);
    t.reprogramar(nueva);
    expect(t.getFechaHora).toEqual(nueva);
    expect(t.nombreEstado).toBe('CONFIRMADO');
  });

  it('Confirmado -> Completado al completar', () => {
    const t = turnoEn(new Confirmado());
    t.completar();
    expect(t.nombreEstado).toBe('COMPLETADO');
  });

  it('Confirmado -> Ausente al registrar inasistencia (RN-31)', () => {
    const t = turnoEn(new Confirmado());
    t.registrarInasistencia();
    expect(t.nombreEstado).toBe('AUSENTE');
  });

  // Pedido que nunca se confirmó y ya pasó su horario: se cierra igual
  it('Pendiente -> Ausente si la clienta no vino (RN-31)', () => {
    const t = turnoEn(new Pendiente());
    t.registrarInasistencia();
    expect(t.nombreEstado).toBe('AUSENTE');
  });

  it('Pendiente -> Completado si la clienta vino y se cobró', () => {
    const t = turnoEn(new Pendiente());
    t.completar();
    expect(t.nombreEstado).toBe('COMPLETADO');
  });

  it('Completado no admite cambios (RN-30)', () => {
    const t = turnoEn(new Confirmado());
    t.completar();
    expect(() => t.cancelar()).toThrow(TransicionInvalidaError);
    expect(() => t.reprogramar(new Date())).toThrow(TransicionInvalidaError);
    expect(() => t.registrarInasistencia()).toThrow(TransicionInvalidaError);
  });

  it('Ausente es un estado final', () => {
    const t = turnoEn(new Confirmado());
    t.registrarInasistencia();
    expect(() => t.completar()).toThrow(TransicionInvalidaError);
    expect(() => t.confirmar()).toThrow(TransicionInvalidaError);
  });
});
