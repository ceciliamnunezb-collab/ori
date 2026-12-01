// src/reportes/domain/fuente-ingresos.port.ts
import type { CobroParaReporte } from './reporte-ingresos';

export interface IFuenteIngresos {
  cobrosEntre(
    profesionalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<CobroParaReporte[]>;
  serviciosDelProfesional(
    profesionalId: string,
  ): Promise<{ id: string; nombre: string }[]>;
}

export const FUENTE_INGRESOS = 'IFuenteIngresos';
