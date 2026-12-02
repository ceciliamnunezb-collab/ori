// src/reportes/domain/fuente-clientes.port.ts
import type { ClienteConVisitas } from './reporte-inactivos';

export interface IFuenteClientes {
  // Clientes del profesional con sus turnos completados y si tienen un
  // turno pendiente o confirmado más adelante
  clientesConVisitas(
    profesionalId: string,
    ahora: Date,
  ): Promise<ClienteConVisitas[]>;
}

export const FUENTE_CLIENTES = 'IFuenteClientes';
