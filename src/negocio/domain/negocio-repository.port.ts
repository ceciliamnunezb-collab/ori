// src/negocio/domain/negocio-repository.port.ts
import type { DatosNegocio, FranjaHorario } from './negocio';

export interface INegocioRepository {
  datos(profesionalId: string): Promise<DatosNegocio | null>;
  horario(profesionalId: string): Promise<FranjaHorario[]>;
  guardar(profesionalId: string, datos: DatosNegocio): Promise<void>;
}

export const NEGOCIO_REPOSITORY = 'INegocioRepository';
