// Los servicios elegidos para un turno, cada uno con su × para sacarlo.
// Debajo de cada uno puede ir un detalle (la descripción, "Ver detalle" de
// un combo). Lo usan el portal de reservas y el Nuevo turno de la agenda.
import type { ReactNode } from 'react'

export function ServiciosElegidos<T extends { id: string; nombre: string }>({
  servicios,
  datos,
  detalle,
  alQuitar,
  total,
}: {
  servicios: T[]
  datos: (s: T) => string
  detalle?: (s: T) => ReactNode
  alQuitar: (s: T) => void
  total?: string // "Total: 2 h 10 min · $24.000"; solo con más de uno
}) {
  if (!servicios.length) return null
  return (
    <div className="elegidos">
      <ul>
        {servicios.map((s) => (
          <li key={s.id}>
            <div className="elegidos-fila">
              <span className="elegidos-nombre">{s.nombre}</span>
              <span className="elegidos-datos">{datos(s)}</span>
              <button type="button" className="elegidos-quitar" aria-label={`Sacar ${s.nombre}`} onClick={() => alQuitar(s)}>
                ×
              </button>
            </div>
            {detalle?.(s)}
          </li>
        ))}
      </ul>
      {total && servicios.length > 1 && <p className="elegidos-total">{total}</p>}
    </div>
  )
}
