// PDF del reporte de ocupación de la agenda (A4 vertical), armado con jsPDF.
// Incluye los filtros aplicados, quién lo generó y cuándo, el resumen, el
// gráfico por día de la semana y el detalle por día.
import { jsPDF } from 'jspdf'
import { DIAS } from '../../api/agenda'
import {
  describirFiltrosOcupacion,
  fechaCorta,
  horas,
  porcentajeTexto,
  unirDias,
  type FiltrosOcupacion,
  type RespuestaOcupacion,
} from '../../api/reportes'

const PINO: [number, number, number] = [30, 91, 87]
const AMBAR: [number, number, number] = [232, 163, 61]
const TINTA: [number, number, number] = [31, 41, 46]
const SUAVE: [number, number, number] = [110, 116, 118]
const LINEA: [number, number, number] = [221, 214, 200]

const MARGEN = 18
const ANCHO = 210 - MARGEN * 2

export function descargarPdfOcupacion(r: RespuestaOcupacion, f: FiltrosOcupacion, usuario: string) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const generado = new Date(r.generado)
  const rep = r.reporte
  let y = MARGEN

  const texto = (t: string, x: number, yy: number, tam = 10, color = TINTA, estilo = 'normal', alinear: 'left' | 'right' | 'center' = 'left') => {
    doc.setFont('helvetica', estilo)
    doc.setFontSize(tam)
    doc.setTextColor(...color)
    doc.text(t, x, yy, { align: alinear })
  }
  const linea = (yy: number) => {
    doc.setDrawColor(...LINEA)
    doc.setLineWidth(0.2)
    doc.line(MARGEN, yy, MARGEN + ANCHO, yy)
  }
  const nuevaPaginaSiHaceFalta = (alto: number) => {
    if (y + alto > 297 - MARGEN - 8) {
      doc.addPage()
      y = MARGEN
    }
  }
  const titulo = (t: string) => {
    nuevaPaginaSiHaceFalta(20)
    y += 4
    texto(t.toUpperCase(), MARGEN, y, 8, SUAVE)
    y += 3
    linea(y)
    y += 6
  }

  // --- Encabezado
  texto('ori', MARGEN, y + 4, 20, PINO, 'bold')
  const xPunto = MARGEN + doc.getTextWidth('or') + doc.getTextWidth('i') / 2
  doc.setFillColor(...AMBAR)
  doc.circle(xPunto, y - 1.6, 0.9, 'F')
  texto('Ocupación de la agenda', MARGEN + ANCHO, y + 4, 16, PINO, 'normal', 'right')
  y += 12
  linea(y)
  y += 6

  // --- Filtros aplicados
  texto('FILTROS APLICADOS', MARGEN, y, 8, SUAVE)
  y += 5
  for (const [nombre, valor] of describirFiltrosOcupacion(f)) {
    texto(`${nombre}:`, MARGEN, y, 9.5, SUAVE)
    texto(valor, MARGEN + 30, y, 9.5)
    y += 5
  }
  const hora = generado.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
  texto(`Generado por ${usuario} el ${fechaCorta(generado.toLocaleDateString('sv-SE'))} a las ${hora}`, MARGEN, y + 1, 8, SUAVE)
  y += 8

  // --- Resumen
  titulo('Resumen')
  ;[
    ['Ocupación', porcentajeTexto(rep.porcentaje)],
    ['Horas con turnos', `${horas(rep.ocupadoMin)} de ${horas(rep.disponibleMin)}`],
    ['Turnos', String(rep.turnos)],
  ].forEach(([nombre, valor], i) => {
    const x = MARGEN + (ANCHO / 3) * i
    texto(nombre, x, y, 8.5, SUAVE)
    texto(valor, x, y + 8, i === 1 ? 12 : 16, PINO)
  })
  y += 14
  if (rep.masOcupados.length) {
    texto(`Más ocupado: ${unirDias(rep.masOcupados)} · Menos ocupado: ${unirDias(rep.menosOcupados)}`, MARGEN, y, 9, TINTA)
    y += 4
  }

  // --- Gráfico: ocupación por día de la semana (0 a 100 %)
  titulo('Por día de la semana')
  const serie = rep.porDiaSemana
  const altoGrafico = 50
  nuevaPaginaSiHaceFalta(altoGrafico + 14)
  const ejeX = MARGEN + 14
  const anchoUtil = ANCHO - 14
  const paso = anchoUtil / Math.max(serie.length, 1)
  const barra = Math.min(16, paso * 0.6)
  const maximo = Math.max(0, ...serie.map((p) => p.porcentaje))
  y += 4
  for (const t of [0, 0.5, 1]) {
    const yy = y + altoGrafico * (1 - t)
    doc.setDrawColor(...LINEA)
    doc.line(ejeX, yy, MARGEN + ANCHO, yy)
    texto(`${t * 100} %`, ejeX - 2, yy + 1.2, 7, SUAVE, 'normal', 'right')
  }
  serie.forEach((p, i) => {
    const alto = (Math.min(p.porcentaje, 100) / 100) * altoGrafico
    const x = ejeX + paso * i + (paso - barra) / 2
    doc.setFillColor(...(p.porcentaje === maximo && maximo > 0 ? AMBAR : PINO))
    if (alto > 0) doc.rect(x, y + altoGrafico - alto, barra, alto, 'F')
    texto(porcentajeTexto(p.porcentaje), x + barra / 2, y + altoGrafico - alto - 1.5, 7, TINTA, 'normal', 'center')
    texto(p.nombre, x + barra / 2, y + altoGrafico + 5, 7.5, SUAVE, 'normal', 'center')
  })
  y += altoGrafico + 10

  // --- Detalle por día
  titulo('Detalle por día')
  const anchos = [50, 22, 34, 34, ANCHO - 140]
  const encabezados = ['Día', 'Turnos', 'Ocupado', 'Disponible', 'Ocupación']
  let x = MARGEN
  encabezados.forEach((e, i) => {
    const derecha = i >= 1
    texto(e.toUpperCase(), derecha ? x + anchos[i] : x, y, 7.5, SUAVE, 'normal', derecha ? 'right' : 'left')
    x += anchos[i]
  })
  y += 2.5
  linea(y)
  y += 5
  for (const d of rep.porDia) {
    nuevaPaginaSiHaceFalta(7)
    const celdas = [
      `${DIAS[d.diaSemana].slice(0, 3)} ${fechaCorta(d.fecha)}${d.bloqueado ? ' (bloqueado)' : ''}`,
      String(d.turnos),
      horas(d.ocupadoMin),
      d.bloqueado ? '—' : horas(d.disponibleMin),
      d.bloqueado ? '—' : porcentajeTexto(d.porcentaje),
    ]
    x = MARGEN
    celdas.forEach((t, i) => {
      const derecha = i >= 1
      texto(t, derecha ? x + anchos[i] : x, y, 8.5, TINTA, 'normal', derecha ? 'right' : 'left')
      x += anchos[i]
    })
    y += 2.5
    linea(y)
    y += 4.5
  }

  // --- Pie con número de página
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    texto('Ori · Ocupación de la agenda', MARGEN, 297 - 10, 7.5, SUAVE)
    texto(`Página ${p} de ${paginas}`, MARGEN + ANCHO, 297 - 10, 7.5, SUAVE, 'normal', 'right')
  }

  doc.save(`ori-ocupacion-${f.desde}-al-${f.hasta}.pdf`)
}
