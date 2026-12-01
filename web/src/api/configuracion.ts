// Configuración de la agenda: turnos simultáneos, horario y días bloqueados.
import { api } from './cliente'

export interface Franja {
  diaSemana: number // 0=domingo … 6=sábado
  horaInicio: string
  horaFin: string
}

export interface Bloqueo {
  id: string
  fechaInicio: string
  fechaFin: string
  motivo: string
}

export interface Configuracion {
  maxSimultaneos: number
  franjas: Franja[]
  bloqueos: Bloqueo[]
}

export async function traerConfiguracion() {
  return (await api<{ configuracion: Configuracion }>('/agenda/configuracion')).configuracion
}

export function guardarSimultaneos(maxSimultaneos: number) {
  return api('/agenda/configuracion/simultaneos', { metodo: 'PUT', cuerpo: { maxSimultaneos } })
}

export function guardarHorario(franjas: Franja[]) {
  return api('/agenda/configuracion/horario', { metodo: 'PUT', cuerpo: { franjas } })
}

export function bloquear(datos: Omit<Bloqueo, 'id'>) {
  return api('/agenda/configuracion/bloqueos', { metodo: 'POST', cuerpo: datos })
}

export function desbloquear(id: string) {
  return api(`/agenda/configuracion/bloqueos/${id}`, { metodo: 'DELETE' })
}
