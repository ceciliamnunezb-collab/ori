// Gráfico de barras en SVG, sin librerías: ingresos por período.
// El período con más ingresos va en ámbar; el resto en verde pino.
import { escalaRedonda, etiquetaPeriodo, pesos, pesosCorto, type Agrupacion } from '../../api/reportes'

interface Props {
  serie: { inicio: string; total: number }[]
  agrupar: Agrupacion
}

const ALTO = 220
const MARGEN = { arriba: 16, abajo: 34, izquierda: 64, derecha: 8 }

export function GraficoBarras({ serie, agrupar }: Props) {
  const ancho = Math.max(560, serie.length * 28 + MARGEN.izquierda)
  const maximo = Math.max(...serie.map((p) => p.total), 1)
  // Se destaca un solo período: el primero con el máximo
  const destacado = serie.findIndex((p) => p.total === maximo)
  const tope = escalaRedonda(maximo)
  const util = ALTO - MARGEN.arriba - MARGEN.abajo
  const paso = (ancho - MARGEN.izquierda - MARGEN.derecha) / serie.length
  const barra = Math.min(36, paso * 0.62)
  const cadaCuanto = Math.ceil(serie.length / 12) // no amontonar etiquetas

  return (
    <figure className="grafico">
      <svg
        viewBox={`0 0 ${ancho} ${ALTO}`}
        role="img"
        aria-label={`Ingresos por ${agrupar}: máximo ${pesos(maximo)}`}
      >
        {[0, 0.5, 1].map((t) => {
          const y = MARGEN.arriba + util * (1 - t)
          return (
            <g key={t}>
              <line x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y} y2={y} className="grafico-guia" />
              <text x={MARGEN.izquierda - 8} y={y + 4} textAnchor="end" className="grafico-eje">
                {pesosCorto(tope * t)}
              </text>
            </g>
          )
        })}
        {serie.map((p, i) => {
          const alto = (p.total / tope) * util
          const x = MARGEN.izquierda + paso * i + (paso - barra) / 2
          return (
            <g key={p.inicio}>
              <rect
                x={x}
                y={MARGEN.arriba + util - alto}
                width={barra}
                height={alto}
                className={i === destacado ? 'grafico-barra maxima' : 'grafico-barra'}
              >
                <title>{`${etiquetaPeriodo(p.inicio, agrupar)}: ${pesos(p.total)}`}</title>
              </rect>
              {i % cadaCuanto === 0 && (
                <text x={x + barra / 2} y={ALTO - 12} textAnchor="middle" className="grafico-eje">
                  {etiquetaPeriodo(p.inicio, agrupar)}
                </text>
              )}
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
