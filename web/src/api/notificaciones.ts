// Notificaciones híbridas: el sistema arma el mensaje y la profesional lo
// manda por WhatsApp con un clic (RF-08).
import { api } from './cliente'

export type TipoNotificacion = 'RECORDATORIO' | 'SEGUIMIENTO' | 'CUMPLEANIOS'
export type EstadoNotificacion = 'PENDIENTE' | 'ENVIADA'

export interface Notificacion {
  id: string
  tipo: TipoNotificacion
  estado: EstadoNotificacion
  mensaje: string
  fechaProgramada: string
  fechaEnvio: string | null
  turnoId: string | null
  cliente: { id: string; nombre: string; telefono: string }
}

export const TIPOS: Record<TipoNotificacion, string> = {
  RECORDATORIO: 'Recordatorios',
  SEGUIMIENTO: 'Seguimientos',
  CUMPLEANIOS: 'Cumpleaños',
}

// Las que corresponden a la vista: para enviar hoy, próximas o enviadas
export async function traerNotificaciones(vista: 'hoy' | 'proximas' | 'enviadas'): Promise<Notificacion[]> {
  const q = new URLSearchParams({
    estado: vista === 'enviadas' ? 'ENVIADA' : 'PENDIENTE',
    ...(vista === 'hoy' ? {} : { incluirFuturas: 'true' }),
  })
  const { notificaciones } = await api<{ notificaciones: Record<string, Notificacion[]> }>(`/notificaciones?${q}`)
  const todas = Object.values(notificaciones).flat()
  const ahora = Date.now()
  if (vista === 'proximas') return todas.filter((n) => new Date(n.fechaProgramada).getTime() > ahora)
  if (vista === 'enviadas') {
    return todas.sort((a, b) => (b.fechaEnvio ?? '').localeCompare(a.fechaEnvio ?? ''))
  }
  return todas
}

// Busca los turnos de las próximas horas que todavía no tienen recordatorio
// (lo mismo que hace el sistema solo cada tanto)
export async function generarRecordatorios() {
  return (await api<{ generadas: number }>('/notificaciones/recordatorios/generar', { metodo: 'POST' })).generadas
}

// Queda como Enviada y devuelve el enlace de WhatsApp con el mensaje
export async function enviarNotificacion(id: string, mensaje: string) {
  return (await api<{ enlace: string }>(`/notificaciones/${id}/enviar`, { metodo: 'POST', cuerpo: { mensaje } })).enlace
}
