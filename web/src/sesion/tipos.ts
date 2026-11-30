export interface UsuarioSesion {
  id: string
  nombre: string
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
  tienePermiso: (codigo: string) => boolean
}
