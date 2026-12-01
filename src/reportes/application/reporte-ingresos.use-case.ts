// src/reportes/application/reporte-ingresos.use-case.ts
import { Inject, Injectable } from '@nestjs/common';
import { ResultadoOperacion } from '../../turnos/application/resultado-operacion';
import {
  armarReporteIngresos,
  type Agrupacion,
  type MedioPago,
  type ReporteIngresos,
} from '../domain/reporte-ingresos';
import {
  FUENTE_INGRESOS,
  type IFuenteIngresos,
} from '../domain/fuente-ingresos.port';

export const MAX_DIAS_REPORTE = 366;
const AGRUPACIONES: Agrupacion[] = ['dia', 'semana', 'mes'];
const MEDIOS: MedioPago[] = ['EFECTIVO', 'TRANSFERENCIA'];

export interface PedidoReporte {
  desde: Date;
  hasta: Date; // exclusive
  medioPago?: string;
  servicioId?: string;
  agrupar?: string;
}

@Injectable()
export class ReporteIngresosUseCase {
  constructor(
    @Inject(FUENTE_INGRESOS) private readonly fuente: IFuenteIngresos,
  ) {}

  servicios(profesionalId: string) {
    return this.fuente.serviciosDelProfesional(profesionalId);
  }

  async ejecutar(
    profesionalId: string,
    p: PedidoReporte,
  ): Promise<ResultadoOperacion<ReporteIngresos>> {
    const errores: string[] = [];
    if (p.hasta <= p.desde) {
      errores.push('La fecha "hasta" no puede ser anterior a "desde".');
    } else if (
      (p.hasta.getTime() - p.desde.getTime()) / 86_400_000 >
      MAX_DIAS_REPORTE
    ) {
      errores.push('El reporte abarca un año como máximo.');
    }
    const agrupar = (p.agrupar || 'dia') as Agrupacion;
    if (!AGRUPACIONES.includes(agrupar))
      errores.push('La agrupación no es válida.');
    const medioPago = (p.medioPago || null) as MedioPago | null;
    if (medioPago && !MEDIOS.includes(medioPago)) {
      errores.push('El medio de pago no es válido.');
    }
    if (errores.length) return ResultadoOperacion.fallo(errores);

    const cobros = await this.fuente.cobrosEntre(
      profesionalId,
      p.desde,
      p.hasta,
    );
    return ResultadoOperacion.ok(
      armarReporteIngresos(cobros, {
        desde: p.desde,
        hasta: p.hasta,
        medioPago,
        servicioId: p.servicioId || null,
        agrupar,
      }),
    );
  }
}
