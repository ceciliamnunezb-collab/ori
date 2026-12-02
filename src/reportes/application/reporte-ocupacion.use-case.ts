// src/reportes/application/reporte-ocupacion.use-case.ts
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import {
  armarReporteOcupacion,
  type ReporteOcupacion,
} from '../domain/reporte-ocupacion';
import {
  FUENTE_OCUPACION,
  type IFuenteOcupacion,
} from '../domain/fuente-ocupacion.port';
import { MAX_DIAS_REPORTE } from './reporte-ingresos.use-case';

@Injectable()
export class ReporteOcupacionUseCase {
  constructor(
    @Inject(FUENTE_OCUPACION) private readonly fuente: IFuenteOcupacion,
  ) {}

  // desde incluido, hasta excluido
  async ejecutar(
    profesionalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<ResultadoOperacion<ReporteOcupacion>> {
    if (hasta <= desde) {
      return ResultadoOperacion.fallo([
        'La fecha "hasta" tiene que ser igual o posterior a "desde".',
      ]);
    }
    if ((hasta.getTime() - desde.getTime()) / 86_400_000 > MAX_DIAS_REPORTE) {
      return ResultadoOperacion.fallo([
        `El período puede tener hasta ${MAX_DIAS_REPORTE} días.`,
      ]);
    }
    const datos = await this.fuente.datosOcupacion(profesionalId, desde, hasta);
    return ResultadoOperacion.ok(armarReporteOcupacion(datos, desde, hasta));
  }
}
