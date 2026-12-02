// Nuevo turno dado por la profesional (o por Recepción): clienta, servicios,
// día y hora. La duración sale de los servicios elegidos (RN-14) y las reglas
// de agenda (disponibilidad, superposición, ventana) las valida la API.
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import {
  aFechaIso,
  buscarClientes,
  crearTurno,
  duracion,
  pesos,
  traerServicios,
  type Cliente,
  type Servicio,
} from '../../api/agenda'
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
  const [dia, setDia] = useState(aFechaIso(diaInicial))
  const [horaInicio, setHoraInicio] = useState('10:00')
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

  const seleccion = servicios.filter((s) => elegidos.includes(s.id))
  const minutos = seleccion.reduce((t, s) => t + s.duracionMin, 0)
  const conPrecio = seleccion.filter((s) => s.precio !== null)
  const estimado = conPrecio.reduce((t, s) => t + (s.precio ?? 0), 0)
  const aConsultar = seleccion.length - conPrecio.length

  // Alta rápida de una clienta que no está cargada (ABM de clientes)
  async function agregarClienta() {
    if (!nueva) return
    setErrores([])
    try {
      const { id } = await crearClienta(nueva)
      setClienta({ id, nombre: nueva.nombre.trim(), telefono: nueva.telefono })
      setNueva(null)
      setSinResultados(false)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo cargar la clienta.'])
    }
  }

  function alternar(id: string) {
    setElegidos((actual) => (actual.includes(id) ? actual.filter((x) => x !== id) : [...actual, id]))
  }

  async function enviar(e: FormEvent) {
    e.preventDefault()
    const faltan = [
      ...(!clienta ? ['Elegí la clienta.'] : []),
      ...(!elegidos.length ? ['Elegí al menos un servicio.'] : []),
    ]
    if (faltan.length) {
      setErrores(faltan)
      return
    }
    const inicio = new Date(`${dia}T${horaInicio}:00`)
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
                {clienta.nombre} <small>{clienta.telefono}</small>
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
                      {c.nombre} <small>{c.telefono}</small>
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
                <Campo etiqueta="Nombre" value={nueva.nombre} onChange={(e) => setNueva({ ...nueva, nombre: e.target.value })} />
                <CampoTelefono
                  etiqueta="Teléfono"
                  ayuda="Característica y número, por ejemplo 341 555 1234."
                  value={nueva.telefono}
                  alCambiar={(v) => setNueva({ ...nueva, telefono: v })}
                />
                <button type="button" className="boton boton-secundario boton-chico" onClick={() => void agregarClienta()}>
                  Agregar clienta
                  <Flecha />
                </button>
              </div>
            )}
          </div>
        )}

        <fieldset className="opciones">
          <legend className="campo-rotulo">Servicios</legend>
          {servicios.map((s) => (
            <label key={s.id} className="opcion">
              <input type="checkbox" checked={elegidos.includes(s.id)} onChange={() => alternar(s.id)} />
              <span className="opcion-nombre">{s.nombre}</span>
              <span className="opcion-detalle">
                {s.esCombo && 'Combo · '}
                {duracion(s.duracionMin)} · {s.precio === null ? 'a consultar' : pesos(s.precio)}
              </span>
            </label>
          ))}
        </fieldset>

        <div className="campos-en-linea">
          <Campo etiqueta="Día" type="date" required value={dia} onChange={(e) => setDia(e.target.value)} />
          <Campo
            etiqueta="Hora"
            type="time"
            step={900}
            required
            value={horaInicio}
            onChange={(e) => setHoraInicio(e.target.value)}
          />
        </div>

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
