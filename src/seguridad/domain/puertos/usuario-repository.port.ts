// src/seguridad/domain/puertos/usuario-repository.port.ts
import { Usuario } from '../usuario';

export interface IUsuarioRepository {
  // Devuelve el usuario con sus grupos (y subgrupos) y sus permisos directos
  buscarPorEmail(email: string): Promise<Usuario | null>;
  buscarPorId(id: string): Promise<Usuario | null>;
  // Persiste solo el estado de acceso: intentos fallidos y bloqueo (RN-32)
  guardarEstadoAcceso(usuario: Usuario): Promise<void>;
}

export const USUARIO_REPOSITORY = 'IUsuarioRepository';
