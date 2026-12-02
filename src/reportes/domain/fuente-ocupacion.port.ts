// src/reportes/domain/fuente-ocupacion.port.ts
import type { DatosOcupacion } from './reporte-ocupacion';

export interface IFuenteOcupacion {
  // Horario de atención, bloqueos y turnos que ocupan lugar en el período
  datosOcupacion(
    profesionalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<DatosOcupacion>;
}

export const FUENTE_OCUPACION = 'IFuenteOcupacion';
