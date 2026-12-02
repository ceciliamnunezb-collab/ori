// Reporte de clientes inactivos: quiénes venían y hace tiempo que no
// vuelven (y no tienen un turno agendado), para escribirles por WhatsApp.
// Filtros: días sin venir y solo habituales. Resumen, gráfico por franja,
// detalle y PDF.
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import { telefonoLegible } from '../../api/negocio'
import {
  describirFiltrosInactivos,
  fechaCorta,
  OPCIONES_DIAS,
  traerInactivos,
  type ClienteInactivo,
  type FiltrosInactivos,
  type RespuestaInactivos,
} from '../../api/reportes'
import { useSesion } from '../../sesion/contexto'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'

const INICIAL: FiltrosInactivos = { dias: 60, soloHabituales: true }

// Enlace de WhatsApp con un saludo para retomar el contacto
function enlaceWhatsApp(c: ClienteInactivo) {
  const nombre = c.nombre.split(' ')[0]
  const texto = `¡Hola ${nombre}! ¿Cómo estás? Hace un tiempito que no nos vemos. Si querés, te reservo un turno cuando te quede cómodo.`
  return `https://wa.me/${c.telefono.replace(/\D/g, '')}?text=${encodeURIComponent(texto)}`
}

export function ClientesInactivos() {
  const { usuario } = useSesion()
  const [filtros, setFiltros] = useState<FiltrosInactivos>(INICIAL)
  const [aplicados, setAplicados] = useState<FiltrosInactivos | null>(null)
  const [respuesta, setRespuesta] = useState<RespuestaInactivos | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [cargando, setCargando] = useState(false)

  async function generar(f: FiltrosInactivos) {
    setCargando(true)
    setErrores([])
    try {
      setRespuesta(await traerInactivos(f))
      setAplicados(f)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo generar el reporte.'])
    } finally {
      setCargando(false)
    }
  }

  useEffect(() => {
    traerInactivos(INICIAL)
      .then((r) => {
        setRespuesta(r)
        setAplicados(INICIAL)
      })
      .catch((error) => setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo generar el reporte.']))
  }, [])

  async function descargarPdf() {
    const { descargarPdfInactivos } = await import('./pdfInactivos')
    descargarPdfInactivos(respuesta!, aplicados!, usuario?.nombre ?? '')
  }

  function enviar(e: FormEvent) {
    e.preventDefault()
    void generar(filtros)
  }

  const r = respuesta?.reporte
  const maximo = Math.max(1, ...(r?.porRango.map((x) => x.cantidad) ?? [0]))

  const columnas: Columna<ClienteInactivo>[] = [
    {
      titulo: 'Cliente',
      orden: (c) => c.nombre,
      celda: (c) => (
        <>
          <span className="grilla-principal">
            {c.nombre}
            {c.habitual && <span className="etiqueta-habitual">Habitual</span>}
          </span>
          <small className="grilla-secundario">{telefonoLegible(c.telefono)}</small>
        </>
      ),
    },
    {
      titulo: 'Última visita',
      orden: (c) => c.ultimaVisita,
      celda: (c) => (
        <>
          {fechaCorta(new Date(c.ultimaVisita).toLocaleDateString('sv-SE'))}
          <small className="grilla-secundario">{c.ultimoServicio}</small>
        </>
      ),
    },
    { titulo: 'Días sin venir', orden: (c) => c.diasSinVenir, celda: (c) => c.diasSinVenir },
    { titulo: 'Visitas', orden: (c) => c.visitas, celda: (c) => c.visitas },
  ]

  return (
    <section className="pagina">
      <p className="rotulo">Reportes</p>
      <div className="cabecera-abm">
        <h1 className="titular">Clientes inactivos</h1>
        {r && aplicados && (
          <button className="boton boton-secundario" onClick={() => void descargarPdf()}>
            Descargar PDF
            <Flecha />
          </button>
        )}
      </div>
      <Ornamento />
      <p className="bajada">
        Quiénes venían y hace tiempo que no vuelven (y no tienen un turno agendado). Escribiles para invitarlos a volver.
      </p>

      <form className="filtros-reporte" onSubmit={enviar}>
        <div className="filtros-campos">
          <div className="campo">
            <label htmlFor="filtro-dias">Sin venir hace</label>
            <select
              id="filtro-dias"
              value={filtros.dias}
              onChange={(e) => setFiltros({ ...filtros, dias: Number(e.target.value) })}
            >
              {OPCIONES_DIAS.map((d) => (
                <option key={d} value={d}>
                  {d} días o más
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="filtro-habituales">Clientes</label>
            <select
              id="filtro-habituales"
              value={filtros.soloHabituales ? 'si' : 'no'}
              onChange={(e) => setFiltros({ ...filtros, soloHabituales: e.target.value === 'si' })}
            >
              <option value="si">Solo habituales</option>
              <option value="no">Todos</option>
            </select>
          </div>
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
            {describirFiltrosInactivos(aplicados).map(([nombre, valor]) => (
              <span key={nombre}>
                {nombre}: <strong>{valor}</strong>
              </span>
            ))}
          </p>

          <dl className="totales">
            <div>
              <dt>Clientes inactivos</dt>
              <dd>{r.inactivos.length}</dd>
            </div>
            <div>
              <dt>De los que vinieron</dt>
              <dd>{r.clientesConVisitas}</dd>
            </div>
            <div>
              <dt>Porcentaje inactivo</dt>
              <dd>{r.porcentaje} %</dd>
            </div>
          </dl>

          {r.inactivos.length === 0 ? (
            <p className="grilla-vacia">Nadie está inactivo con estos filtros. ¡Bien!</p>
          ) : (
            <>
              <h2 className="titulo-seccion seccion-reporte">Por tiempo sin venir</h2>
              <ul className="corte">
                {r.porRango.map((x) => (
                  <li key={x.rango}>
                    <span className="corte-nombre">{x.rango}</span>
                    <span className="corte-valor">{x.cantidad}</span>
                    <span className="corte-detalle">
                      {x.cantidad === 1 ? '1 cliente' : `${x.cantidad} clientes`}
                    </span>
                    <span className="corte-barra" style={{ width: `${(x.cantidad / maximo) * 100}%` }} />
                  </li>
                ))}
              </ul>

              <h2 className="titulo-seccion seccion-reporte">Detalle</h2>
              <Grilla
                filas={r.inactivos}
                columnas={columnas}
                clave={(c) => c.id}
                acciones={(c) => (
                  <a className="enlace" href={enlaceWhatsApp(c)} target="_blank" rel="noreferrer">
                    Escribirle
                  </a>
                )}
                textoBusqueda={(c) => `${c.nombre} ${c.telefono} ${c.ultimoServicio}`}
                sustantivo={['cliente', 'clientes']}
                ordenInicial={{ columna: 2, asc: false }}
              />
            </>
          )}
        </>
      )}
    </section>
  )
}
