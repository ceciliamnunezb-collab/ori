// ABM de seguridad: usuarios, grupos y el catálogo de permisos.
import { api } from './cliente'

export interface Permiso {
  id: string
  codigo: string
  nombre: string
  requiere: string[] // permisos sin los que este no se puede usar (RN-40)
}

export interface Grupo {
  id: string
  nombre: string
  descripcion: string | null
  permisos: string[] // códigos propios, sin los heredados
  subgrupos: { id: string; nombre: string }[]
  cantidadUsuarios: number
}

export interface UsuarioAbm {
  id: string
  nombre: string
  email: string
  activo: boolean
  bloqueado: boolean
  grupos: { id: string; nombre: string }[]
  permisosDirectos: string[]
}

// Áreas del sistema, según el prefijo del código del permiso
export const AREAS: Record<string, string> = {
  TUR: 'Turnos',
  COB: 'Cobros',
  CLI: 'Clientes',
  SRV: 'Servicios',
  NOT: 'Notificaciones',
  REP: 'Reportes',
  AGE: 'Configuración de la agenda',
  NEG: 'Datos del negocio',
  USR: 'Usuarios',
  GRP: 'Grupos y permisos',
  AUD: 'Auditoría',
}

export const permisos = async () => (await api<{ permisos: Permiso[] }>('/seguridad/permisos')).permisos
export const grupos = async () => (await api<{ grupos: Grupo[] }>('/seguridad/grupos')).grupos
export const usuarios = async () => (await api<{ usuarios: UsuarioAbm[] }>('/seguridad/usuarios')).usuarios

export const crearUsuario = (datos: { nombre: string; email: string; clave: string; grupoIds: string[] }) =>
  api<{ id: string }>('/seguridad/usuarios', { metodo: 'POST', cuerpo: datos })
export const modificarUsuario = (id: string, datos: { nombre: string; email: string }) =>
  api(`/seguridad/usuarios/${id}`, { metodo: 'PUT', cuerpo: datos })
export const gruposDeUsuario = (id: string, grupoIds: string[]) =>
  api(`/seguridad/usuarios/${id}/grupos`, { metodo: 'PUT', cuerpo: { grupoIds } })
export const resetearClave = (id: string) =>
  api<{ mensaje: string }>(`/seguridad/usuarios/${id}/resetear-clave`, { metodo: 'POST' })
export const desbloquear = (id: string) => api(`/seguridad/usuarios/${id}/desbloquear`, { metodo: 'POST' })
export const cambiarActivo = (id: string, activo: boolean) =>
  api(`/seguridad/usuarios/${id}/${activo ? 'alta' : 'baja'}`, { metodo: 'POST' })

export const crearGrupo = (datos: { nombre: string; descripcion: string }) =>
  api<{ id: string }>('/seguridad/grupos', { metodo: 'POST', cuerpo: datos })
export const modificarGrupo = (id: string, datos: { nombre: string; descripcion: string }) =>
  api(`/seguridad/grupos/${id}`, { metodo: 'PUT', cuerpo: datos })
export const eliminarGrupo = (id: string) => api(`/seguridad/grupos/${id}`, { metodo: 'DELETE' })
export const permisosDeGrupo = (id: string, codigos: string[]) =>
  api(`/seguridad/grupos/${id}/permisos`, { metodo: 'PUT', cuerpo: { permisos: codigos } })
export const subgruposDeGrupo = (id: string, subgrupos: string[]) =>
  api(`/seguridad/grupos/${id}/subgrupos`, { metodo: 'PUT', cuerpo: { subgrupos } })

// Permisos que un grupo recibe de los grupos que incluye (Composite), con el
// nombre del grupo del que viene cada uno.
export function heredados(subgrupoIds: string[], todos: Grupo[]): Map<string, string> {
  const porId = new Map(todos.map((g) => [g.id, g]))
  const resultado = new Map<string, string>()
  const visitar = (id: string, visitados: Set<string>) => {
    const g = porId.get(id)
    if (!g || visitados.has(id)) return
    visitados.add(id)
    g.permisos.forEach((c) => !resultado.has(c) && resultado.set(c, g.nombre))
    g.subgrupos.forEach((s) => visitar(s.id, visitados))
  }
  subgrupoIds.forEach((id) => visitar(id, new Set()))
  return resultado
}
