// ABM de soporte: clientes y servicios.
import { api } from './cliente'

export interface Clienta {
  id: string
  nombre: string
  telefono: string
  email: string | null
  cumpleDia: number | null // cumpleaños sin año
  cumpleMes: number | null
  esHabitual: boolean
  aceptaPromociones: boolean
  cantidadTurnos: number
  ultimoTurno: string | null
}

export type DatosClienta = Omit<Clienta, 'id' | 'cantidadTurnos' | 'ultimoTurno'>

export type Visibilidad = 'PUBLICO' | 'OCULTO' | 'A_CONSULTAR'

// Servicio que incluye un combo
export interface ServicioIncluido {
  id: string
  nombre: string
  descripcion: string | null
  duracionMin: number
  precio: number | null
}

export interface ServicioAbm {
  id: string
  nombre: string
  descripcion: string | null
  categoria: string | null
  duracionMin: number
  precio: number | null
  visibilidadPrecio: Visibilidad
  diasSeguimiento: number | null
  activo: boolean
  cantidadTurnos: number
  esCombo: boolean
  incluye: ServicioIncluido[]
  enCombos: string[] // nombres de los combos que lo incluyen
  vigenteDesde: string | null // "2026-12-01"
  vigenteHasta: string | null
}

export type DatosServicio = Omit<ServicioAbm, 'id' | 'cantidadTurnos' | 'incluye' | 'enCombos'> & {
  incluye: string[] // ids, en orden
}

// Una visita en la ficha de la clienta
export interface Visita {
  turnoId: string
  fechaHora: string
  estado: string
  servicios: string[]
  observaciones: string | null
  detalleServicio: string | null // qué se hizo (RN-22)
  cobro: { importe: number | null; medioPago: string } | null // importe: solo si se ven los cobros
}

export const historialClienta = async (id: string) =>
  (await api<{ visitas: Visita[] }>(`/clientes/${id}/historial`)).visitas

export const anotarDetalle = (turnoId: string, detalle: string) =>
  api(`/turnos/${turnoId}/detalle-servicio`, { metodo: 'PUT', cuerpo: { detalle } })

export const clientas = async () => (await api<{ clientes: Clienta[] }>('/clientes')).clientes
export const crearClienta = (d: Partial<DatosClienta>) => api<{ id: string }>('/clientes', { metodo: 'POST', cuerpo: d })
export const modificarClienta = (id: string, d: DatosClienta) => api(`/clientes/${id}`, { metodo: 'PUT', cuerpo: d })
export const eliminarClienta = (id: string) => api(`/clientes/${id}`, { metodo: 'DELETE' })

export const servicios = () => api<{ servicios: ServicioAbm[]; categorias: string[] }>('/servicios')
export const crearServicio = (d: DatosServicio) => api<{ id: string }>('/servicios', { metodo: 'POST', cuerpo: d })
export const modificarServicio = (id: string, d: DatosServicio) => api(`/servicios/${id}`, { metodo: 'PUT', cuerpo: d })
export const eliminarServicio = (id: string) => api(`/servicios/${id}`, { metodo: 'DELETE' })

// Teléfono para mostrar: mismo formato en toda la app
export { telefonoLegible } from './negocio'
