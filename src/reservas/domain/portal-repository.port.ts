// src/reservas/domain/portal-repository.port.ts
// Lo que el portal público necesita leer y grabar.
import type { Bloqueo, Franja, Ocupado } from './horarios-libres';

export type VisibilidadPrecio = 'PUBLICO' | 'OCULTO' | 'A_CONSULTAR';

export interface ServicioPortal {
  id: string;
  nombre: string;
  descripcion: string | null;
  categoria: string | null;
  duracionMin: number;
  esCombo: boolean;
  incluye: { nombre: string; descripcion: string | null }[]; // si es combo
  vigenteHasta: string | null; // "2026-12-31": hasta cuándo se ofrece
  precio: number | null;
  visibilidadPrecio: VisibilidadPrecio;
}

export interface ConfiguracionPortal {
  ventanaReservaDias: number; // RN-18
  intervaloTurnosMin: number; // RN-24
  maxSimultaneos: number; // RN-03
}

export interface IPortalRepository {
  // El negocio que atiende el portal (hoy hay uno; con multi-negocio, por slug)
  profesionalDelPortal(): Promise<string | null>;
  configuracion(profesionalId: string): Promise<ConfiguracionPortal>;
  serviciosActivos(profesionalId: string): Promise<ServicioPortal[]>;
  franjas(profesionalId: string): Promise<Franja[]>;
  bloqueos(profesionalId: string, desde: Date, hasta: Date): Promise<Bloqueo[]>;
  ocupados(profesionalId: string, desde: Date, hasta: Date): Promise<Ocupado[]>;
  // RN-16: la clienta se reconoce por su teléfono; si no existe, se crea
  buscarOCrearCliente(
    nombre: string,
    telefono: string,
  ): Promise<{ id: string; nombre: string }>;
}

export const PORTAL_REPOSITORY = 'IPortalRepository';
