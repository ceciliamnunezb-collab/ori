// Mover un turno a otro día y hora. La API valida con las mismas reglas que
// un turno nuevo (horario de atención, días bloqueados, turnos a la vez).
import { useState, type FormEvent } from 'react'
import { AvisoError } from './Avisos'
import { Flecha } from './Ornamentos'
import { ErrorApi } from '../api/cliente'
import { aFechaIso, EVENTO_TURNOS, hora, reprogramarTurno, type TurnoAgenda } from '../api/agenda'

export function FormReprogramar({
  turno,
  alTerminar,
  alCancelar,
}: {
  turno: TurnoAgenda
  alTerminar: () => void
  alCancelar: () => void
}) {
  const actual = new Date(turno.fechaHora)
  const [fecha, setFecha] = useState(aFechaIso(actual))
  const [horaNueva, setHoraNueva] = useState(hora(actual))
  const [errores, setErrores] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)
  const [hoy] = useState(() => aFechaIso(new Date()))

  async function guardar(e: FormEvent) {
    e.preventDefault()
    const [a, m, d] = fecha.split('-').map(Number)
    const [hh, mm] = horaNueva.split(':').map(Number)
    setEnviando(true)
    setErrores([])
    try {
      await reprogramarTurno(turno.id, new Date(a, m - 1, d, hh, mm))
      window.dispatchEvent(new Event(EVENTO_TURNOS))
      alTerminar()
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo reprogramar el turno.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form className="reprogramar" onSubmit={guardar}>
      <AvisoError errores={errores} />
      <div className="campos-en-linea">
        <div className="campo">
          <label htmlFor={`rep-dia-${turno.id}`}>Nuevo día</label>
          <input id={`rep-dia-${turno.id}`} type="date" required min={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} />
        </div>
        <div className="campo">
          <label htmlFor={`rep-hora-${turno.id}`}>Nueva hora</label>
          <input id={`rep-hora-${turno.id}`} type="time" required step={300} value={horaNueva} onChange={(e) => setHoraNueva(e.target.value)} />
        </div>
      </div>
      <div className="reprogramar-acciones">
        <button className="boton boton-primario" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Reprogramar'}
          {!enviando && <Flecha />}
        </button>
        <button type="button" className="enlace" onClick={alCancelar} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  )
}
