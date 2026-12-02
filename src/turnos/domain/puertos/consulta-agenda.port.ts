// src/turnos/domain/puertos/consulta-agenda.port.ts
// Lado de lectura de la agenda: datos ya armados para mostrar (cliente,
// servicios, cobro), sin reconstruir entidades de dominio. Las operaciones
// que cambian un turno siguen pasando por ITurnoRepository y los casos de uso.

export type EstadoAgenda =
  | 'PENDIENTE'
  | 'CONFIRMADO'
  | 'CANCELADO'
  | 'RECHAZADO'
  | 'COMPLETADO'
  | 'AUSENTE';

export interface TurnoAgenda {
  id: string;
  profesionalId: string;
  fechaHora: Date;
  duracionMin: number;
  estado: EstadoAgenda;
  observaciones: string | null;
  cliente: { id: string; nombre: string; telefono: string };
  servicios: {
    servicioId: string;
    nombre: string;
    duracionMin: number;
    precio: number | null;
  }[];
  cobro: {
    importe: number;
    medioPago: string;
    transferenciaVerificada: boolean;
  } | null;
}

export interface ServicioAgenda {
  id: string;
  nombre: string;
  duracionMin: number;
  precio: number | null; // null = "a consultar" (RN-05)
  esCombo: boolean;
}

export interface ClienteAgenda {
  id: string;
  nombre: string;
  telefono: string;
}

export interface IConsultaAgenda {
  turnosEntre(desde: Date, hasta: Date): Promise<TurnoAgenda[]>;
  serviciosActivos(): Promise<ServicioAgenda[]>;
  buscarClientes(texto: string, limite: number): Promise<ClienteAgenda[]>;
}
