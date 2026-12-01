// src/turnos/application/registrar-detalle-servicio.use-case.ts
// RN-22: anotar o corregir qué se le hizo a la clienta en un turno ya
// completado (por ejemplo, la fórmula del color), después del cobro.
import { Inject, Injectable } from '@nestjs/common';
import type { ITurnoRepository } from '../domain/puertos/turno-repository.port';
import { ResultadoOperacion } from './resultado-operacion';

@Injectable()
export class RegistrarDetalleServicioUseCase {
  constructor(
    @Inject('ITurnoRepository') private readonly turnos: ITurnoRepository,
  ) {}

  async ejecutar(
    turnoId: string,
    detalle: string,
  ): Promise<ResultadoOperacion<true> | null> {
    const turno = await this.turnos.buscarPorId(turnoId);
    if (!turno) return null;
    const errores = turno.registrarDetalleServicio(detalle);
    if (errores.length) return ResultadoOperacion.fallo(errores);
    await this.turnos.actualizar(turno);
    return ResultadoOperacion.ok(true);
  }
}
