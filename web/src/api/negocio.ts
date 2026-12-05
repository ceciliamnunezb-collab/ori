// Datos del negocio: se muestran al pie de cada pantalla.
import { api } from './cliente'
import { OTRO_PAIS, paisDe } from './telefono'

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
// Características de 3 cifras de Argentina; la de Buenos Aires (11) tiene 2
// y el resto, 4. Sirve para cortar el número donde corresponde.
const CARACTERISTICAS_3 = new Set(
  '220 221 223 230 236 237 249 260 261 263 264 266 280 291 294 297 298 299 336 341 342 343 345 348 351 353 358 362 364 370 376 379 380 381 383 385 387 388'.split(' '),
)

// "+5491145678542" -> "+54 11 4567-8542"; "+5493411113695" -> "+54 341 111-3695"
// Los de otros países: "+59899123456" -> "+598 9912 3456"
// Estados Unidos: "+12124536147" -> "+1 212 453 6147"
export function telefonoLegible(t: string) {
  const m = /^\+549(\d{10})$/.exec(t)
  if (!m) return extranjeroLegible(t)
  const d = m[1]
  const largo = d.startsWith('11') ? 2 : CARACTERISTICAS_3.has(d.slice(0, 3)) ? 3 : 4
  const area = d.slice(0, largo)
  const numero = d.slice(largo)
  const corte = numero.length - 4
  return `+54 ${area} ${numero.slice(0, corte)}-${numero.slice(corte)}`
}

function extranjeroLegible(t: string) {
  if (!/^\+\d{8,15}$/.test(t)) return t
  const pais = paisDe(t)
  const codigo = pais === OTRO_PAIS ? '' : pais
  const resto = t.slice(1 + codigo.length)
  if (codigo === '1' && resto.length === 10) {
    return `+1 ${resto.slice(0, 3)} ${resto.slice(3, 6)} ${resto.slice(6)}`
  }
  const grupos = resto.match(/.{1,4}(?=(.{4})*$)/g) ?? [resto]
  return codigo ? `+${codigo} ${grupos.join(' ')}` : t
}

// WhatsApp usa el número sin el +
export const enlaceWhatsapp = (t: string, texto?: string) =>
  `https://wa.me/${t.replace(/\D/g, '')}${texto ? `?text=${encodeURIComponent(texto)}` : ''}`
export const enlaceMapa = (direccion: string) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(direccion)}`

// Aviso para que la banda del pie se actualice al guardar los datos
export const EVENTO_NEGOCIO = 'ori:negocio-actualizado'
