// Auditoría (solo Administrador): dos vistas.
//  - Sesiones: cada ingreso, exitoso o no, con su cierre, IP y navegador.
//  - Cambios en turnos: quién hizo qué y cuándo, con acceso a la historia
//    completa de cada turno.
// La vista y el usuario se pueden pasar en la dirección (?vista=sesiones&usuario=…)
import { useEffect, useState, type FormEvent } from 'react'
import { useSearchParams } from 'react-router'
import { ErrorApi } from '../../api/cliente'
import { aFechaIso } from '../../api/agenda'
import * as aud from '../../api/auditoria'
import { navegador, fechaHora, RESULTADOS, OPERACIONES, type FiltrosAuditoria, type Sesion, type Evento, type TurnoResumen } from '../../api/auditoria'
import { Campo } from '../../componentes/Campo'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { HistorialTurno } from '../../componentes/HistorialTurno'

type Vista = 'sesiones' | 'cambios'
type EventoConTurno = Evento & { turno: TurnoResumen | null }

const ESTADO_SESION: Record<string, string> = { ABIERTA: 'Abierta', CERRADA: 'Cerró sesión', VENCIDA: 'Venció' }

function ultimaSemana() {
  const hoy = new Date()
  return {
    desde: aFechaIso(new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() - 6)),
    hasta: aFechaIso(hoy),
  }
}

export function Auditoria() {
  const [parametros, setParametros] = useSearchParams()
  const vista: Vista = parametros.get('vista') === 'cambios' ? 'cambios' : 'sesiones'
  const [inicial] = useState<FiltrosAuditoria>(() => ({
    ...ultimaSemana(),
    usuarioId: parametros.get('usuario') ?? '',
    extra: '',
  }))
  const [filtros, setFiltros] = useState(inicial)
  const [consultados, setConsultados] = useState<{ vista: Vista; filtros: FiltrosAuditoria }>({ vista, filtros: inicial })
  const [sesiones, setSesiones] = useState<Sesion[] | null>(null)
  const [eventos, setEventos] = useState<EventoConTurno[] | null>(null)
  const [usuarios, setUsuarios] = useState<{ id: string; nombre: string }[]>([])
  const [errores, setErrores] = useState<string[]>([])
  const [historial, setHistorial] = useState<string | null>(null)

  // Cada vez que cambian la vista o los filtros consultados, se trae de nuevo
  useEffect(() => {
    let vigente = true
    const pedido = consultados.vista === 'sesiones' ? aud.sesiones(consultados.filtros) : aud.cambios(consultados.filtros)
    pedido
      .then((r) => {
        if (!vigente) return
        setUsuarios(r.usuarios)
        setErrores([])
        if ('sesiones' in r) setSesiones(r.sesiones)
        else setEventos(r.eventos)
      })
      .catch((e) => vigente && setErrores(e instanceof ErrorApi ? e.errores : ['No se pudo consultar la auditoría.']))
    return () => {
      vigente = false
    }
  }, [consultados])

  function cambiarVista(v: Vista) {
    const f = { ...filtros, extra: '' }
    setFiltros(f)
    setParametros({ vista: v, ...(f.usuarioId ? { usuario: f.usuarioId } : {}) }, { replace: true })
    setConsultados({ vista: v, filtros: f })
  }

  function consultar(e: FormEvent) {
    e.preventDefault()
    setConsultados({ vista, filtros })
  }

  const cambiar = <K extends keyof FiltrosAuditoria>(campo: K, valor: FiltrosAuditoria[K]) =>
    setFiltros({ ...filtros, [campo]: valor })

  const columnasSesiones: Columna<Sesion>[] = [
    { titulo: 'Inicio', orden: (s) => s.inicio, celda: (s) => fechaHora(s.inicio) },
    {
      titulo: 'Usuario',
      orden: (s) => s.usuario?.nombre ?? s.emailIngresado,
      celda: (s) => (
        <>
          <span className="grilla-principal">{s.usuario?.nombre ?? '—'}</span>
          <small className="grilla-secundario">{s.emailIngresado}</small>
        </>
      ),
    },
    {
      titulo: 'Resultado',
      orden: (s) => s.resultado,
      celda: (s) => (
        <span className={`etiqueta ${s.resultado === 'EXITOSO' ? 'estado-confirmado' : 'estado-cancelado'}`}>
          {RESULTADOS[s.resultado]}
        </span>
      ),
    },
    {
      titulo: 'Cierre',
      orden: (s) => s.fin ?? '',
      celda: (s) =>
        s.estado ? (
          <>
            {ESTADO_SESION[s.estado]}
            {s.fin && <small className="grilla-secundario">{fechaHora(s.fin)}</small>}
          </>
        ) : (
          '—'
        ),
    },
    {
      titulo: 'Desde',
      orden: (s) => s.ip ?? '',
      celda: (s) => (
        <>
          {navegador(s.agente)}
          <small className="grilla-secundario">{s.ip ?? 'IP desconocida'}</small>
        </>
      ),
    },
  ]

  const columnasCambios: Columna<EventoConTurno>[] = [
    { titulo: 'Fecha', orden: (e) => e.fecha, celda: (e) => fechaHora(e.fecha) },
    { titulo: 'Usuario', orden: (e) => e.usuario?.nombre ?? 'Sistema', celda: (e) => e.usuario?.nombre ?? 'Sistema' },
    {
      titulo: 'Cambio',
      orden: (e) => e.titulo,
      celda: (e) => (
        <>
          <span className="grilla-principal">{e.titulo}</span>
          <small className="grilla-secundario">{e.lineas.join(' · ')}</small>
        </>
      ),
    },
    {
      titulo: 'Turno',
      orden: (e) => e.turno?.clienta ?? '',
      celda: (e) =>
        e.turno ? (
          <>
            {e.turno.clienta}
            <small className="grilla-secundario">{fechaHora(e.turno.fechaHora)}</small>
          </>
        ) : (
          'Turno eliminado'
        ),
    },
  ]

  return (
    <section className="pagina">
      <p className="rotulo">Seguridad</p>
      <h1 className="titular">Auditoría</h1>
      <Ornamento />

      <nav className="pestanas" aria-label="Vistas de la auditoría">
        {(['sesiones', 'cambios'] as const).map((v) => (
          <button
            key={v}
            type="button"
            className={v === vista ? 'pestana activa' : 'pestana'}
            aria-current={v === vista ? 'page' : undefined}
            onClick={() => cambiarVista(v)}
          >
            {v === 'sesiones' ? 'Sesiones' : 'Cambios en turnos'}
          </button>
        ))}
      </nav>

      <form className="filtros-reporte" onSubmit={consultar}>
        <div className="filtros-campos filtros-auditoria">
          <Campo etiqueta="Desde" type="date" required value={filtros.desde} onChange={(e) => cambiar('desde', e.target.value)} />
          <Campo etiqueta="Hasta" type="date" required value={filtros.hasta} onChange={(e) => cambiar('hasta', e.target.value)} />
          <div className="campo">
            <label htmlFor="aud-usuario">Usuario</label>
            <select id="aud-usuario" value={filtros.usuarioId} onChange={(e) => cambiar('usuarioId', e.target.value)}>
              <option value="">Todos</option>
              {usuarios.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor="aud-extra">{vista === 'sesiones' ? 'Resultado' : 'Tipo de cambio'}</label>
            <select id="aud-extra" value={filtros.extra} onChange={(e) => cambiar('extra', e.target.value)}>
              <option value="">Todos</option>
              {Object.entries(vista === 'sesiones' ? RESULTADOS : OPERACIONES).map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </select>
          </div>
        </div>
        <button className="boton boton-principal">
          Consultar
          <Flecha />
        </button>
      </form>

      <AvisoError errores={errores} />

      {consultados.vista === 'sesiones' && sesiones && (
        <Grilla
          filas={sesiones}
          columnas={columnasSesiones}
          clave={(s) => s.id}
          textoBusqueda={(s) => `${s.usuario?.nombre ?? ''} ${s.emailIngresado} ${s.ip ?? ''} ${RESULTADOS[s.resultado]}`}
          sustantivo={['ingreso', 'ingresos']}
          porPagina={15}
          ordenInicial={{ columna: 0, asc: false }}
        />
      )}

      {consultados.vista === 'cambios' && eventos && (
        <Grilla
          filas={eventos}
          columnas={columnasCambios}
          clave={(e) => `${e.fecha}-${e.turnoId}`}
          textoBusqueda={(e) => `${e.usuario?.nombre ?? 'Sistema'} ${e.titulo} ${e.lineas.join(' ')} ${e.turno?.clienta ?? ''}`}
          sustantivo={['cambio', 'cambios']}
          porPagina={15}
          ordenInicial={{ columna: 0, asc: false }}
          acciones={(e) => (
            <button className="enlace" onClick={() => setHistorial(e.turnoId)}>
              Historial
            </button>
          )}
        />
      )}

      {historial && <HistorialTurno turnoId={historial} onCerrar={() => setHistorial(null)} />}
    </section>
  )
}
