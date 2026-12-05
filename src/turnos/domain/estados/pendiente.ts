// src/turnos/domain/estados/pendiente.ts
import { EstadoTurno } from './estado-turno';
import { Turno } from '../turno.entity';
import { Confirmado } from './confirmado';
import { Rechazado } from './rechazado';
import { Completado } from './completado';
import { Ausente } from './ausente';
import { TransicionInvalidaError } from '../errors/transicion-invalida.error';

export class Pendiente implements EstadoTurno {
  nombre(): string {
    return 'PENDIENTE';
  }

  confirmar(turno: Turno): void {
    turno.cambiarEstado(new Confirmado());
  }

  rechazar(turno: Turno): void {
    turno.cambiarEstado(new Rechazado());
  }

  // El horario pedido no se puede: el negocio lo acuerda con la clienta y lo
  // mueve. Sigue PENDIENTE hasta que se confirme.
  reprogramar(turno: Turno, nuevaFecha: Date): void {
    turno.asignarFecha(nuevaFecha);
  }

  // --- transiciones inválidas desde Pendiente ---

  cancelar(_turno: Turno): void {
    throw new TransicionInvalidaError('cancelar', this.nombre());
  }

  // Cierre de un pedido que nunca se confirmó y cuyo horario ya pasó
  // (RN-26): si la clienta vino, se cobra y queda Completado; si no vino,
  // queda Ausente (RN-31). Las reglas de cierre controlan el horario.
  completar(turno: Turno): void {
    turno.cambiarEstado(new Completado());
  }

  registrarInasistencia(turno: Turno): void {
    turno.cambiarEstado(new Ausente());
  }
}
