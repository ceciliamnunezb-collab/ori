// src/auditoria/domain/consulta-auditoria.port.ts
import type { Operacion, RegistroAuditoria } from './historial-turno';

export type EstadoSesion = 'ABIERTA' | 'CERRADA' | 'VENCIDA' | null; // null: fallida

export interface SesionVista {
  id: string;
  usuario: { id: string; nombre: string } | null;
  emailIngresado: string;
  resultado: string;
  inicio: string;
  fin: string | null; // cierre explícito o vencimiento
  estado: EstadoSesion;
  ip: string | null;
  agente: string | null;
}

export interface FiltrosAuditoria {
  desde: Date;
  hasta: Date; // exclusive
  usuarioId?: string;
}

export interface TurnoResumen {
  id: string;
  clienta: string;
  fechaHora: string;
  estado: string;
}

export interface IConsultaAuditoria {
  sesiones(
    f: FiltrosAuditoria & { resultado?: string },
  ): Promise<SesionVista[]>;
  registros(
    f: FiltrosAuditoria & { operacion?: Operacion },
  ): Promise<RegistroAuditoria[]>;
  registrosDeTurno(turnoId: string): Promise<RegistroAuditoria[]>;
  turnos(ids: string[]): Promise<TurnoResumen[]>;
  nombresDeServicios(): Promise<Map<string, string>>;
  usuarios(): Promise<{ id: string; nombre: string }[]>;
}

export const CONSULTA_AUDITORIA = 'IConsultaAuditoria';
