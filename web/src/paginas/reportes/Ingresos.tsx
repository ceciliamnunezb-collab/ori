// Reporte de ingresos (solo Administrador): filtros, totales, gráfico por
// período, cortes por servicio y por medio de pago, detalle y PDF.
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import { aFechaIso, hora } from '../../api/agenda'
import {
  AGRUPACIONES,
  describirFiltros,
  fechaCorta,
  MEDIOS,
  pesos,
  traerIngresos,
  type Agrupacion,
  type Filtros,
  type RespuestaReporte,
} from '../../api/reportes'
import { useSesion } from '../../sesion/contexto'
import { Campo } from '../../componentes/Campo'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { GraficoBarras } from './GraficoBarras'

type Detalle = RespuestaReporte['reporte']['detalle'][number]

function rangoDelMes(desplazamiento: number) {
  const hoy = new Date()
  const desde = new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento, 1)
  const hasta = new Date(hoy.getFullYear(), hoy.getMonth() + desplazamiento + 1, 0)
  return { desde: aFechaIso(desde), hasta: aFechaIso(hasta) }
}

const ATAJOS = [
  { texto: 'Este mes', rango: () => rangoDelMes(0), agrupar: 'dia' as Agrupacion },
  { texto: 'Mes anterior', rango: () => rangoDelMes(-1), agrupar: 'dia' as Agrupacion },
  {
    texto: 'Últimos 3 meses',
    rango: () => ({ desde: rangoDelMes(-2).desde, hasta: rangoDelMes(0).hasta }),
    agrupar: 'semana' as Agrupacion,
  },
]

export function Ingresos() {
  const { usuario } = useSesion()
  const [inicial] = useState<Filtros>(() => ({
    ...rangoDelMes(0),
    medioPago: '',
    servicioId: '',
    agrupar: 'dia',
  }))
  const [filtros, setFiltros] = useState<Filtros>(inicial)
  // Los filtros del último reporte generado (los del PDF), separados de los
  // que se están editando
  const [aplicados, setAplicados] = useState<Filtros | null>(null)
  const [respuesta, setRespuesta] = useState<RespuestaReporte | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [cargando, setCargando] = useState(false)

  async function generar(f: Filtros) {
    setCargando(true)
    setErrores([])
    try {
      setRespuesta(await traerIngresos(f))
      setAplicados(f)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo generar el reporte.'])
    } finally {
      setCargando(false)
    }
  }

  // Al entrar, el reporte del mes en curso
  useEffect(() => {
    traerIngresos(inicial)
      .then((r) => {
        setRespuesta(r)
        setAplicados(inicial)
      })
      .catch((error) => setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo generar el reporte.']))
  }, [inicial])

  // El generador de PDF (jsPDF) se carga recién cuando se pide el PDF
  async function descargarPdf() {
    const { descargarPdfIngresos } = await import('./pdfIngresos')
    descargarPdfIngresos(respuesta!, aplicados!, usuario?.nombre ?? '')
  }

  const cambiar = <K extends keyof Filtros>(campo: K, valor: Filtros[K]) => setFiltros({ ...filtros, [campo]: valor })

  function enviar(e: FormEvent) {
    e.preventDefault()
    void generar(filtros)
  }

  const r = respuesta?.reporte
  const porcentaje = (n: number) =>
    r?.total ? `${((n / r.total) * 100).toLocaleString('es-AR', { maximumFractionDigits: 1 })} %` : '—'

  const columnas: Columna<Detalle>[] = [
    {
      titulo: 'Fecha',
      orden: (d) => d.fechaHora,
      celda: (d) => `${fechaCorta(new Date(d.fechaHora).toLocaleDateString('sv-SE'))} ${hora(d.fechaHora)}`,
    },
    { titulo: 'Clienta', orden: (d) => d.clienta, celda: (d) => d.clienta },
    { titulo: 'Servicios', orden: (d) => d.servicios, celda: (d) => d.servicios },
    { titulo: 'Medio', orden: (d) => d.medioPago, celda: (d) => (d.porVerificar ? `${MEDIOS[d.medioPago]} (a verificar)` : MEDIOS[d.medioPago]) },
    { titulo: 'Importe', orden: (d) => d.importe, celda: (d) => pesos(d.importe) },
  ]

  return (
    <section className="pagina">
      <p className="rotulo">Reportes</p>
      <div className="cabecera-abm">
        <h1 className="titular">Ingresos</h1>
        {r && aplicados && (
          <button
            className="boton boton-secundario"
            onClick={() => void descargarPdf()}
          >
            Descargar PDF
            <Flecha />
          </button>
        )}
      </div>
      <Ornamento />

      <form className="filtros-reporte" onSubmit={enviar}>
        <div className="atajos">
          {ATAJOS.map((a) => (
            <button
              key={a.texto}
              type="button"
              className="enlace"
              onClick={() => {
                const f = { ...filtros, ...a.rango(), agrupar: a.agrupar }
                setFiltros(f)
                void generar(f)
              }}
            >
              {a.texto}
            </button>
          ))}
        </div>
        <div className="filtros-campos">
          <Campo etiqueta="Desde" type="date" required value={filtros.desde} onChange={(e) => cambiar('desde', e.target.value)} />
          <Campo etiqueta="Hasta" type="date" required value={filtros.hasta} onChange={(e) => cambiar('hasta', e.target.value)} />
          <div className="campo">
            <label htmlFor="filtro-medio">Medio de pago</label>
            <select
              id="filtro-medio"
              value={filtros.medioPago}
              onChange={(e) => cambiar('medioPago', e.target.value as Filtros['medioPago'])}
            >
              <option value="">Todos</option>
              <option value="EFECTIVO">Efectivo</option>
              <option value="TRANSFERENCIA">Transferencia</option>
            </select>
          </div>
          <div className="campo">
            <label htmlFor="filtro-servicio">Servicio</label>
            <select id="filtro-servicio" value={filtros.servicioId} onChange={(e) => cambiar('servicioId', e.target.value)}>
              <option value="">Todos</option>
              {respuesta?.servicios.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="filtro-agrupar">Agrupar por</label>
            <select id="filtro-agrupar" value={filtros.agrupar} onChange={(e) => cambiar('agrupar', e.target.value as Agrupacion)}>
              {Object.entries(AGRUPACIONES).map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button className="boton boton-principal" disabled={cargando}>
          {cargando ? 'Generando…' : 'Generar reporte'}
          {!cargando && <Flecha />}
        </button>
      </form>

      <AvisoError errores={errores} />

      {r && aplicados && respuesta && (
        <>
          <p className="filtros-aplicados">
            {describirFiltros(aplicados, respuesta.servicios).map(([nombre, valor]) => (
              <span key={nombre}>
                {nombre}: <strong>{valor}</strong>
              </span>
            ))}
          </p>

          <dl className="totales">
            <div>
              <dt>Total cobrado</dt>
              <dd>{pesos(r.total)}</dd>
            </div>
            <div>
              <dt>Cobros</dt>
              <dd>{r.cantidad}</dd>
            </div>
            <div>
              <dt>Promedio por cobro</dt>
              <dd>{pesos(r.promedio)}</dd>
            </div>
            {r.porVerificar.cantidad > 0 && (
              <div>
                <dt>Transferencias a verificar</dt>
                <dd>
                  {pesos(r.porVerificar.total)} <small>({r.porVerificar.cantidad})</small>
                </dd>
              </div>
            )}
          </dl>

          {r.cantidad === 0 ? (
            <p className="grilla-vacia">No hay cobros con estos filtros.</p>
          ) : (
            <>
              <h2 className="titulo-seccion seccion-reporte">
                Ingresos por {aplicados.agrupar === 'dia' ? 'día' : aplicados.agrupar}
              </h2>
              <GraficoBarras serie={r.serie} agrupar={aplicados.agrupar} />

              <div className="cortes">
                <div>
                  <h2 className="titulo-seccion">Por servicio</h2>
                  <ul className="corte">
                    {r.porServicio.map((s) => (
                      <li key={s.id}>
                        <span className="corte-nombre">{s.nombre}</span>
                        <span className="corte-valor">{pesos(s.total)}</span>
                        <span className="corte-detalle">
                          {s.cantidad} turno{s.cantidad > 1 ? 's' : ''} · {porcentaje(s.total)}
                        </span>
                        <span className="corte-barra" style={{ width: porcentaje(s.total).replace(',', '.').replace(' ', '') }} />
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <h2 className="titulo-seccion">Por medio de pago</h2>
                  <ul className="corte">
                    {r.porMedioPago.map((m) => (
                      <li key={m.medio}>
                        <span className="corte-nombre">{MEDIOS[m.medio]}</span>
                        <span className="corte-valor">{pesos(m.total)}</span>
                        <span className="corte-detalle">
                          {m.cantidad} cobro{m.cantidad > 1 ? 's' : ''} · {porcentaje(m.total)}
                        </span>
                        <span className="corte-barra" style={{ width: porcentaje(m.total).replace(',', '.').replace(' ', '') }} />
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <h2 className="titulo-seccion seccion-reporte">Detalle de cobros</h2>
              <Grilla
                filas={r.detalle}
                columnas={columnas}
                clave={(d) => `${d.fechaHora}-${d.clienta}`}
                textoBusqueda={(d) => `${d.clienta} ${d.servicios} ${MEDIOS[d.medioPago]}`}
                sustantivo={['cobro', 'cobros']}
              />
            </>
          )}
        </>
      )}
    </section>
  )
}
