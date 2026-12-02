// Portal de reservas: API pública (sin sesión)
import { api } from './cliente'
import type { Negocio } from './negocio'
import type { ServicioPublico } from '../paginas/reserva/servicioPublico'

export interface DatosPortal {
  negocio: Negocio | null
  servicios: ServicioPublico[]
  ventanaReservaDias: number
}

// Un día con sus horarios libres ("09:30"); vacío si no hay lugar
export interface DiaLibre {
  fecha: string // "2026-12-04"
  horarios: string[]
}

export interface PedidoTurno {
  servicioIds: string[]
  fechaHora: string // ISO
  nombre: string
  telefono: string
  comentario: string
  sitio: string // campo trampa: siempre vacío
}

export interface TurnoPedido {
  servicio: string
  fechaHora: string
  duracionMin: number
  estado: string
}

export const traerPortal = () => api<DatosPortal & { ok: true }>('/publico/portal')

export const traerDisponibilidad = async (servicioIds: string[]) =>
  (await api<{ dias: DiaLibre[] }>(`/publico/disponibilidad?servicioIds=${servicioIds.map(encodeURIComponent).join(',')}`)).dias

export const pedirTurno = async (pedido: PedidoTurno) =>
  (await api<{ turno: TurnoPedido }>('/publico/turnos', { metodo: 'POST', cuerpo: pedido })).turno

// "2026-12-04" + "09:30" -> fecha local
export function fechaDelDia(fecha: string, hora = '00:00') {
  const [a, m, d] = fecha.split('-').map(Number)
  const [hh, mm] = hora.split(':').map(Number)
  return new Date(a, m - 1, d, hh, mm)
}
