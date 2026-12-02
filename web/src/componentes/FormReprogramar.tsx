// Mover un turno a otro día y hora. Solo se ofrecen los días que atiende el
// negocio y, de cada día, los horarios libres para la duración del turno
// (las mismas reglas que el portal; el turno no se cuenta a sí mismo).
// La API vuelve a validar al guardar.
import { useEffect, useState, type FormEvent } from 'react'
import { AvisoError } from './Avisos'
import { Flecha } from './Ornamentos'
import { ErrorApi } from '../api/cliente'
import {
  aFechaIso,
  DIAS,
  EVENTO_TURNOS,
  hora,
  MESES,
  reprogramarTurno,
  traerHorariosParaReprogramar,
  type TurnoAgenda,
} from '../api/agenda'

type Dia = { fecha: string; horarios: string[] }

const fechaDe = (fecha: string, h = '00:00') => {
  const [a, m, d] = fecha.split('-').map(Number)
  const [hh, mm] = h.split(':').map(Number)
  return new Date(a, m - 1, d, hh, mm)
}
const fechaCorta = (fecha: string) => {
  const f = fechaDe(fecha)
  const dia = DIAS[f.getDay()].slice(0, 3)
  return `${dia[0].toUpperCase()}${dia.slice(1)} ${f.getDate()} de ${MESES[f.getMonth()]}`
}

export function FormReprogramar({
  turno,
  alTerminar,
  alCancelar,
}: {
  turno: TurnoAgenda
  alTerminar: () => void
  alCancelar: () => void
}) {
  const [dias, setDias] = useState<Dia[] | null>(null)
  const [fecha, setFecha] = useState('')
  const [horaNueva, setHoraNueva] = useState('')
  const [errores, setErrores] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)

  useEffect(() => {
    traerHorariosParaReprogramar(turno)
      .then((d) => {
        const conLugar = d.filter((x) => x.horarios.length > 0)
        setDias(conLugar)
        // Arranca en el día actual del turno, si sigue teniendo lugar
        const actual = new Date(turno.fechaHora)
        const mismo = conLugar.find((x) => x.fecha === aFechaIso(actual))
        if (mismo) {
          setFecha(mismo.fecha)
          if (mismo.horarios.includes(hora(actual))) setHoraNueva(hora(actual))
        }
      })
      .catch((e) => {
        setDias([])
        setErrores(e instanceof ErrorApi ? e.errores : ['No se pudieron traer los horarios.'])
      })
  }, [turno])

  const libres = dias?.find((d) => d.fecha === fecha)?.horarios ?? []
  const manana = libres.filter((h) => h < '13:00')
  const tarde = libres.filter((h) => h >= '13:00')

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!fecha || !horaNueva) return
    setEnviando(true)
    setErrores([])
    try {
      await reprogramarTurno(turno.id, fechaDe(fecha, horaNueva))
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
      {dias === null ? (
        <p className="reprogramar-nota">Buscando horarios libres…</p>
      ) : dias.length === 0 ? (
        <p className="reprogramar-nota">No hay horarios libres en los próximos días.</p>
      ) : (
        <div className="campos-en-linea">
          <div className="campo">
            <label htmlFor={`rep-dia-${turno.id}`}>Nuevo día</label>
            <select
              id={`rep-dia-${turno.id}`}
              required
              value={fecha}
              onChange={(e) => {
                setFecha(e.target.value)
                setHoraNueva('')
              }}
            >
              <option value="">Elegí un día</option>
              {dias.map((d) => (
                <option key={d.fecha} value={d.fecha}>
                  {fechaCorta(d.fecha)}
                </option>
              ))}
            </select>
          </div>
          <div className="campo">
            <label htmlFor={`rep-hora-${turno.id}`}>Nueva hora</label>
            <select id={`rep-hora-${turno.id}`} required disabled={!fecha} value={horaNueva} onChange={(e) => setHoraNueva(e.target.value)}>
              <option value="">Elegí la hora</option>
              {manana.length > 0 && (
                <optgroup label="Mañana">
                  {manana.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </optgroup>
              )}
              {tarde.length > 0 && (
                <optgroup label="Tarde">
                  {tarde.map((h) => (
                    <option key={h}>{h}</option>
                  ))}
                </optgroup>
              )}
            </select>
          </div>
        </div>
      )}
      <div className="reprogramar-acciones">
        <button className="boton boton-primario" disabled={enviando || !fecha || !horaNueva}>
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
