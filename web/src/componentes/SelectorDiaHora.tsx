// Día y hora en desplegables, solo con los días que atiende el negocio y,
// de cada día, los horarios libres (mañana y tarde). Lo usan el Nuevo turno
// y Reprogramar de la agenda.
import { DIAS, MESES, type DiaConHorarios } from '../api/agenda'

// "2026-12-04" -> "Vie 4 de diciembre"
function fechaCorta(fecha: string) {
  const [a, m, d] = fecha.split('-').map(Number)
  const f = new Date(a, m - 1, d)
  const dia = DIAS[f.getDay()].slice(0, 3)
  return `${dia[0].toUpperCase()}${dia.slice(1)} ${f.getDate()} de ${MESES[f.getMonth()]}`
}

export function SelectorDiaHora({
  idBase,
  dias,
  fecha,
  hora,
  alCambiarFecha,
  alCambiarHora,
  sinDatos = 'Buscando horarios libres…',
}: {
  idBase: string
  dias: DiaConHorarios[] | null // null: todavía no se pidieron o se están buscando
  fecha: string
  hora: string
  alCambiarFecha: (f: string) => void
  alCambiarHora: (h: string) => void
  sinDatos?: string
}) {
  if (dias === null) return <p className="reprogramar-nota">{sinDatos}</p>
  const conLugar = dias.filter((d) => d.horarios.length > 0)
  if (!conLugar.length) return <p className="reprogramar-nota">No hay horarios libres en los próximos días.</p>

  const libres = conLugar.find((d) => d.fecha === fecha)?.horarios ?? []
  const manana = libres.filter((h) => h < '13:00')
  const tarde = libres.filter((h) => h >= '13:00')

  return (
    <div className="campos-en-linea">
      <div className="campo">
        <label htmlFor={`${idBase}-dia`}>Día</label>
        <select
          id={`${idBase}-dia`}
          required
          value={fecha}
          onChange={(e) => {
            alCambiarFecha(e.target.value)
            alCambiarHora('')
          }}
        >
          <option value="">Elegí un día</option>
          {conLugar.map((d) => (
            <option key={d.fecha} value={d.fecha}>
              {fechaCorta(d.fecha)}
            </option>
          ))}
        </select>
      </div>
      <div className="campo">
        <label htmlFor={`${idBase}-hora`}>Hora</label>
        <select id={`${idBase}-hora`} required disabled={!fecha} value={hora} onChange={(e) => alCambiarHora(e.target.value)}>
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
  )
}
