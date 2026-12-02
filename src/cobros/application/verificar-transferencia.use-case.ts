// src/cobros/application/verificar-transferencia.use-case.ts
// Una transferencia que se registró sin verificar (la clienta transfiere
// más tarde) se marca como recibida cuando llega.
import { Inject, Injectable } from '@nestjs/common';
import type { ICobroRepository } from '../domain/puertos/cobro-repository.port';
import { MedioPago } from '../domain/medio-pago';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';

@Injectable()
export class VerificarTransferenciaUseCase {
  constructor(
    @Inject('ICobroRepository') private readonly repo: ICobroRepository,
  ) {}

  // null: el turno no tiene cobro
  async ejecutar(
    turnoId: string,
  ): Promise<ResultadoOperacion<{ turnoId: string }> | null> {
    const pago = await this.repo.buscarPagoDelTurno(turnoId);
    if (!pago) return null;
    if (pago.medioPago !== MedioPago.TRANSFERENCIA) {
      return ResultadoOperacion.fallo(['Ese cobro no fue por transferencia.']);
    }
    if (!pago.transferenciaVerificada) {
      await this.repo.marcarTransferenciaVerificada(turnoId);
    }
    return ResultadoOperacion.ok({ turnoId });
  }
}
