// src/seguridad/domain/puertos/administracion-seguridad.port.ts
// Persistencia del ABM de seguridad: grupos, permisos y usuarios.
import type { Grupo } from '../grupo';

export interface PermisoVista {
  id: string;
  codigo: string;
  nombre: string;
}

export interface GrupoVista {
  id: string;
  nombre: string;
  descripcion: string | null;
  permisos: string[]; // códigos propios (sin los heredados)
  subgrupos: { id: string; nombre: string }[];
  cantidadUsuarios: number;
}

export interface UsuarioVista {
  id: string;
  nombre: string;
  email: string;
  activo: boolean;
  bloqueado: boolean;
  grupos: { id: string; nombre: string }[];
  permisosDirectos: string[];
}

export interface NuevoUsuario {
  nombre: string;
  email: string;
  passwordHash: string;
  profesionalId: string | null;
  grupoIds: string[];
}

export interface IAdministracionSeguridadRepository {
  listarPermisos(): Promise<PermisoVista[]>;
  listarGrupos(): Promise<GrupoVista[]>;
  cargarArbolDeGrupos(): Promise<Map<string, Grupo>>;
  existeGrupoConNombre(nombre: string, salvoId?: string): Promise<boolean>;
  crearGrupo(nombre: string, descripcion: string | null): Promise<string>;
  actualizarGrupo(
    id: string,
    nombre: string,
    descripcion: string | null,
  ): Promise<void>;
  eliminarGrupo(id: string): Promise<void>;
  reemplazarPermisosDeGrupo(id: string, permisoIds: string[]): Promise<void>;
  reemplazarSubgrupos(id: string, hijoIds: string[]): Promise<void>;

  listarUsuarios(): Promise<UsuarioVista[]>;
  existeUsuario(id: string): Promise<boolean>;
  existeEmail(email: string, salvoId?: string): Promise<boolean>;
  crearUsuario(datos: NuevoUsuario): Promise<string>;
  actualizarUsuario(id: string, nombre: string, email: string): Promise<void>;
  reemplazarGruposDeUsuario(id: string, grupoIds: string[]): Promise<void>;
  reemplazarPermisosDeUsuario(id: string, permisoIds: string[]): Promise<void>;
  cambiarActivo(id: string, activo: boolean): Promise<void>;
  desbloquear(id: string): Promise<void>;
  cambiarClave(id: string, passwordHash: string): Promise<void>;
  cambiarComoLlamarte(id: string, comoLlamarte: string | null): Promise<void>;
}

export const ADMINISTRACION_SEGURIDAD = 'IAdministracionSeguridadRepository';
