// src/clientes/domain/cliente-repository.port.ts
import type { ClienteVista, DatosCliente, VisitaCliente } from './cliente';

export interface IClienteRepository {
  listar(): Promise<ClienteVista[]>;
  existe(id: string): Promise<boolean>;
  // id del cliente que ya tiene ese teléfono (salvo el indicado), o null
  duenoDelTelefono(telefono: string, salvoId?: string): Promise<string | null>;
  crear(datos: DatosCliente): Promise<string>;
  actualizar(id: string, datos: DatosCliente): Promise<void>;
  cantidadDeTurnos(id: string): Promise<number>;
  eliminar(id: string): Promise<void>;
  historial(id: string): Promise<VisitaCliente[]>;
}

export const CLIENTE_REPOSITORY = 'IClienteRepository';
