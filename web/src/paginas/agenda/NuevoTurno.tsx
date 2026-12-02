// Nuevo turno dado por la profesional (o por Recepción): clienta, servicios,
// día y hora. La duración sale de los servicios elegidos (RN-14). Solo se
// ofrecen los días que se atienden y sus horarios libres para esa duración;
// la API vuelve a validar las reglas de agenda al guardar.
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import {
  aFechaIso,
  buscarClientes,
  crearTurno,
  duracion,
  pesos,
  traerHorariosParaTurnoNuevo,
  traerServicios,
  type Cliente,
  type DiaConHorarios,
  type Servicio,
} from '../../api/agenda'
import { normalizarTelefono } from '../../api/telefono'
import { telefonoLegible } from '../../api/negocio'
import { BuscadorServicio } from '../../componentes/BuscadorServicio'
import { ServiciosElegidos } from '../../componentes/ServiciosElegidos'
import { SelectorDiaHora } from '../../componentes/SelectorDiaHora'
import { Campo } from '../../componentes/Campo'
import { CampoTelefono } from '../../componentes/CampoTelefono'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha } from '../../componentes/Ornamentos'
import { PanelLateral } from '../../componentes/PanelLateral'
import { crearClienta } from '../../api/catalogos'
import { useSesion } from '../../sesion/contexto'

// Lo que se escribió en el buscador sirve de punto de partida: si son
// números, es el teléfono; si no, el nombre.
function datosIniciales(busqueda: string) {
  const texto = busqueda.trim()
  return /^[\d\s()+-]+$/.test(texto) ? { nombre: '', telefono: texto } : { nombre: texto, telefono: '' }
}

interface Props {
  profesionalId: string
  diaInicial: Date
  onCerrar: () => void
  onCreado: (fecha: Date) => void
}

export function NuevoTurno({ profesionalId, diaInicial, onCerrar, onCreado }: Props) {
  const [servicios, setServicios] = useState<Servicio[]>([])
  const [elegidos, setElegidos] = useState<string[]>([])
  const [busqueda, setBusqueda] = useState('')
  const [encontradas, setEncontradas] = useState<Cliente[]>([])
  const [clienta, setClienta] = useState<Cliente | null>(null)
  const [sinResultados, setSinResultados] = useState(false)
  const [nueva, setNueva] = useState<{ nombre: string; telefono: string } | null>(null)
  const { tienePermiso } = useSesion()
  const [dia, setDia] = useState('')
  const [horaInicio, setHoraInicio] = useState('')
  const [dias, setDias] = useState<DiaConHorarios[] | null>(null)
  const [telefonoTocado, setTelefonoTocado] = useState(false)
  const [observaciones, setObservaciones] = useState('')
  const [errores, setErrores] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    traerServicios()
      .then(setServicios)
      .catch((e) => setErrores(e instanceof ErrorApi ? e.errores : ['No se pudieron traer los servicios.']))
  }, [])

  // Búsqueda de clientas por nombre o teléfono, con una pausa breve al tipear
  useEffect(() => {
    const texto = busqueda.trim()
    if (clienta || texto.length < 2) return
    const espera = setTimeout(() => {
      buscarClientes(texto)
        .then((r) => {
          setEncontradas(r)
          setSinResultados(r.length === 0)
        })
        .catch(() => setEncontradas([]))
    }, 250)
    return () => clearTimeout(espera)
  }, [busqueda, clienta])

  const seleccion = elegidos.map((id) => servicios.find((s) => s.id === id)).filter((s): s is Servicio => Boolean(s))
  const minutos = seleccion.reduce((t, s) => t + s.duracionMin, 0)

  // Con cada cambio de servicios se piden los horarios libres para la duración
  // total. Arranca en el día que se estaba mirando en la agenda, si tiene lugar.
  useEffect(() => {
    if (!minutos) return
    let vigente = true
    traerHorariosParaTurnoNuevo(profesionalId, minutos)
      .then((d) => {
        if (!vigente) return
        setDias(d)
        const conLugar = (f: string) => (d.find((x) => x.fecha === f)?.horarios.length ?? 0) > 0
        setDia((actual) => (actual && conLugar(actual) ? actual : conLugar(aFechaIso(diaInicial)) ? aFechaIso(diaInicial) : ''))
      })
      .catch((e) => vigente && setErrores(e instanceof ErrorApi ? e.errores : ['No se pudieron traer los horarios.']))
    return () => {
      vigente = false
    }
  }, [minutos, profesionalId, diaInicial])

  // Si con la nueva duración la hora elegida ya no entra, se vuelve a elegir
  const horasDelDia = dias?.find((d) => d.fecha === dia)?.horarios ?? []
  const horaVigente = horasDelDia.includes(horaInicio) ? horaInicio : ''

  // Teléfono de la clienta nueva: se valida al salir del campo
  const telefonoNueva = nueva ? normalizarTelefono(nueva.telefono) : null
  const errorTelefono = nueva?.telefono.trim() && telefonoNueva && !telefonoNueva.ok ? telefonoNueva.error : null
  const conPrecio = seleccion.filter((s) => s.precio !== null)
  const estimado = conPrecio.reduce((t, s) => t + (s.precio ?? 0), 0)
  const aConsultar = seleccion.length - conPrecio.length

  // Alta rápida de una clienta que no está cargada (ABM de clientes)
  async function agregarClienta() {
    if (!nueva) return
    setTelefonoTocado(true)
    if (nueva.nombre.trim().length < 2 || !telefonoNueva?.ok) return
    setErrores([])
    try {
      const { id } = await crearClienta(nueva)
      setClienta({ id, nombre: nueva.nombre.trim(), telefono: telefonoNueva.valor })
      setNueva(null)
      setSinResultados(false)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo cargar la clienta.'])
    }
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const faltan = [
      ...(!clienta ? ['Elegí la clienta.'] : []),
      ...(!elegidos.length ? ['Elegí al menos un servicio.'] : []),
      ...(elegidos.length && (!dia || !horaVigente) ? ['Elegí el día y la hora.'] : []),
    ]
    if (faltan.length) {
      setErrores(faltan)
      return
    }
    const inicio = new Date(`${dia}T${horaVigente}:00`)
    setEnviando(true)
    setErrores([])
    try {
      const r = await crearTurno({
        profesionalId,
        clienteId: clienta!.id,
        fechaHora: inicio.toISOString(),
        duracionMin: minutos,
        servicioIds: elegidos,
        observaciones: observaciones.trim() || undefined,
      })
      if (r.ok) onCreado(inicio)
      else setErrores(r.errores ?? ['No se pudo dar el turno.'])
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo dar el turno.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PanelLateral rotulo="Agenda" titulo="Nuevo turno" onCerrar={onCerrar}>
      <form onSubmit={enviar} className="formulario">
        <AvisoError errores={errores} />

        {clienta ? (
          <div className="campo">
            <span className="campo-rotulo">Clienta</span>
            <p className="elegida">
              <span>
                {clienta.nombre} <small>{telefonoLegible(clienta.telefono)}</small>
              </span>
              <button
                type="button"
                className="enlace"
                onClick={() => {
                  setClienta(null)
                  setBusqueda('')
                  setSinResultados(false)
                }}
              >
                Cambiar
              </button>
            </p>
          </div>
        ) : (
          <div>
            <Campo
              etiqueta="Clienta"
              placeholder="Nombre o teléfono"
              ayuda="Escribí al menos 2 letras."
              value={busqueda}
              onChange={(e) => {
                setBusqueda(e.target.value)
                setSinResultados(false)
                setNueva(null)
                if (e.target.value.trim().length < 2) setEncontradas([])
              }}
            />
            {encontradas.length > 0 && (
              <ul className="resultados">
                {encontradas.map((c) => (
                  <li key={c.id}>
                    <button type="button" onClick={() => { setClienta(c); setEncontradas([]) }}>
                      {c.nombre} <small>{telefonoLegible(c.telefono)}</small>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {sinResultados && !nueva && (
              <p className="sin-resultados">
                No hay ninguna clienta con «{busqueda.trim()}».{' '}
                {tienePermiso('CLI_GESTIONAR') && (
                  <button type="button" className="enlace" onClick={() => setNueva(datosIniciales(busqueda))}>
                    Cargarla ahora
                  </button>
                )}
              </p>
            )}
            {nueva && (
              <div className="clienta-nueva">
                <Campo
                  etiqueta="Nombre"
                  value={nueva.nombre}
                  ayuda={telefonoTocado && nueva.nombre.trim().length < 2 ? 'Escribí el nombre.' : undefined}
                  onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })}
                />
                <CampoTelefono
                  etiqueta="Teléfono"
                  ayuda={
                    telefonoTocado && errorTelefono ? errorTelefono : 'Característica y número, por ejemplo 341 555 1234.'
                  }
                  aria-invalid={Boolean(telefonoTocado && errorTelefono)}
                  value={nueva.telefono}
                  alCambiar={(v) => setNueva({ ...nueva, telefono: v })}
                  onBlur={() => setTelefonoTocado(true)}
                />
                <button
                  type="button"
                  className="boton boton-secundario boton-chico"
                  disabled={Boolean(telefonoTocado && errorTelefono)}
                  onClick={() => void agregarClienta()}
                >
                  Agregar clienta
                  <Flecha />
                </button>
              </div>
            )}
          </div>
        )}

        <div className="campo">
          <ServiciosElegidos
            servicios={seleccion}
            datos={datosServicio}
            alQuitar={(s) => setElegidos(elegidos.filter((id) => id !== s.id))}
          />
          <BuscadorServicio
            servicios={servicios.map((s) => ({ ...s, categoria: s.esCombo ? 'Combos' : 'Servicios' }))}
            elegidos={elegidos}
            alElegir={(s) => setElegidos([...elegidos, s.id])}
            datos={datosServicio}
          />
        </div>

        <SelectorDiaHora
          idBase="nuevo-turno"
          dias={minutos ? dias : null}
          fecha={dia}
          hora={horaVigente}
          alCambiarFecha={setDia}
          alCambiarHora={setHoraInicio}
          sinDatos={minutos ? 'Buscando horarios libres…' : 'Elegí los servicios para ver los días y horarios libres.'}
        />

        <Campo
          etiqueta="Observaciones"
          placeholder="Opcional"
          value={observaciones}
          onChange={(e) => setObservaciones(e.target.value)}
        />

        {seleccion.length > 0 && (
          <p className="resumen">
            Duración {duracion(minutos)}
            {conPrecio.length > 0 && <> · Estimado {pesos(estimado)}</>}
            {aConsultar > 0 && <> {conPrecio.length > 0 ? '+' : '·'} {aConsultar} a consultar</>}
          </p>
        )}

        <button className="boton boton-principal" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Dar el turno'}
          {!enviando && <Flecha />}
        </button>
      </form>
    </PanelLateral>
  )
}

const datosServicio = (s: Servicio) =>
  `${s.esCombo ? 'Combo · ' : ''}${duracion(s.duracionMin)} · ${s.precio === null ? 'a consultar' : pesos(s.precio)}`
