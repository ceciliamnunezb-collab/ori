// ABM de soporte: clientes y servicios.
import { api } from './cliente'

export interface Clienta {
  id: string
  nombre: string
  telefono: string
  email: string | null
  fechaNacimiento: string | null
  esHabitual: boolean
  aceptaPromociones: boolean
  cantidadTurnos: number
  ultimoTurno: string | null
}

export type DatosClienta = Omit<Clienta, 'id' | 'cantidadTurnos' | 'ultimoTurno'>

export type Visibilidad = 'PUBLICO' | 'OCULTO' | 'A_CONSULTAR'

export interface ServicioAbm {
  id: string
  nombre: string
  categoria: string | null
  duracionMin: number
  precio: number | null
  visibilidadPrecio: Visibilidad
  diasSeguimiento: number | null
  activo: boolean
  cantidadTurnos: number
}

export type DatosServicio = Omit<ServicioAbm, 'id' | 'cantidadTurnos'>

export const clientas = async () => (await api<{ clientes: Clienta[] }>('/clientes')).clientes
export const crearClienta = (d: Partial<DatosClienta>) => api<{ id: string }>('/clientes', { metodo: 'POST', cuerpo: d })
export const modificarClienta = (id: string, d: DatosClienta) => api(`/clientes/${id}`, { metodo: 'PUT', cuerpo: d })
export const eliminarClienta = (id: string) => api(`/clientes/${id}`, { metodo: 'DELETE' })

export const servicios = () => api<{ servicios: ServicioAbm[]; categorias: string[] }>('/servicios')
export const crearServicio = (d: DatosServicio) => api<{ id: string }>('/servicios', { metodo: 'POST', cuerpo: d })
export const modificarServicio = (id: string, d: DatosServicio) => api(`/servicios/${id}`, { metodo: 'PUT', cuerpo: d })
export const eliminarServicio = (id: string) => api(`/servicios/${id}`, { metodo: 'DELETE' })

// +5493415551234 -> 341 555-1234 (solo para mostrar)
export function telefonoLegible(t: string) {
  const m = /^\+549(\d{3})(\d{3})(\d{4})$/.exec(t)
  return m ? `${m[1]} ${m[2]}-${m[3]}` : t
}
