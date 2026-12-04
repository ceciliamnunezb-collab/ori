// Recordatorios de turnos reprogramados: si la fecha del turno cambió después
// de generar el recordatorio, el viejo se descarta y se genera uno nuevo
import { GenerarRecordatoriosUseCase } from './generar-recordatorios.use-case';
import { Turno } from '../../turnos/domain/turno.entity';
import { Confirmado } from '../../turnos/domain/estados/confirmado';
import type { ITurnoRepository } from '../../turnos/domain/puertos/turno-repository.port';
import type {
  INotificacionRepository,
  RecordatorioPendiente,
} from '../domain/puertos/notificacion-repository.port';
import type { IDatosNotificacionRepository } from '../domain/puertos/datos-notificacion.port';
import type { Notificacion } from '../domain/notificacion.entity';

const ahora = new Date('2026-12-03T10:00:00');
const turnoManiana = new Turno({
  id: 't1',
  profesionalId: 'p1',
  clienteId: 'c1',
  fechaHora: new Date('2026-12-04T09:00:00'),
  duracionMin: 60,
  estado: new Confirmado(),
});

function preparar(pendientes: RecordatorioPendiente[]) {
  const eliminados: string[] = [];
  const guardadas: Notificacion[] = [];
  const turnos = {
    buscarConfirmadosEntre: () => Promise.resolve([turnoManiana]),
  } as unknown as ITurnoRepository;
  const notificaciones = {
    recordatoriosPendientes: () => Promise.resolve(pendientes),
    eliminar: (id: string) => {
      eliminados.push(id);
      return Promise.resolve();
    },
    // el recordatorio existe mientras no se haya eliminado
    existeParaTurno: () =>
      Promise.resolve(pendientes.length > 0 && eliminados.length === 0),
    guardar: (n: Notificacion) => {
      guardadas.push(n);
      return Promise.resolve();
    },
  } as unknown as INotificacionRepository;
  const datos: IDatosNotificacionRepository = {
    buscarCliente: () =>
      Promise.resolve({ id: 'c1', nombre: 'Julie', telefono: '+12124536987' }),
    plantilla: () =>
      Promise.resolve('Hola {nombre}, te espero el {fecha} a las {hora}.'),
    horasAntesRecordatorio: () => Promise.resolve(24),
  };
  const caso = new GenerarRecordatoriosUseCase(turnos, notificaciones, datos);
  return { caso, eliminados, guardadas };
}

describe('Generar recordatorios', () => {
  it('genera el recordatorio de un turno confirmado dentro de las 24 h', async () => {
    const { caso, guardadas } = preparar([]);
    const r = await caso.ejecutar(ahora);
    expect(r).toHaveLength(1);
    expect(guardadas[0].getFechaProgramada).toEqual(
      new Date('2026-12-03T09:00:00'),
    );
  });

  it('descarta el recordatorio de un turno reprogramado y genera uno nuevo', async () => {
    // se había generado para el turno del día 3 a las 11:00 (programado el 2 a las 11)
    const { caso, eliminados, guardadas } = preparar([
      {
        id: 'viejo',
        fechaProgramada: new Date('2026-12-02T11:00:00'),
        turno: { fechaHora: turnoManiana.getFechaHora, profesionalId: 'p1' },
      },
    ]);
    await caso.ejecutar(ahora);
    expect(eliminados).toEqual(['viejo']);
    expect(guardadas).toHaveLength(1);
  });

  it('no toca un recordatorio que sigue coincidiendo con su turno', async () => {
    const { caso, eliminados, guardadas } = preparar([
      {
        id: 'vigente',
        fechaProgramada: new Date('2026-12-03T09:00:00'),
        turno: { fechaHora: turnoManiana.getFechaHora, profesionalId: 'p1' },
      },
    ]);
    await caso.ejecutar(ahora);
    expect(eliminados).toEqual([]);
    expect(guardadas).toHaveLength(0);
  });
});
