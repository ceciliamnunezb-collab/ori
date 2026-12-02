// Gráfico de barras en SVG, sin librerías: ocupación por día de la semana,
// de 0 a 100 %. El día más ocupado va en ámbar; el resto en verde pino.
import { porcentajeTexto } from '../../api/reportes'

interface Props {
  serie: { nombre: string; porcentaje: number }[]
}

const ALTO = 220
const MARGEN = { arriba: 22, abajo: 34, izquierda: 48, derecha: 8 }

export function GraficoOcupacion({ serie }: Props) {
  const ancho = 560
  const util = ALTO - MARGEN.arriba - MARGEN.abajo
  const paso = (ancho - MARGEN.izquierda - MARGEN.derecha) / Math.max(serie.length, 1)
  const barra = Math.min(56, paso * 0.6)
  const maximo = Math.max(...serie.map((p) => p.porcentaje), 0)
  const destacado = maximo > 0 ? serie.findIndex((p) => p.porcentaje === maximo) : -1

  return (
    <figure className="grafico">
      <svg viewBox={`0 0 ${ancho} ${ALTO}`} role="img" aria-label="Ocupación por día de la semana">
        {[0, 0.5, 1].map((t) => {
          const y = MARGEN.arriba + util * (1 - t)
          return (
            <g key={t}>
              <line x1={MARGEN.izquierda} x2={ancho - MARGEN.derecha} y1={y} y2={y} className="grafico-guia" />
              <text x={MARGEN.izquierda - 8} y={y + 4} textAnchor="end" className="grafico-eje">
                {t * 100} %
              </text>
            </g>
          )
        })}
        {serie.map((p, i) => {
          const alto = (Math.min(p.porcentaje, 100) / 100) * util
          const x = MARGEN.izquierda + paso * i + (paso - barra) / 2
          return (
            <g key={p.nombre}>
              <rect
                x={x}
                y={MARGEN.arriba + util - alto}
                width={barra}
                height={alto}
                className={i === destacado ? 'grafico-barra maxima' : 'grafico-barra'}
              >
                <title>{`${p.nombre}: ${porcentajeTexto(p.porcentaje)}`}</title>
              </rect>
              <text x={x + barra / 2} y={MARGEN.arriba + util - alto - 6} textAnchor="middle" className="grafico-eje">
                {porcentajeTexto(p.porcentaje)}
              </text>
              <text x={x + barra / 2} y={ALTO - 12} textAnchor="middle" className="grafico-eje">
                {p.nombre}
              </text>
            </g>
          )
        })}
      </svg>
    </figure>
  )
}
