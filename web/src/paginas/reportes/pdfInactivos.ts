// PDF del reporte de clientes inactivos (A4 vertical), armado con jsPDF.
// Incluye los filtros aplicados, quién lo generó y cuándo, el resumen, el
// gráfico por tiempo sin venir y el detalle.
import { jsPDF } from 'jspdf'
import { telefonoLegible } from '../../api/negocio'
import { describirFiltrosInactivos, fechaCorta, type FiltrosInactivos, type RespuestaInactivos } from '../../api/reportes'

const PINO: [number, number, number] = [30, 91, 87]
const AMBAR: [number, number, number] = [232, 163, 61]
const TINTA: [number, number, number] = [31, 41, 46]
const SUAVE: [number, number, number] = [110, 116, 118]
const LINEA: [number, number, number] = [221, 214, 200]

const MARGEN = 18
const ANCHO = 210 - MARGEN * 2

export function descargarPdfInactivos(r: RespuestaInactivos, f: FiltrosInactivos, usuario: string) {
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
  texto('Clientes inactivos', MARGEN + ANCHO, y + 4, 16, PINO, 'normal', 'right')
  y += 12
  linea(y)
  y += 6

  // --- Filtros aplicados
  texto('FILTROS APLICADOS', MARGEN, y, 8, SUAVE)
  y += 5
  for (const [nombre, valor] of describirFiltrosInactivos(f)) {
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
    ['Clientes inactivos', String(rep.inactivos.length)],
    ['De los que vinieron', String(rep.clientesConVisitas)],
    ['Porcentaje inactivo', `${rep.porcentaje} %`],
  ].forEach(([nombre, valor], i) => {
    const x = MARGEN + (ANCHO / 3) * i
    texto(nombre, x, y, 8.5, SUAVE)
    texto(valor, x, y + 8, 16, PINO)
  })
  y += 16

  // --- Gráfico: barras horizontales por tiempo sin venir
  titulo('Por tiempo sin venir')
  const maximo = Math.max(1, ...rep.porRango.map((x) => x.cantidad))
  const anchoEtiqueta = 38
  const anchoBarra = ANCHO - anchoEtiqueta - 18
  for (const x of rep.porRango) {
    nuevaPaginaSiHaceFalta(9)
    texto(x.rango, MARGEN, y + 3.5, 9)
    const largo = (x.cantidad / maximo) * anchoBarra
    doc.setFillColor(...(x.cantidad === maximo ? AMBAR : PINO))
    if (largo > 0) doc.rect(MARGEN + anchoEtiqueta, y, largo, 5, 'F')
    texto(String(x.cantidad), MARGEN + anchoEtiqueta + largo + 2, y + 3.8, 9, TINTA)
    y += 8
  }
  y += 2

  // --- Detalle
  titulo('Detalle')
  const anchos = [52, 34, 52, 22, ANCHO - 160]
  const encabezados = ['Cliente', 'Teléfono', 'Última visita', 'Días', 'Visitas']
  let x = MARGEN
  encabezados.forEach((e, i) => {
    const derecha = i >= 3
    texto(e.toUpperCase(), derecha ? x + anchos[i] : x, y, 7.5, SUAVE, 'normal', derecha ? 'right' : 'left')
    x += anchos[i]
  })
  y += 2.5
  linea(y)
  y += 5
  for (const c of rep.inactivos) {
    nuevaPaginaSiHaceFalta(7)
    const celdas = [
      recortar(`${c.nombre}${c.habitual ? ' (habitual)' : ''}`, 30),
      telefonoLegible(c.telefono),
      recortar(`${fechaCorta(new Date(c.ultimaVisita).toLocaleDateString('sv-SE'))} · ${c.ultimoServicio}`, 30),
      String(c.diasSinVenir),
      String(c.visitas),
    ]
    x = MARGEN
    celdas.forEach((t, i) => {
      const derecha = i >= 3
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
    texto('Ori · Clientes inactivos', MARGEN, 297 - 10, 7.5, SUAVE)
    texto(`Página ${p} de ${paginas}`, MARGEN + ANCHO, 297 - 10, 7.5, SUAVE, 'normal', 'right')
  }

  doc.save(`ori-clientes-inactivos-${f.dias}-dias-${generado.toLocaleDateString('sv-SE')}.pdf`)
}

function recortar(t: string, max: number) {
  return t.length > max ? `${t.slice(0, max - 1)}…` : t
}
