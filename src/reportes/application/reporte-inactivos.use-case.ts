// src/reportes/application/reporte-inactivos.use-case.ts
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import {
  armarReporteInactivos,
  type ReporteInactivos,
} from '../domain/reporte-inactivos';
import {
  FUENTE_CLIENTES,
  type IFuenteClientes,
} from '../domain/fuente-clientes.port';

export const DIAS_PERMITIDOS = [30, 60, 90, 180];

@Injectable()
export class ReporteInactivosUseCase {
  constructor(
    @Inject(FUENTE_CLIENTES) private readonly fuente: IFuenteClientes,
  ) {}

  async ejecutar(
    profesionalId: string,
    dias: number,
    soloHabituales: boolean,
    ahora = new Date(),
  ): Promise<ResultadoOperacion<ReporteInactivos>> {
    if (!DIAS_PERMITIDOS.includes(dias)) {
      return ResultadoOperacion.fallo([
        `Los días sin venir tienen que ser ${DIAS_PERMITIDOS.join(', ')}.`,
      ]);
    }
    const clientes = await this.fuente.clientesConVisitas(profesionalId, ahora);
    return ResultadoOperacion.ok(
      armarReporteInactivos(clientes, { dias, soloHabituales }, ahora),
    );
  }
}
