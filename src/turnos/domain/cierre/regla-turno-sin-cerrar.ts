// src/turnos/domain/cierre/regla-turno-sin-cerrar.ts
// RN-26: se cobran o se marcan como ausentes los turnos que siguen abiertos:
// los Confirmados y también los Pendientes que nunca se confirmaron, porque
// la clienta pudo venir (o no) aunque el pedido no se haya confirmado a
// tiempo. Que el horario ya haya llegado lo controla ReglaHorarioAlcanzado.
import { ReglaCierre } from './regla-cierre';
import { ContextoCierre } from './contexto-cierre';
import { Resultado } from '../validaciones/resultado';

const ABIERTOS = new Set(['CONFIRMADO', 'PENDIENTE']);

export class ReglaTurnoSinCerrar implements ReglaCierre {
  validar(ctx: ContextoCierre): Resultado {
    if (!ABIERTOS.has(ctx.turno.nombreEstado)) {
      return Resultado.error(
        `El turno ya está cerrado (${ctx.turno.nombreEstado}).`,
      );
    }
    return Resultado.ok();
  }
}
