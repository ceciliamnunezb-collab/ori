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


export const duracion = (min: number) =>
  min < 60 ? `${min} min` : min % 60 ? `${Math.floor(min / 60)} h ${min % 60} min` : `${min / 60} h`

// Lo que el negocio eligió mostrar del precio, en Servicios
export function precioPublico(s: ServicioPublico): string | null {
  if (s.visibilidadPrecio === 'PUBLICO' && s.precio) return `$${s.precio.toLocaleString('es-AR')}`
  if (s.visibilidadPrecio === 'OCULTO') return 'Consultá precio'
  return 'A consultar'
}


// Total del pedido: lo que tiene precio a la vista y si queda algo a consultar
export function precioTotal(servicios: ServicioPublico[]): { importe: string | null; aConsultar: boolean } {
  const conPrecio = servicios.filter((s) => s.visibilidadPrecio === 'PUBLICO' && s.precio)
  const suma = conPrecio.reduce((t, s) => t + (s.precio ?? 0), 0)
  return {
    importe: conPrecio.length ? `$${suma.toLocaleString('es-AR')}` : null,
    aConsultar: conPrecio.length < servicios.length,
  }
}

// "Total: 2 h 10 min · $24.000" (+ "a consultar" si alguno no muestra precio)
export function totalPublico(servicios: ServicioPublico[]): string {
  const minutos = servicios.reduce((t, s) => t + s.duracionMin, 0)
  const conPrecio = servicios.filter((s) => s.visibilidadPrecio === 'PUBLICO' && s.precio)
  const suma = conPrecio.reduce((t, s) => t + (s.precio ?? 0), 0)
  const sinPrecio = servicios.length - conPrecio.length
  const precio = conPrecio.length
    ? `$${suma.toLocaleString('es-AR')}${sinPrecio ? ' + a consultar' : ''}`
    : 'a consultar'
  return `Total: ${duracion(minutos)} · ${precio}`
}
