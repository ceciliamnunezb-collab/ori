export interface UsuarioSesion {
  id: string
  nombre: string
  comoLlamarte: string | null // cómo quiere que la app lo salude
  nombreParaSaludar: string // el que eligió o, si no, el primer nombre
  email: string
  profesionalId: string | null // agenda en la que da turnos
  permisos: string[]
}

export interface Sesion {
  usuario: UsuarioSesion | null
  cargando: boolean
  // true si la persona tocó "Salir": al volver a ingresar va al inicio
  salioAdrede: boolean
  iniciarSesion: (email: string, clave: string) => Promise<void>
  cerrarSesion: () => void
  // Para reflejar al momento un cambio en Mi cuenta, sin volver a pedirlo
  actualizarUsuario: (cambios: Partial<UsuarioSesion>) => void
  // Con una lista, alcanza con tener alguno de esos permisos
  tienePermiso: (codigo: string | string[]) => boolean
}
