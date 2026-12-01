// Datos del negocio: se muestran al pie de cada pantalla.
import { api } from './cliente'

// Un lugar donde atiende; la aclaración dice cuándo (ej.: "Martes y jueves")
export interface Direccion {
  direccion: string
  aclaracion: string | null
}

export const MAX_DIRECCIONES = 5

export interface DatosNegocio {
  nombreNegocio: string | null
  direcciones: Direccion[]
  telefono: string | null
  email: string | null
  instagram: string | null
  threads: string | null
}

// horarioPorDia: el de cada día (0 = domingo), null si ese día no se atiende
export type Negocio = DatosNegocio & { horario: string[]; horarioPorDia: (string | null)[] }

export const traerNegocio = async () => (await api<{ negocio: Negocio | null }>('/negocio')).negocio

export const guardarNegocio = (datos: DatosNegocio) => api('/negocio', { metodo: 'PUT', cuerpo: datos })

// +5493415551234 -> 341 555-1234
export function telefonoLegible(t: string) {
  const m = /^\+549(\d{3})(\d{3})(\d{4})$/.exec(t)
  return m ? `${m[1]} ${m[2]}-${m[3]}` : t
}

// WhatsApp usa el número sin el +
export const enlaceWhatsapp = (t: string) => `https://wa.me/${t.replace(/\D/g, '')}`
export const enlaceMapa = (direccion: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`

// Aviso para que la banda del pie se actualice al guardar los datos
export const EVENTO_NEGOCIO = 'ori:negocio-actualizado'
