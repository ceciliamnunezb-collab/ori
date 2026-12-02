// Reporte de ingresos: tipos, llamada y formatos compartidos con el PDF.
import { api } from './cliente'
import { MESES, pesos } from './agenda'

export { pesos }

export type MedioPago = 'EFECTIVO' | 'TRANSFERENCIA'
export type Agrupacion = 'dia' | 'semana' | 'mes'

export interface Filtros {
  desde: string // 2026-11-01
  hasta: string // 2026-11-30, inclusive
  medioPago: MedioPago | ''
  servicioId: string
  agrupar: Agrupacion
}

export interface Reporte {
  total: number
  cantidad: number
  promedio: number
  porMedioPago: { medio: MedioPago; total: number; cantidad: number }[]
  porVerificar: { total: number; cantidad: number }
  porServicio: { id: string; nombre: string; total: number; cantidad: number }[]
  serie: { inicio: string; total: number }[]
  detalle: { fechaHora: string; clienta: string; servicios: string; medioPago: MedioPago; porVerificar: boolean; importe: number }[]
}

export interface RespuestaReporte {
  generado: string
  servicios: { id: string; nombre: string }[]
  reporte: Reporte
}

export const MEDIOS: Record<MedioPago, string> = { EFECTIVO: 'Efectivo', TRANSFERENCIA: 'Transferencia' }
export const AGRUPACIONES: Record<Agrupacion, string> = { dia: 'Día', semana: 'Semana', mes: 'Mes' }

export function traerIngresos(f: Filtros) {
  const q = new URLSearchParams({ desde: f.desde, hasta: f.hasta, agrupar: f.agrupar })
  if (f.medioPago) q.set('medioPago', f.medioPago)
  if (f.servicioId) q.set('servicioId', f.servicioId)
  return api<RespuestaReporte>(`/reportes/ingresos?${q}`)
}

// "2026-11-02" -> 2/11/2026
export function fechaCorta(iso: string) {
  const [a, m, d] = iso.slice(0, 10).split('-').map(Number)
  return `${d}/${m}/${a}`
}

// Etiqueta del período en el gráfico
export function etiquetaPeriodo(inicio: string, agrupar: Agrupacion) {
  const [a, m, d] = inicio.split('-').map(Number)
  const mes = MESES[m - 1].slice(0, 3)
  if (agrupar === 'mes') return `${mes} ${String(a).slice(2)}`
  return agrupar === 'semana' ? `sem ${d} ${mes}` : `${d} ${mes}`
}

// $ 55.500 -> $ 55,5 mil (para los ejes)
export function pesosCorto(n: number) {
  if (n >= 1_000_000) return `$ ${(n / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} M`
  if (n >= 1000) return `$ ${(n / 1000).toLocaleString('es-AR', { maximumFractionDigits: 1 })} mil`
  return pesos(n)
}

// Texto de los filtros aplicados: se muestra en pantalla y en el PDF
export function describirFiltros(f: Filtros, servicios: { id: string; nombre: string }[]) {
  return [
    ['Período', `${fechaCorta(f.desde)} al ${fechaCorta(f.hasta)}`],
    ['Medio de pago', f.medioPago ? MEDIOS[f.medioPago] : 'Todos'],
    ['Servicio', servicios.find((s) => s.id === f.servicioId)?.nombre ?? 'Todos'],
    ['Agrupado por', AGRUPACIONES[f.agrupar].toLowerCase()],
  ] as const
}

// 63.500 -> 80.000: tope del eje del gráfico con un número redondo
export function escalaRedonda(n: number) {
  const potencia = 10 ** Math.floor(Math.log10(n))
  const pasos = [1, 2, 2.5, 4, 5, 8, 10]
  return (pasos.find((p) => p * potencia >= n) ?? 10) * potencia
}

// ---------- Clientes inactivos ----------
export interface ClienteInactivo {
  id: string
  nombre: string
  telefono: string
  habitual: boolean
  visitas: number
  ultimaVisita: string
  ultimoServicio: string
  diasSinVenir: number
}

export interface RespuestaInactivos {
  generado: string
  reporte: {
    inactivos: ClienteInactivo[]
    porRango: { rango: string; desde: number; cantidad: number }[]
    clientesConVisitas: number
    porcentaje: number
  }
}

export interface FiltrosInactivos {
  dias: number
  soloHabituales: boolean
}

export const OPCIONES_DIAS = [30, 60, 90, 180]

export const traerInactivos = (f: FiltrosInactivos) =>
  api<RespuestaInactivos>(`/reportes/clientes-inactivos?dias=${f.dias}&soloHabituales=${f.soloHabituales}`)

export const describirFiltrosInactivos = (f: FiltrosInactivos): [string, string][] => [
  ['Sin venir hace', `${f.dias} días o más`],
  ['Clientes', f.soloHabituales ? 'Solo habituales (marcados o con 3 visitas o más)' : 'Todos los que vinieron alguna vez'],
]
