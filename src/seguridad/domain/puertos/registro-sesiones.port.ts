// src/seguridad/domain/puertos/registro-sesiones.port.ts
// Auditoría de ingresos: cada intento de inicio de sesión y su cierre.

export type ResultadoIngreso =
  | 'EXITOSO'
  | 'CLAVE_INCORRECTA'
  | 'USUARIO_INEXISTENTE'
  | 'BLOQUEADO'
  | 'INACTIVO';

export interface OrigenPedido {
  ip: string | null;
  agente: string | null; // navegador
}

export interface NuevoIngreso extends OrigenPedido {
  id: string;
  usuarioId: string | null;
  emailIngresado: string;
  resultado: ResultadoIngreso;
}

export interface IRegistroSesiones {
  registrar(ingreso: NuevoIngreso): Promise<void>;
  fijarVencimiento(id: string, expira: Date): Promise<void>;
  // true si la sesión existe, fue exitosa, no se cerró y no venció
  estaAbierta(id: string): Promise<boolean>;
  cerrar(id: string): Promise<void>;
}

export const REGISTRO_SESIONES = 'IRegistroSesiones';
