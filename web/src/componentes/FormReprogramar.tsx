// Mover un turno a otro día y hora. Solo se ofrecen los días que atiende el
// negocio y, de cada día, los horarios libres para la duración del turno
// (las mismas reglas que el portal; el turno no se cuenta a sí mismo).
// La API vuelve a validar al guardar.
import { useEffect, useState, type FormEvent } from 'react'
import { AvisoError } from './Avisos'
import { Flecha } from './Ornamentos'
import { ErrorApi } from '../api/cliente'
import { SelectorDiaHora } from './SelectorDiaHora'
import {
  aFechaIso,
  EVENTO_TURNOS,
  hora,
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
export function FormReprogramar({
  turno,
  alTerminar,
  alCancelar,
}: {
  turno: TurnoAgenda
  alTerminar: (nuevaFecha: Date) => void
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

  async function guardar(e: FormEvent) {
    e.preventDefault()
    if (!fecha || !horaNueva) return
    setEnviando(true)
    setErrores([])
    try {
      const nueva = fechaDe(fecha, horaNueva)
      await reprogramarTurno(turno.id, nueva)
      window.dispatchEvent(new Event(EVENTO_TURNOS))
      alTerminar(nueva)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo reprogramar el turno.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form className="reprogramar" onSubmit={guardar}>
      <AvisoError errores={errores} />
      <SelectorDiaHora
        idBase={`rep-${turno.id}`}
        dias={dias}
        fecha={fecha}
        hora={horaNueva}
        alCambiarFecha={setFecha}
        alCambiarHora={setHoraNueva}
      />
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
