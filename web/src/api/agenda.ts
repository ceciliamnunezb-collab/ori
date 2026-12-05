// Llamadas de la pantalla de Agenda y formatos de fecha y dinero.
import { api } from './cliente'

export type EstadoTurno = 'PENDIENTE' | 'CONFIRMADO' | 'CANCELADO' | 'RECHAZADO' | 'COMPLETADO' | 'AUSENTE'

export interface ServicioDelTurno {
  servicioId: string
  nombre: string
  duracionMin: number
  precio: number | null
}

export interface TurnoAgenda {
  id: string
  profesionalId: string
  fechaHora: string
  fin: string
  duracionMin: number
  estado: EstadoTurno
  observaciones: string | null
  cliente: { id: string; nombre: string; telefono: string }
  servicios: ServicioDelTurno[]
  cobro: { importe: number; medioPago: string; transferenciaVerificada: boolean } | null
  simultaneos: number
  maxSimultaneos: number
}

export interface Servicio {
  id: string
  nombre: string
  duracionMin: number
  precio: number | null
  esCombo: boolean
}

export interface Cliente {
  id: string
  nombre: string
  telefono: string
}

export const ESTADOS: Record<EstadoTurno, string> = {
  PENDIENTE: 'Pendiente',
  CONFIRMADO: 'Confirmado',
  CANCELADO: 'Cancelado',
  RECHAZADO: 'Rechazado',
  COMPLETADO: 'Completado',
  AUSENTE: 'No vino',
}

// --- Fechas: la agenda trabaja en la hora local del navegador ---

export const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
export const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

export function sumarDias(fecha: Date, dias: number) {
  return new Date(fecha.getFullYear(), fecha.getMonth(), fecha.getDate() + dias)
}

export function lunesDe(fecha: Date) {
  return sumarDias(fecha, -((fecha.getDay() + 6) % 7))
}

export function mismoDia(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

// 2026-11-30 (sin pasar por UTC, para no correr el día)
export function aFechaIso(fecha: Date) {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${fecha.getFullYear()}-${dos(fecha.getMonth() + 1)}-${dos(fecha.getDate())}`
}

export function hora(fecha: string | Date) {
  return new Date(fecha).toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
}

export function pesos(importe: number) {
  return importe.toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })
}

export function duracion(minutos: number) {
  const h = Math.floor(minutos / 60)
  const m = minutos % 60
  if (!h) return `${m} min`
  return m ? `${h} h ${m} min` : `${h} h`
}

// --- Llamadas ---

export async function traerSemana(lunes: Date) {
  const r = await api<{ turnos: TurnoAgenda[] }>(
    `/agenda/turnos?desde=${aFechaIso(lunes)}&hasta=${aFechaIso(sumarDias(lunes, 6))}`,
  )
  return r.turnos
}

export async function traerServicios() {
  return (await api<{ servicios: Servicio[] }>('/agenda/servicios')).servicios
}

export async function buscarClientes(texto: string) {
  return (await api<{ clientes: Cliente[] }>(`/agenda/clientes?buscar=${encodeURIComponent(texto)}`)).clientes
}

// Turnos que esperan confirmación (los que pidieron las clientas desde el
// portal): de hoy a dos meses, los que todavía no empezaron
export const EVENTO_TURNOS = 'ori:turnos-actualizados'

export async function traerPendientes() {
  const hoy = new Date()
  const r = await api<{ turnos: TurnoAgenda[] }>(
    `/agenda/turnos?desde=${aFechaIso(hoy)}&hasta=${aFechaIso(sumarDias(hoy, 60))}`,
  )
  const ahora = Date.now()
  return r.turnos
    .filter((t) => t.estado === 'PENDIENTE' && new Date(t.fechaHora).getTime() > ahora)
    .sort((a, b) => a.fechaHora.localeCompare(b.fechaHora))
}

// Turnos que ya empezaron y nadie cerró (sin cobro ni "No vino"): los
// confirmados y los pedidos que nunca se confirmaron. Últimos 60 días.
export async function traerSinCerrar() {
  const hoy = new Date()
  const r = await api<{ turnos: TurnoAgenda[] }>(
    `/agenda/turnos?desde=${aFechaIso(sumarDias(hoy, -60))}&hasta=${aFechaIso(hoy)}`,
  )
  const ahora = Date.now()
  return r.turnos
    .filter((t) => (t.estado === 'CONFIRMADO' || t.estado === 'PENDIENTE') && new Date(t.fechaHora).getTime() <= ahora)
    .sort((a, b) => b.fechaHora.localeCompare(a.fechaHora))
}

// Mensajes para avisarle a la clienta un cambio en su turno (RN-19)
const DIAS_CORTOS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const diaYHora = (f: Date) =>
  `${DIAS_CORTOS[f.getDay()]} ${String(f.getDate()).padStart(2, '0')}/${String(f.getMonth() + 1).padStart(2, '0')} a las ${hora(f)}`
const primerNombre = (nombre: string) => nombre.trim().split(/\s+/)[0]

export const mensajeReprogramado = (nombre: string, nueva: Date) =>
  `¡Hola ${primerNombre(nombre)}! Tu turno quedó para el ${diaYHora(nueva)}. ¡Te espero!`

export const mensajeCancelado = (nombre: string, fecha: Date) =>
  `¡Hola ${primerNombre(nombre)}! Te aviso que tu turno del ${diaYHora(fecha)} quedó cancelado. Si querés, coordinamos otro día.`

// Días que se atienden, con los horarios libres para mover este turno
export async function traerHorariosParaReprogramar(turno: TurnoAgenda) {
  const q = new URLSearchParams({
    turnoId: turno.id,
    profesionalId: turno.profesionalId,
    duracionMin: String(turno.duracionMin),
  })
  return (await api<{ dias: DiaConHorarios[] }>(`/agenda/horarios-libres/reprogramar?${q}`)).dias
}

export interface DiaConHorarios {
  fecha: string // "2026-12-04"
  horarios: string[] // ["09:00", "09:30", ...]
}

// Días que se atienden, con los horarios libres para un turno nuevo de esa duración
export async function traerHorariosParaTurnoNuevo(profesionalId: string, duracionMin: number) {
  const q = new URLSearchParams({ profesionalId, duracionMin: String(duracionMin) })
  return (await api<{ dias: DiaConHorarios[] }>(`/agenda/horarios-libres?${q}`)).dias
}

// Mover el turno a otro día u hora (sigue en el mismo estado)
export function reprogramarTurno(id: string, fechaHora: Date) {
  return api(`/turnos/${id}/reprogramar`, { metodo: 'POST', cuerpo: { fechaHora: fechaHora.toISOString() } })
}

export type Accion = 'confirmar' | 'rechazar' | 'cancelar' | 'inasistencia'

export function cambiarEstado(id: string, accion: Accion) {
  return api(`/turnos/${id}/${accion}`, { metodo: 'POST' })
}

export interface NuevoTurno {
  profesionalId: string
  clienteId: string
  fechaHora: string
  duracionMin: number
  servicioIds: string[]
  observaciones?: string
}

// Si las reglas de agenda lo rechazan, la API responde ok: false con los motivos
export function crearTurno(datos: NuevoTurno) {
  return api<{ ok: boolean; errores?: string[] }>('/turnos', {
    metodo: 'POST',
    cuerpo: { origen: 'profesional', ...datos },
  })
}

export interface DatosCobro {
  importe: number
  medioPago: 'EFECTIVO' | 'TRANSFERENCIA'
  transferenciaVerificada: boolean
  preciosInformados: { servicioId: string; precio: number }[]
  requiereSeguimiento: boolean
  detalleServicio?: string // qué se hizo (RN-22)
}

export function registrarCobro(turnoId: string, datos: DatosCobro) {
  return api(`/turnos/${turnoId}/cobro`, { metodo: 'POST', cuerpo: datos })
}

// La transferencia que se registró sin verificar ya llegó
export function marcarTransferenciaRecibida(turnoId: string) {
  return api(`/turnos/${turnoId}/cobro/transferencia-verificada`, { metodo: 'POST' })
}
