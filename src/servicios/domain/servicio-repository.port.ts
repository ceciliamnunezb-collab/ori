// src/servicios/domain/servicio-repository.port.ts
import type { DatosServicio, ServicioVista } from './servicio';

export interface ICatalogoServiciosRepository {
  listar(profesionalId: string): Promise<ServicioVista[]>;
  categorias(): Promise<string[]>;
  existe(profesionalId: string, id: string): Promise<boolean>;
  existeNombre(
    profesionalId: string,
    nombre: string,
    salvoId?: string,
  ): Promise<boolean>;
  crear(profesionalId: string, datos: DatosServicio): Promise<string>;
  actualizar(id: string, datos: DatosServicio): Promise<void>;
  cantidadDeTurnos(id: string): Promise<number>;
  eliminar(id: string): Promise<void>;
  // Combos
  esCombo(id: string): Promise<boolean>;
  tipos(
    profesionalId: string,
    ids: string[],
  ): Promise<{ id: string; esCombo: boolean }[]>;
  combosQueIncluyen(id: string): Promise<string[]>; // nombres
}

export const CATALOGO_SERVICIOS = 'ICatalogoServiciosRepository';
