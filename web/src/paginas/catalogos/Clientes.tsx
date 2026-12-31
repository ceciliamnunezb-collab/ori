// ABM de clientes: alta, modificación y baja. El teléfono identifica a la
// clienta y se guarda normalizado (RN-16, RN-17).
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import * as cat from '../../api/catalogos'
import { telefonoLegible, type Clienta, type DatosClienta, type Visita } from '../../api/catalogos'
import { ESTADOS, MESES, pesos, type EstadoTurno } from '../../api/agenda'
import { useSesion } from '../../sesion/contexto'
import { CampoTexto } from '../../componentes/CampoTexto'
import { HistorialCliente } from '../../componentes/HistorialCliente'
import { Campo } from '../../componentes/Campo'
import { CampoTelefono } from '../../componentes/CampoTelefono'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { PanelLateral } from '../../componentes/PanelLateral'

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

const cumple = (c: { cumpleDia: number | null; cumpleMes: number | null }) =>
  c.cumpleDia && c.cumpleMes ? `${c.cumpleDia} de ${MESES[c.cumpleMes - 1]}` : null

function fechaCorta(iso: string) {
  const d = new Date(iso)
  return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`
}

export function Clientes() {
  const { tienePermiso } = useSesion()
  const [lista, setLista] = useState<Clienta[]>([])
  const [errores, setErrores] = useState<string[]>([])
  const [editando, setEditando] = useState<Clienta | 'nueva' | null>(null)
  const [cambiosDe, setCambiosDe] = useState<Clienta | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    cat
      .clientas()
      .then(setLista)
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer las clientas.')))
  }, [version])

  const columnas: Columna<Clienta>[] = [
    {
      titulo: 'Clienta',
      orden: (c) => c.nombre,
      celda: (c) => (
        <>
          <span className="grilla-principal">
            {c.nombre}
            {c.esHabitual && <span className="etiqueta-habitual">Habitual</span>}
          </span>
          <small className="grilla-secundario">
            {telefonoLegible(c.telefono)}
            {c.email && ` · ${c.email}`}
          </small>
        </>
      ),
    },
    { titulo: 'Turnos', orden: (c) => c.cantidadTurnos, celda: (c) => c.cantidadTurnos },
    {
      titulo: 'Última visita',
      orden: (c) => c.ultimoTurno ?? '',
      celda: (c) => (c.ultimoTurno ? fechaCorta(c.ultimoTurno) : '—'),
    },
    {
      titulo: 'Cumpleaños',
      // ordena por fecha del año (mes y día), no alfabéticamente
      orden: (c) => (c.cumpleMes && c.cumpleDia ? c.cumpleMes * 100 + c.cumpleDia : 9999),
      celda: (c) => cumple(c) ?? '—',
    },
    {
      titulo: 'Preferencias',
      orden: (c) => (c.aceptaPromociones ? 0 : 1),
      celda: (c) => (c.aceptaPromociones ? 'Acepta promociones' : 'No recibe promociones'),
    },
  ]

  return (
    <section className="pagina">
      <p className="rotulo">Soporte</p>
      <div className="cabecera-abm">
        <h1 className="titular">Clientes</h1>
        {tienePermiso('CLI_CREAR') && (
          <button className="boton boton-principal" onClick={() => setEditando('nueva')}>
            Nueva clienta
            <Flecha />
          </button>
        )}
      </div>
      <Ornamento />
      <AvisoError errores={errores} />

      <Grilla
        filas={lista}
        columnas={columnas}
        clave={(c) => c.id}
        textoBusqueda={(c) => `${c.nombre} ${c.telefono} ${telefonoLegible(c.telefono)} ${c.email ?? ''}`}
        sustantivo={['clienta', 'clientas']}
        acciones={(c) => (
          <button className="enlace" onClick={() => setEditando(c)}>
            {tienePermiso('CLI_MODIFICAR') ? 'Editar' : 'Ver'}
          </button>
        )}
      />

      {editando && (
        <FormularioClienta
          key={editando === 'nueva' ? 'nueva' : editando.id}
          clienta={editando === 'nueva' ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null)
            setVersion((v) => v + 1)
          }}
          onVerCambios={(c) => {
            setEditando(null)
            setCambiosDe(c)
          }}
        />
      )}

      {cambiosDe && (
        <HistorialCliente clienteId={cambiosDe.id} nombre={cambiosDe.nombre} onCerrar={() => setCambiosDe(null)} />
      )}
    </section>
  )
}

const VACIA: DatosClienta = {
  nombre: '',
  telefono: '',
  email: null,
  cumpleDia: null,
  cumpleMes: null,
  esHabitual: false,
  aceptaPromociones: false,
}

function FormularioClienta({
  clienta,
  onCerrar,
  onGuardado,
  onVerCambios,
}: {
  clienta: Clienta | null
  onCerrar: () => void
  onGuardado: () => void
  onVerCambios: (c: Clienta) => void
}) {
  const { tienePermiso } = useSesion()
  const [d, setD] = useState<DatosClienta>(
    clienta ? { ...clienta, telefono: telefonoLegible(clienta.telefono) } : VACIA,
  )
  const [errores, setErrores] = useState<string[]>([])
  const cambiar = <K extends keyof DatosClienta>(campo: K, valor: DatosClienta[K]) => setD({ ...d, [campo]: valor })
  // Sin permiso de modificar, los datos se ven pero no se editan
  const puedeGuardar = tienePermiso(clienta ? 'CLI_MODIFICAR' : 'CLI_CREAR')

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrores([])
    try {
      if (clienta) await cat.modificarClienta(clienta.id, d)
      else await cat.crearClienta(d)
      onGuardado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  async function eliminar() {
    setErrores([])
    try {
      await cat.eliminarClienta(clienta!.id)
      onGuardado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo eliminar.'))
    }
  }

  return (
    <PanelLateral rotulo="Clientes" titulo={clienta ? clienta.nombre : 'Nueva clienta'} onCerrar={onCerrar}>
      <form onSubmit={guardar} className="formulario">
        <AvisoError errores={errores} />
        <fieldset className="campos-bloque" disabled={!puedeGuardar}>
          <Campo etiqueta="Nombre" required value={d.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />
          <CampoTelefono
            etiqueta="Teléfono"
            required
            ayuda="Característica y número, por ejemplo 341 555 1234."
            value={d.telefono}
            alCambiar={(v) => cambiar('telefono', v)}
          />
          <Campo
            etiqueta="Email"
            type="email"
            placeholder="Opcional"
            value={d.email ?? ''}
            onChange={(e) => cambiar('email', e.target.value || null)}
          />
          <fieldset className="opciones">
            <legend className="campo-rotulo">Cumpleaños</legend>
            <div className="campos-en-linea">
              <div className="campo">
                <label htmlFor="cumple-dia">Día</label>
                <select
                  id="cumple-dia"
                  value={d.cumpleDia ?? ''}
                  onChange={(e) => cambiar('cumpleDia', e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">—</option>
                  {Array.from({ length: 31 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="cumple-mes">Mes</label>
                <select
                  id="cumple-mes"
                  value={d.cumpleMes ?? ''}
                  onChange={(e) => cambiar('cumpleMes', e.target.value ? Number(e.target.value) : null)}
                >
                  <option value="">—</option>
                  {MESES.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <span className="campo-ayuda">Opcional, sin el año: es para el saludo de cumpleaños.</span>
        </fieldset>
        <p className="campo-rotulo rotulo-seccion">Preferencias</p>
        <label className="opcion">
          <input type="checkbox" checked={d.esHabitual} onChange={(e) => cambiar('esHabitual', e.target.checked)} />
          <span className="opcion-nombre">Clienta habitual</span>
        </label>
        <label className="opcion">
          <input
            type="checkbox"
            checked={d.aceptaPromociones}
            onChange={(e) => cambiar('aceptaPromociones', e.target.checked)}
          />
          <span className="opcion-nombre">Acepta recibir promociones</span>
        </label>
        </fieldset>
        {puedeGuardar && (
          <button className="boton boton-principal">
            {clienta ? 'Guardar cambios' : 'Crear clienta'}
            <Flecha />
          </button>
        )}
      </form>

      {clienta && tienePermiso('CLI_VER_FICHA') && <Ficha clientaId={clienta.id} />}

      {clienta && tienePermiso(['AUD_CAMBIOS', 'CLI_ELIMINAR']) && (
        <div className="panel-seccion">
          {tienePermiso('AUD_CAMBIOS') && (
            <p>
              <button className="enlace" onClick={() => onVerCambios(clienta)}>
                Historial de cambios de sus datos
              </button>
            </p>
          )}
          {tienePermiso('CLI_ELIMINAR') && (
            <>
              <p className="opcion-detalle">
                {clienta.cantidadTurnos > 0
                  ? `Tiene ${clienta.cantidadTurnos} turno${clienta.cantidadTurnos > 1 ? 's' : ''} en su historial: no se puede eliminar.`
                  : 'No tiene turnos.'}
              </p>
              {clienta.cantidadTurnos === 0 && (
                <button className="enlace enlace-alerta" onClick={() => void eliminar()}>
                  Eliminar clienta
                </button>
              )}
            </>
          )}
        </div>
      )}
    </PanelLateral>
  )
}

// Ficha de la clienta: sus visitas, de la más reciente a la más antigua, con
// lo que se le hizo en cada una (RN-22). En un turno completado se puede
// anotar o corregir el detalle.
function Ficha({ clientaId }: { clientaId: string }) {
  const { tienePermiso } = useSesion()
  const [visitas, setVisitas] = useState<Visita[] | null>(null)
  const [editando, setEditando] = useState<string | null>(null)
  const [texto, setTexto] = useState('')
  const [errores, setErrores] = useState<string[]>([])
  const [version, setVersion] = useState(0)

  useEffect(() => {
    cat
      .historialClienta(clientaId)
      .then(setVisitas)
      .catch((e) => setErrores(mensajes(e, 'No se pudo traer la ficha.')))
  }, [clientaId, version])

  async function guardar(turnoId: string) {
    setErrores([])
    try {
      await cat.anotarDetalle(turnoId, texto)
      setEditando(null)
      setVersion((v) => v + 1)
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  return (
    <div className="panel-seccion">
      <p className="campo-rotulo">Ficha: sus visitas</p>
      <AvisoError errores={errores} />
      {visitas && visitas.length === 0 && <p className="opcion-detalle">Todavía no tiene turnos.</p>}
      {visitas && visitas.length > 0 && (
        <ol className="visitas">
          {visitas.map((v) => (
            <li key={v.turnoId}>
              <p className="visita-cabecera">
                <span>{fechaCorta(v.fechaHora)}</span>
                <span className={`estado estado-${v.estado.toLowerCase()}`}>{ESTADOS[v.estado as EstadoTurno]}</span>
              </p>
              <p className="visita-servicios">{v.servicios.join(' + ')}</p>
              {v.observaciones && <p className="visita-nota">Al dar el turno: {v.observaciones}</p>}
              {editando === v.turnoId ? (
                <div className="visita-editar">
                  <CampoTexto
                    etiqueta="Qué se hizo"
                    maxLength={2000}
                    value={texto}
                    onChange={(e) => setTexto(e.target.value)}
                  />
                  <div className="visita-botones">
                    <button className="enlace" onClick={() => void guardar(v.turnoId)}>
                      Guardar
                    </button>
                    <button className="enlace" onClick={() => setEditando(null)}>
                      Cancelar
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {v.detalleServicio && <p className="visita-detalle">{v.detalleServicio}</p>}
                  {v.estado === 'COMPLETADO' && tienePermiso('COB_REGISTRAR') && (
                    <button
                      className="enlace"
                      onClick={() => {
                        setTexto(v.detalleServicio ?? '')
                        setEditando(v.turnoId)
                      }}
                    >
                      {v.detalleServicio ? 'Corregir lo que se hizo' : 'Anotar qué se hizo'}
                    </button>
                  )}
                </>
              )}
              {v.cobro && (
                <p className="visita-cobro">
                  Cobrado{v.cobro.importe !== null && ` ${pesos(v.cobro.importe)}`} ·{' '}
                  {v.cobro.medioPago === 'EFECTIVO' ? 'efectivo' : 'transferencia'}
                </p>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
