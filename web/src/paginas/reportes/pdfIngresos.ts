// PDF del reporte de ingresos (A4 vertical), armado con jsPDF.
// Incluye los filtros aplicados, quién lo generó y cuándo, los totales,
// el gráfico, los cortes por servicio y por medio de pago, y el detalle.
import { jsPDF } from 'jspdf'
import {
  describirFiltros,
  escalaRedonda,
  etiquetaPeriodo,
  fechaCorta,
  MEDIOS,
  pesos,
  pesosCorto,
  type Filtros,
  type RespuestaReporte,
} from '../../api/reportes'

const PINO: [number, number, number] = [30, 91, 87]
const AMBAR: [number, number, number] = [232, 163, 61]
const TINTA: [number, number, number] = [31, 41, 46]
const SUAVE: [number, number, number] = [110, 116, 118]
const LINEA: [number, number, number] = [221, 214, 200]

const MARGEN = 18
const ANCHO = 210 - MARGEN * 2

export function descargarPdfIngresos(r: RespuestaReporte, f: Filtros, usuario: string) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' })
  const generado = new Date(r.generado)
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
  // El punto ámbar del logo, sobre la i
  const xPunto = MARGEN + doc.getTextWidth('or') + doc.getTextWidth('i') / 2
  doc.setFillColor(...AMBAR)
  doc.circle(xPunto, y - 1.6, 0.9, 'F')
  texto('Reporte de ingresos', MARGEN + ANCHO, y + 4, 16, PINO, 'normal', 'right')
  y += 12
  linea(y)
  y += 6

  // --- Filtros aplicados
  texto('FILTROS APLICADOS', MARGEN, y, 8, SUAVE)
  y += 5
  for (const [nombre, valor] of describirFiltros(f, r.servicios)) {
    texto(`${nombre}:`, MARGEN, y, 9.5, SUAVE)
    texto(valor, MARGEN + 30, y, 9.5)
    y += 5
  }
  const hora = generado.toLocaleTimeString('es-AR', { hour: '2-digit', minute: '2-digit', hour12: false })
  texto(`Generado por ${usuario} el ${fechaCorta(generado.toLocaleDateString('sv-SE'))} a las ${hora}`, MARGEN, y + 1, 8, SUAVE)
  y += 8

  // --- Totales
  titulo('Resumen')
  const columnas = [
    ['Total cobrado', pesos(r.reporte.total)],
    ['Cobros', String(r.reporte.cantidad)],
    ['Promedio por cobro', pesos(r.reporte.promedio)],
  ]
  columnas.forEach(([nombre, valor], i) => {
    const x = MARGEN + (ANCHO / 3) * i
    texto(nombre, x, y, 8.5, SUAVE)
    texto(valor, x, y + 8, 16, PINO)
  })
  y += 16

  // --- Gráfico
  titulo(`Ingresos por ${f.agrupar === 'dia' ? 'día' : f.agrupar}`)
  const serie = r.reporte.serie
  const altoGrafico = 55
  nuevaPaginaSiHaceFalta(altoGrafico + 10)
  const maximo = Math.max(...serie.map((p) => p.total), 1)
  const destacado = serie.findIndex((p) => p.total === maximo)
  const tope = escalaRedonda(maximo)
  const ejeX = MARGEN + 20
  const anchoUtil = ANCHO - 20
  const paso = anchoUtil / Math.max(serie.length, 1)
  const barra = Math.min(9, paso * 0.62)
  for (const t of [0, 0.5, 1]) {
    const yy = y + altoGrafico * (1 - t)
    doc.setDrawColor(...LINEA)
    doc.line(ejeX, yy, MARGEN + ANCHO, yy)
    texto(pesosCorto(tope * t), ejeX - 2, yy + 1.2, 7, SUAVE, 'normal', 'right')
  }
  const cadaCuanto = Math.ceil(serie.length / 12)
  serie.forEach((p, i) => {
    const alto = (p.total / tope) * altoGrafico
    const x = ejeX + paso * i + (paso - barra) / 2
    doc.setFillColor(...(i === destacado ? AMBAR : PINO))
    if (alto > 0) doc.rect(x, y + altoGrafico - alto, barra, alto, 'F')
    if (i % cadaCuanto === 0) texto(etiquetaPeriodo(p.inicio, f.agrupar), x + barra / 2, y + altoGrafico + 5, 6.5, SUAVE, 'normal', 'center')
  })
  y += altoGrafico + 10

  // --- Tablas
  const tabla = (encabezados: string[], filas: string[][], anchos: number[]) => {
    const alineaDerecha = (i: number) => i > 0
    let x = MARGEN
    nuevaPaginaSiHaceFalta(14)
    encabezados.forEach((e, i) => {
      texto(e.toUpperCase(), alineaDerecha(i) ? x + anchos[i] : x, y, 7.5, SUAVE, 'normal', alineaDerecha(i) ? 'right' : 'left')
      x += anchos[i]
    })
    y += 2.5
    linea(y)
    y += 5
    for (const fila of filas) {
      nuevaPaginaSiHaceFalta(7)
      x = MARGEN
      fila.forEach((celda, i) => {
        texto(celda, alineaDerecha(i) ? x + anchos[i] : x, y, 9, TINTA, 'normal', alineaDerecha(i) ? 'right' : 'left')
        x += anchos[i]
      })
      y += 2.5
      linea(y)
      y += 5
    }
  }
  const porcentaje = (n: number) =>
    r.reporte.total ? `${((n / r.reporte.total) * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} %` : '—'

  titulo('Por servicio')
  tabla(
    ['Servicio', 'Turnos', 'Total', '% del total'],
    r.reporte.porServicio.map((s) => [s.nombre, String(s.cantidad), pesos(s.total), porcentaje(s.total)]),
    [ANCHO - 105, 25, 45, 35],
  )
  titulo('Por medio de pago')
  tabla(
    ['Medio de pago', 'Cobros', 'Total', '% del total'],
    r.reporte.porMedioPago.map((m) => [MEDIOS[m.medio], String(m.cantidad), pesos(m.total), porcentaje(m.total)]),
    [ANCHO - 105, 25, 45, 35],
  )

  titulo('Detalle de cobros')
  // En el detalle, solo el importe va a la derecha
  const anchosDetalle = [24, 50, 55, 30, ANCHO - 159]
  nuevaPaginaSiHaceFalta(14)
  let x = MARGEN
  ;['Fecha', 'Clienta', 'Servicios', 'Medio', 'Importe'].forEach((e, i) => {
    texto(e.toUpperCase(), i === 4 ? x + anchosDetalle[i] : x, y, 7.5, SUAVE, 'normal', i === 4 ? 'right' : 'left')
    x += anchosDetalle[i]
  })
  y += 2.5
  linea(y)
  y += 5
  for (const d of r.reporte.detalle) {
    nuevaPaginaSiHaceFalta(7)
    const celdas = [
      fechaCorta(new Date(d.fechaHora).toLocaleDateString('sv-SE')),
      recortar(d.clienta, 28),
      recortar(d.servicios, 32),
      d.porVerificar ? `${MEDIOS[d.medioPago]} (a verificar)` : MEDIOS[d.medioPago],
      pesos(d.importe),
    ]
    x = MARGEN
    celdas.forEach((c, i) => {
      texto(c, i === 4 ? x + anchosDetalle[i] : x, y, 8.5, TINTA, 'normal', i === 4 ? 'right' : 'left')
      x += anchosDetalle[i]
    })
    y += 2.5
    linea(y)
    y += 4.5
  }

  // --- Pie con número de página
  const paginas = doc.getNumberOfPages()
  for (let p = 1; p <= paginas; p++) {
    doc.setPage(p)
    texto('Ori · Reporte de ingresos', MARGEN, 297 - 10, 7.5, SUAVE)
    texto(`Página ${p} de ${paginas}`, MARGEN + ANCHO, 297 - 10, 7.5, SUAVE, 'normal', 'right')
  }

  doc.save(`ori-ingresos-${f.desde}-al-${f.hasta}.pdf`)
}

function recortar(t: string, max: number) {
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}
