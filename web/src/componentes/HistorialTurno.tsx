// Historia de un turno en el panel lateral: una línea de tiempo con cada
// operación, quién la hizo, cuándo y qué cambió (auditoría).
import { useEffect, useState } from 'react'
import { ErrorApi } from '../api/cliente'
import { fechaHora, historial, type Evento, type TurnoResumen } from '../api/auditoria'
import { AvisoError } from './Avisos'
import { PanelLateral } from './PanelLateral'

export function HistorialTurno({ turnoId, onCerrar }: { turnoId: string; onCerrar: () => void }) {
  const [datos, setDatos] = useState<{ turno: TurnoResumen | null; eventos: Evento[] } | null>(null)
  const [errores, setErrores] = useState<string[]>([])

  useEffect(() => {
    historial(turnoId)
      .then(setDatos)
      .catch((e) => setErrores(e instanceof ErrorApi ? e.errores : ['No se pudo traer el historial.']))
  }, [turnoId])

  const titulo = datos?.turno ? datos.turno.clienta : 'Historial del turno'

  return (
    <PanelLateral rotulo="Historial del turno" titulo={titulo} onCerrar={onCerrar}>
      <AvisoError errores={errores} />
      {datos?.turno && <p className="resumen">Turno del {fechaHora(datos.turno.fechaHora)}</p>}
      {datos && !datos.turno && <p className="opcion-detalle">El turno ya no existe: se muestra su historia.</p>}
      {datos && (
        <ol className="linea-tiempo">
          {datos.eventos.map((e, i) => (
            <li key={`${e.fecha}-${i}`}>
              <p className="evento-cabecera">
                <span className="evento-fecha">{fechaHora(e.fecha)}</span>
                <span className="evento-usuario">{e.usuario?.nombre ?? 'Sistema'}</span>
              </p>
              <p className="evento-titulo">{e.titulo}</p>
              <ul className="evento-lineas">
                {e.lineas.map((l, j) => (
                  <li key={j}>{l}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      )}
      {datos && datos.eventos.length === 0 && (
        <p className="opcion-detalle">Este turno es anterior a la auditoría: no tiene cambios registrados.</p>
      )}
    </PanelLateral>
  )
}
