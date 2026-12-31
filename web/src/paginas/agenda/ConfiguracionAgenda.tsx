// Configuración de la agenda (solo Administrador): cuántos turnos a la vez,
// en qué días y franjas se atiende, y qué días no se dan turnos.
// Cada bloque se guarda por separado y muestra su propio resultado.
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { ErrorApi } from '../../api/cliente'
import { MESES } from '../../api/agenda'
import {
  bloquear,
  desbloquear,
  guardarHorario,
  guardarSimultaneos,
  traerConfiguracion,
  type Configuracion,
  type Franja,
} from '../../api/configuracion'
import { Campo } from '../../componentes/Campo'
import { CampoTelefono } from '../../componentes/CampoTelefono'
import { EVENTO_NEGOCIO, guardarNegocio, telefonoLegible, traerNegocio, type DatosNegocio, MAX_DIRECCIONES } from '../../api/negocio'
import { AvisoError, AvisoOk } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { useSesion } from '../../sesion/contexto'

// La semana empieza el lunes; domingo (0) va al final
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0]
const NOMBRES = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

function fechaLegible(iso: string) {
  const [, m, d] = iso.split('-').map(Number)
  return `${d} de ${MESES[m - 1]}`
}

export function ConfiguracionAgenda() {
  const [config, setConfig] = useState<Configuracion | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [version, setVersion] = useState(0)

  useEffect(() => {
    traerConfiguracion()
      .then(setConfig)
      .catch((e) => setErrores(mensajes(e, 'No se pudo traer la configuración.')))
  }, [version])

  return (
    <section className="pagina">
      <p className="rotulo">Agenda</p>
      <h1 className="titular">
        Configuración <em>de la agenda</em>
      </h1>
      <Ornamento />
      <AvisoError errores={errores} />
      <Negocio />
      {config && (
        <>
          <Simultaneos actual={config.maxSimultaneos} />
          <Horario inicial={config.franjas} />
          <Bloqueos bloqueos={config.bloqueos} alCambiar={() => setVersion((v) => v + 1)} />
        </>
      )}
    </section>
  )
}

function Bloque({ titulo, bajada, children }: { titulo: string; bajada: string; children: ReactNode }) {
  return (
    <div className="bloque-config">
      <div className="bloque-config-texto">
        <h2 className="titulo-seccion">{titulo}</h2>
        <p>{bajada}</p>
      </div>
      <div className="bloque-config-cuerpo">{children}</div>
    </div>
  )
}

const DIRECCION_VACIA = { direccion: '', aclaracion: '' }
const SIN_DATOS: DatosNegocio = { nombreNegocio: '', direcciones: [DIRECCION_VACIA], telefono: '', email: '', instagram: '', threads: '' }

// Datos del negocio: se muestran al pie de cada pantalla
function Negocio() {
  const puede = useSesion().tienePermiso('NEG_MODIFICAR')
  const [d, setD] = useState<DatosNegocio | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [ok, setOk] = useState(false)

  useEffect(() => {
    traerNegocio()
      .then((n) =>
        setD(
          n
            ? {
                nombreNegocio: n.nombreNegocio ?? '',
                direcciones: n.direcciones.length ? n.direcciones : [DIRECCION_VACIA],
                telefono: n.telefono ? telefonoLegible(n.telefono) : '',
                email: n.email ?? '',
                instagram: n.instagram ?? '',
                threads: n.threads ?? '',
              }
            : SIN_DATOS,
        ),
      )
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer los datos del negocio.')))
  }, [])

  if (!d) return null
  const cambiar = (campo: Exclude<keyof DatosNegocio, 'direcciones'>, valor: string) => {
    setOk(false)
    setD({ ...d, [campo]: valor })
  }
  const cambiarDireccion = (i: number, campo: 'direccion' | 'aclaracion', valor: string) => {
    setOk(false)
    setD({ ...d, direcciones: d.direcciones.map((x, j) => (j === i ? { ...x, [campo]: valor } : x)) })
  }
  const quitarDireccion = (i: number) => {
    setOk(false)
    const quedan = d.direcciones.filter((_, j) => j !== i)
    setD({ ...d, direcciones: quedan.length ? quedan : [DIRECCION_VACIA] })
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setOk(false)
    setErrores([])
    try {
      await guardarNegocio(d!)
      setOk(true)
      window.dispatchEvent(new Event(EVENTO_NEGOCIO))
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  return (
    <Bloque
      titulo="Datos del negocio"
      bajada="Se muestran al final de cada pantalla. El horario sale del horario de atención. Lo que quede vacío no se muestra."
    >
      <form onSubmit={guardar} className="formulario">
        {ok && <AvisoOk>Los datos del negocio quedaron guardados.</AvisoOk>}
        <AvisoError errores={errores} />
        <fieldset className="campos-bloque" disabled={!puede}>
          <Campo etiqueta="Nombre del negocio" placeholder="Por ejemplo: Débora Rinaldo Hair & Makeup" value={d.nombreNegocio ?? ''} onChange={(e) => cambiar('nombreNegocio', e.target.value)} />
          {/* Puede atender en más de un lugar: la aclaración dice cuándo */}
          <div className="direcciones-negocio">
            {d.direcciones.map((x, i) => (
              <div key={i} className="campos-en-linea direccion-fila">
                <Campo
                  etiqueta={d.direcciones.length > 1 ? `Dirección ${i + 1}` : 'Dirección'}
                  placeholder="Calle, número y ciudad"
                  value={x.direccion}
                  onChange={(e) => cambiarDireccion(i, 'direccion', e.target.value)}
                />
                <Campo
                  etiqueta="Cuándo (opcional)"
                  placeholder="Por ejemplo: Martes y jueves"
                  value={x.aclaracion ?? ''}
                  onChange={(e) => cambiarDireccion(i, 'aclaracion', e.target.value)}
                />
                {d.direcciones.length > 1 && (
                  <button type="button" className="enlace" onClick={() => quitarDireccion(i)}>
                    Quitar
                  </button>
                )}
              </div>
            ))}
            {d.direcciones.length < MAX_DIRECCIONES && (
              <button
                type="button"
                className="enlace"
                onClick={() => setD({ ...d, direcciones: [...d.direcciones, DIRECCION_VACIA] })}
              >
                + Otra dirección
              </button>
            )}
          </div>
          <div className="campos-en-linea">
            <CampoTelefono etiqueta="WhatsApp / teléfono" value={d.telefono ?? ''} alCambiar={(v) => cambiar('telefono', v)} />
            <Campo etiqueta="Email" type="email" value={d.email ?? ''} onChange={(e) => cambiar('email', e.target.value)} />
          </div>
          <div className="campos-en-linea">
            <Campo etiqueta="Instagram" placeholder="@usuario" value={d.instagram ?? ''} onChange={(e) => cambiar('instagram', e.target.value)} />
            <Campo etiqueta="Threads" placeholder="@usuario" value={d.threads ?? ''} onChange={(e) => cambiar('threads', e.target.value)} />
          </div>
        </fieldset>
        {puede && (
          <button className="boton boton-secundario">
            Guardar datos
            <Flecha />
          </button>
        )}
      </form>
    </Bloque>
  )
}

function Simultaneos({ actual }: { actual: number }) {
  const puede = useSesion().tienePermiso('AGE_SIMULTANEOS')
  const [valor, setValor] = useState(actual)
  const [guardado, setGuardado] = useState(actual)
  const [errores, setErrores] = useState<string[]>([])
  const [ok, setOk] = useState(false)

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setOk(false)
    setErrores([])
    try {
      await guardarSimultaneos(valor)
      setGuardado(valor)
      setOk(true)
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  return (
    <Bloque
      titulo="Turnos a la vez"
      bajada="Cuántas clientas se pueden atender al mismo tiempo. Un turno nuevo que supere este número se rechaza."
    >
      <form onSubmit={guardar} className="formulario">
        {ok && <AvisoOk>Listo: desde ahora se aceptan hasta {guardado} turnos a la vez.</AvisoOk>}
        <AvisoError errores={errores} />
        <div className="contador" role="group" aria-label="Turnos a la vez">
          <button type="button" disabled={!puede} onClick={() => setValor((v) => Math.max(1, v - 1))} aria-label="Uno menos">
            −
          </button>
          <span aria-live="polite">{valor}</span>
          <button type="button" disabled={!puede} onClick={() => setValor((v) => Math.min(10, v + 1))} aria-label="Uno más">
            +
          </button>
        </div>
        {puede && (
          <button className="boton boton-secundario" disabled={valor === guardado}>
            Guardar
            <Flecha />
          </button>
        )}
      </form>
    </Bloque>
  )
}

function Horario({ inicial }: { inicial: Franja[] }) {
  const puede = useSesion().tienePermiso('AGE_HORARIO')
  const [franjas, setFranjas] = useState(inicial)
  const [errores, setErrores] = useState<string[]>([])
  const [ok, setOk] = useState(false)

  const delDia = (d: number) => franjas.map((f, i) => ({ f, i })).filter(({ f }) => f.diaSemana === d)

  function cambiar(i: number, campo: 'horaInicio' | 'horaFin', valor: string) {
    setOk(false)
    setFranjas(franjas.map((f, j) => (j === i ? { ...f, [campo]: valor } : f)))
  }

  function alternarDia(d: number, atiende: boolean) {
    setOk(false)
    setFranjas(
      atiende
        ? [...franjas, { diaSemana: d, horaInicio: '09:00', horaFin: '18:00' }]
        : franjas.filter((f) => f.diaSemana !== d),
    )
  }

  // Segunda franja del día (horario cortado): arranca una hora después de la última
  function agregarFranja(d: number) {
    setOk(false)
    const ultima = delDia(d).at(-1)?.f
    const desde = ultima ? Math.min(Number(ultima.horaFin.slice(0, 2)) + 1, 22) : 9
    const dos = (n: number) => String(n).padStart(2, '0')
    setFranjas([...franjas, { diaSemana: d, horaInicio: `${dos(desde)}:00`, horaFin: `${dos(desde + 1)}:00` }])
  }

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setOk(false)
    setErrores([])
    try {
      await guardarHorario(franjas)
      setOk(true)
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar el horario.'))
    }
  }

  return (
    <Bloque
      titulo="Horario de atención"
      bajada="Los días y las horas en que se dan turnos. Para un horario cortado, agregá otra franja al mismo día."
    >
      <form onSubmit={guardar} className="formulario">
        {ok && <AvisoOk>El horario quedó guardado.</AvisoOk>}
        <AvisoError errores={errores} />
        <fieldset className="campos-bloque" disabled={!puede}>
          <ul className="horario">
            {ORDEN_DIAS.map((d) => {
              const filas = delDia(d)
              return (
                <li key={d}>
                  <label className="horario-dia">
                    <input type="checkbox" checked={filas.length > 0} onChange={(e) => alternarDia(d, e.target.checked)} />
                    {NOMBRES[d]}
                  </label>
                  {filas.length === 0 ? (
                    <span className="horario-cerrado">No atiende</span>
                  ) : (
                    <div className="horario-franjas">
                      {filas.map(({ f, i }, n) => (
                        <div key={i} className="franja-horario">
                          <input
                            type="time"
                            step={900}
                            aria-label={`${NOMBRES[d]}, desde`}
                            value={f.horaInicio}
                            onChange={(e) => cambiar(i, 'horaInicio', e.target.value)}
                          />
                          <span aria-hidden="true">a</span>
                          <input
                            type="time"
                            step={900}
                            aria-label={`${NOMBRES[d]}, hasta`}
                            value={f.horaFin}
                            onChange={(e) => cambiar(i, 'horaFin', e.target.value)}
                          />
                          {n > 0 && (
                            <button type="button" className="enlace" onClick={() => setFranjas(franjas.filter((_, j) => j !== i))}>
                              Quitar
                            </button>
                          )}
                        </div>
                      ))}
                      <button type="button" className="enlace" onClick={() => agregarFranja(d)}>
                        + Otra franja
                      </button>
                    </div>
                  )}
                </li>
              )
            })}
          </ul>
        </fieldset>
        {puede && (
          <button className="boton boton-secundario">
            Guardar horario
            <Flecha />
          </button>
        )}
      </form>
    </Bloque>
  )
}

function Bloqueos({ bloqueos, alCambiar }: { bloqueos: Configuracion['bloqueos']; alCambiar: () => void }) {
  const { tienePermiso } = useSesion()
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [motivo, setMotivo] = useState('')
  const [errores, setErrores] = useState<string[]>([])

  async function agregar(e: FormEvent) {
    e.preventDefault()
    setErrores([])
    try {
      await bloquear({ fechaInicio: desde, fechaFin: hasta || desde, motivo })
      setDesde('')
      setHasta('')
      setMotivo('')
      alCambiar()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo bloquear.'))
    }
  }

  async function quitar(id: string) {
    setErrores([])
    try {
      await desbloquear(id)
      alCambiar()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo quitar el bloqueo.'))
    }
  }

  return (
    <Bloque
      titulo="Días bloqueados"
      bajada="Vacaciones, feriados o cualquier día en que no se dan turnos. Los turnos ya dados no se tocan."
    >
      <AvisoError errores={errores} />
      {bloqueos.length > 0 && (
        <ul className="bloqueos">
          {bloqueos.map((b) => (
            <li key={b.id}>
              <span className="bloqueo-fechas">
                {b.fechaInicio === b.fechaFin
                  ? fechaLegible(b.fechaInicio)
                  : `${fechaLegible(b.fechaInicio)} al ${fechaLegible(b.fechaFin)}`}
              </span>
              <span className="bloqueo-motivo">{b.motivo}</span>
              {tienePermiso('AGE_BLOQUEO_ELIMINAR') && (
                <button type="button" className="enlace" onClick={() => void quitar(b.id)}>
                  Quitar
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {tienePermiso('AGE_BLOQUEO_CREAR') && (
        <form onSubmit={agregar} className="formulario">
          <div className="campos-en-linea">
            <Campo etiqueta="Desde" type="date" required value={desde} onChange={(e) => setDesde(e.target.value)} />
            <Campo
              etiqueta="Hasta"
              type="date"
              ayuda="Vacío: un solo día."
              min={desde || undefined}
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
            />
          </div>
          <Campo
            etiqueta="Motivo"
            placeholder="Vacaciones, feriado…"
            maxLength={100}
            required
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
          />
          <button className="boton boton-secundario">
            Bloquear
            <Flecha />
          </button>
        </form>
      )}
    </Bloque>
  )
}
