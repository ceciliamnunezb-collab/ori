// Línea de tiempo de la auditoría: cada evento con cuándo, quién, qué pasó
// y el detalle de lo que cambió. La usan el historial del turno y el de la clienta.
import { fechaHora } from '../api/auditoria'

interface Evento {
  fecha: string
  usuario: { nombre: string } | null
  titulo: string
  lineas: string[]
}

export function LineaTiempo({ eventos }: { eventos: Evento[] }) {
  return (
    <ol className="linea-tiempo">
      {eventos.map((e, i) => (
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
  )
}
