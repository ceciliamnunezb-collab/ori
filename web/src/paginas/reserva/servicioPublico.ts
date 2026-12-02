// Servicio tal como se muestra en el portal de reservas, y sus formatos
export type Visibilidad = 'PUBLICO' | 'OCULTO' | 'A_CONSULTAR'

export interface ServicioPublico {
  id: string
  nombre: string
  descripcion: string | null // qué es o qué incluye
  categoria: string | null
  duracionMin: number
  precio: number | null
  visibilidadPrecio: Visibilidad
  esCombo: boolean
  incluye: { nombre: string; descripcion: string | null }[] // si es combo
  vigenteHasta: string | null // "2026-12-31"
}

export const sinTildes = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

export const duracion = (min: number) =>
  min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`

// Lo que el negocio eligió mostrar del precio, en Servicios
export function precioPublico(s: ServicioPublico): string | null {
  if (s.visibilidadPrecio === 'PUBLICO' && s.precio) return `$${s.precio.toLocaleString('es-AR')}`
  if (s.visibilidadPrecio === 'OCULTO') return 'Consultá precio'
  return 'A consultar'
}

