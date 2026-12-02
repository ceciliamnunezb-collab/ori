// Reporte de ocupación de la agenda: qué parte del horario de atención se
// usó con turnos, por día de la semana (gráfico) y por día (detalle).
// Sirve para decidir dónde promocionar (días flojos) o sumar horarios
// (días llenos). También mira para adelante: "Próximas 2 semanas".
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import { aFechaIso, DIAS } from '../../api/agenda'
import {
  describirFiltrosOcupacion,
  fechaCorta,
  horas,
  porcentajeTexto,
  traerOcupacion,
  unirDias,
  type FiltrosOcupacion,
  type OcupacionDia,
  type RespuestaOcupacion,
} from '../../api/reportes'
import { useSesion } from '../../sesion/contexto'
import { Campo } from '../../componentes/Campo'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { GraficoOcupacion } from './GraficoOcupacion'

function rangoDelMes(desplazamiento: number): FiltrosOcupacion {
  const hoy = new Date()
  return {
    desde: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento, 1)),
    hasta: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento + 1, 0)),
  }
}

function proximosDias(n: number): FiltrosOcupacion {
  const hoy = new Date()
  return { desde: aFechaIso(hoy), hasta: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + n - 1)) }
}

const ATAJOS = [
  { texto: 'Este mes', rango: () => rangoDelMes(0) },
  { texto: 'Mes anterior', rango: () => rangoDelMes(-1) },
  { texto: 'Próximas 2 semanas', rango: () => proximosDias(14) },
]

export function Ocupacion() {
  const { usuario } = useSesion()
  const [inicial] = useState<FiltrosOcupacion>(() => rangoDelMes(0))
  const [filtros, setFiltros] = useState<FiltrosOcupacion>(inicial)
  const [aplicados, setAplicados] = useState<FiltrosOcupacion | null>(null)
  const [respuesta, setRespuesta] = useState<RespuestaOcupacion | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [cargando, setCargando] = useState(false)

  async function generar(f: FiltrosOcupacion) {
    setCargando(true)
    setErrores([])
    try {
      setRespuesta(await traerOcupacion(f))
      setAplicados(f)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo generar el reporte.'])
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    traerOcupacion(inicial)
      .then((r) => {
        setRespuesta(r)
        setAplicados(inicial)
      })
      .catch((error) => setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo generar el reporte.']))
  }, [inicial])

  async function descargarPdf() {
    const { descargarPdfOcupacion } = await import('./pdfOcupacion')
    descargarPdfOcupacion(respuesta!, aplicados!, usuario?.nombre ?? '')
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    void generar(filtros)
  }

  const r = respuesta?.reporte

  const columnas: Columna<OcupacionDia>[] = [
    {
      titulo: 'Día',
      orden: (d) => d.fecha,
      celda: (d) => (
        <>
          <span className="grilla-principal">{fechaCorta(d.fecha)}</span>
          <small className="grilla-secundario">
            {DIAS[d.diaSemana]}
            {d.bloqueado && ' · bloqueado'}
          </small>
        </>
      ),
    },
    { titulo: 'Turnos', orden: (d) => d.turnos, celda: (d) => d.turnos },
    { titulo: 'Ocupado', orden: (d) => d.ocupadoMin, celda: (d) => horas(d.ocupadoMin) },
    { titulo: 'Disponible', orden: (d) => d.disponibleMin, celda: (d) => (d.bloqueado ? '—' : horas(d.disponibleMin)) },
    {
      titulo: 'Ocupación',
      orden: (d) => d.porcentaje,
      celda: (d) =>
        d.bloqueado ? (
          '—'
        ) : (
          <span className="ocupacion-celda">
            {porcentajeTexto(d.porcentaje)}
            <span className="ocupacion-barra" style={{ width: `${Math.min(d.porcentaje, 100)}%` }} />
          </span>
        ),
    },
  ]

  return (
    <section className="pagina">
      <p className="rotulo">Reportes</p>
      <div className="cabecera-abm">
        <h1 className="titular">Ocupación de la agenda</h1>
        {r && aplicados && (
          <button className="boton boton-secundario" onClick={() => void descargarPdf()}>
            Descargar PDF
            <Flecha />
          </button>
        )}
      </div>
      <Ornamento />
      <p className="bajada">
        Qué parte del horario de atención se usó con turnos. Los días flojos son buenos para promociones; los llenos, para
        sumar horarios.
      </p>

      <form className="filtros-reporte" onSubmit={enviar}>
        <div className="atajos">
          {ATAJOS.map((a) => (
            <button
              key={a.texto}
              type="button"
              className="enlace"
              onClick={() => {
                const f = a.rango()
                setFiltros(f)
                void generar(f)
              }}
            >
              {a.texto}
            </button>
          ))}
        </div>
        <div className="filtros-campos">
          <Campo etiqueta="Desde" type="date" required value={filtros.desde} onChange={(e) => setFiltros({ ...filtros, desde: e.target.value })} />
          <Campo etiqueta="Hasta" type="date" required value={filtros.hasta} onChange={(e) => setFiltros({ ...filtros, hasta: e.target.value })} />
        </div>
        <button className="boton boton-principal" disabled={cargando}>
          {cargando ? 'Generando…' : 'Generar reporte'}
          {!cargando && <Flecha />}
        </button>
      </form>

      <AvisoError errores={errores} />

      {r && aplicados && (
        <>
          <p className="filtros-aplicados">
            {describirFiltrosOcupacion(aplicados).map(([nombre, valor]) => (
              <span key={nombre}>
                {nombre}: <strong>{valor}</strong>
              </span>
            ))}
          </p>

          <dl className="totales">
            <div>
              <dt>Ocupación</dt>
              <dd>{porcentajeTexto(r.porcentaje)}</dd>
            </div>
            <div>
              <dt>Horas con turnos</dt>
              <dd>
                {horas(r.ocupadoMin)}
                <small className="totales-de">de {horas(r.disponibleMin)} de atención</small>
              </dd>
            </div>
            <div>
              <dt>Turnos</dt>
              <dd>{r.turnos}</dd>
            </div>
          </dl>

          {r.porDia.length === 0 ? (
            <p className="grilla-vacia">En este período no hay días de atención.</p>
          ) : (
            <>
              <h2 className="titulo-seccion seccion-reporte">Por día de la semana</h2>
              {r.masOcupados.length > 0 && (
                <p className="lectura-grafico">
                  Más ocupado: <strong>{unirDias(r.masOcupados)}</strong>. Menos ocupado:{' '}
                  <strong>{unirDias(r.menosOcupados)}</strong>.
                </p>
              )}
              <GraficoOcupacion serie={r.porDiaSemana} />

              <h2 className="titulo-seccion seccion-reporte">Detalle por día</h2>
              <Grilla
                filas={r.porDia}
                columnas={columnas}
                clave={(d) => d.fecha}
                textoBusqueda={(d) => `${fechaCorta(d.fecha)} ${DIAS[d.diaSemana]}`}
                sustantivo={['día', 'días']}
              />
            </>
          )}
        </>
      )}
    </section>
  )
}
