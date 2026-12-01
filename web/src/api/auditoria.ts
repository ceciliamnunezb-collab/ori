// Auditoría: sesiones, cambios en turnos e historia de un turno.
import { api } from './cliente'

export type Resultado = 'EXITOSO' | 'CLAVE_INCORRECTA' | 'USUARIO_INEXISTENTE' | 'BLOQUEADO' | 'INACTIVO'

export interface Sesion {
  id: string
  usuario: { id: string; nombre: string } | null
  emailIngresado: string
  resultado: Resultado
  inicio: string
  fin: string | null
  estado: 'ABIERTA' | 'CERRADA' | 'VENCIDA' | null
  ip: string | null
  agente: string | null
}

export interface Evento {
  turnoId: string
  fecha: string
  usuario: { id: string; nombre: string } | null
  titulo: string
  lineas: string[]
}

export interface TurnoResumen {
  id: string
  clienta: string
  fechaHora: string
  estado: string
}

export interface FiltrosAuditoria {
  desde: string
  hasta: string
  usuarioId: string
  extra: string // resultado (sesiones) u operación (cambios)
}

export const RESULTADOS: Record<Resultado, string> = {
  EXITOSO: 'Ingresó',
  CLAVE_INCORRECTA: 'Clave incorrecta',
  USUARIO_INEXISTENTE: 'Email desconocido',
  BLOQUEADO: 'Usuario bloqueado',
  INACTIVO: 'Usuario dado de baja',
}

export const OPERACIONES: Record<string, string> = {
  ALTA: 'Altas',
  MODIFICACION: 'Modificaciones',
  BAJA: 'Bajas',
}

type Usuarios = { usuarios: { id: string; nombre: string }[] }

function consulta(f: FiltrosAuditoria, extra: 'resultado' | 'operacion') {
  const q = new URLSearchParams({ desde: f.desde, hasta: f.hasta })
  if (f.usuarioId) q.set('usuarioId', f.usuarioId)
  if (f.extra) q.set(extra, f.extra)
  return q
}

export const sesiones = (f: FiltrosAuditoria) =>
  api<{ sesiones: Sesion[] } & Usuarios>(`/auditoria/sesiones?${consulta(f, 'resultado')}`)

export const cambios = (f: FiltrosAuditoria) =>
  api<{ eventos: (Evento & { turno: TurnoResumen | null })[] } & Usuarios>(
    `/auditoria/cambios?${consulta(f, 'operacion')}`,
  )

export const historial = (turnoId: string) =>
  api<{ turno: TurnoResumen | null; eventos: Evento[] }>(`/auditoria/turnos/${turnoId}`)

// "Chrome en Windows" a partir del user-agent, para leerlo de un vistazo
export function navegador(agente: string | null) {
  if (!agente) return '—'
  const nav = /Edg\//.test(agente)
    ? 'Edge'
    : /Chrome\//.test(agente)
      ? 'Chrome'
      : /Firefox\//.test(agente)
        ? 'Firefox'
        : /Safari\//.test(agente)
          ? 'Safari'
          : null
  const so = /Windows/.test(agente)
    ? 'Windows'
    : /Android/.test(agente)
      ? 'Android'
      : /iPhone|iPad/.test(agente)
        ? 'iPhone'
        : /Mac OS/.test(agente)
          ? 'Mac'
          : /Linux/.test(agente)
            ? 'Linux'
            : null
  return nav ? `${nav}${so ? ` en ${so}` : ''}` : agente.slice(0, 40)
}

export function fechaHora(iso: string) {
  return new Date(iso).toLocaleString('es-AR', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export interface EventoCliente {
  clienteId: string
  fecha: string
  usuario: { id: string; nombre: string } | null
  titulo: string
  lineas: string[]
}

export const cambiosClientes = (f: FiltrosAuditoria) =>
  api<{ eventos: (EventoCliente & { clienta: string | null })[] } & Usuarios>(
    `/auditoria/clientes?${consulta(f, 'operacion')}`,
  )

export const historialCliente = (clienteId: string) =>
  api<{ eventos: EventoCliente[] }>(`/auditoria/clientes/${clienteId}`)
