// Grilla reutilizable para los ABM: búsqueda, orden por columna y paginado.
// Trabaja sobre la lista ya traída de la API (los ABM de Ori tienen decenas
// o pocos cientos de filas); si una lista creciera mucho, el filtro y el
// paginado pasan al servidor sin cambiar cómo se usa el componente.
import { useId, useMemo, useRef, useState, type ReactNode } from 'react'

export interface Columna<T> {
  titulo: string
  celda: (fila: T) => ReactNode
  orden?: (fila: T) => string | number // sin esto, la columna no se ordena
}

interface Props<T> {
  filas: T[]
  columnas: Columna<T>[]
  clave: (fila: T) => string
  textoBusqueda: (fila: T) => string // qué se busca de cada fila
  sustantivo: [string, string] // ['usuario', 'usuarios']
  porPagina?: number
  filtros?: ReactNode // filtros propios de la pantalla, junto al buscador
  acciones?: (fila: T) => ReactNode
  ordenInicial?: { columna: number; asc: boolean } // por defecto, la primera columna ascendente
}

// Cuántas filas se pueden ver por página
const OPCIONES_POR_PAGINA = [10, 30, 50]

const normalizar = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

export function Grilla<T>({
  filas,
  columnas,
  clave,
  textoBusqueda,
  sustantivo,
  porPagina: porPaginaInicial = 10,
  filtros,
  acciones,
  ordenInicial = { columna: 0, asc: true },
}: Props<T>) {
  const idBuscar = useId()
  const [busqueda, setBusqueda] = useState('')
  const [orden, setOrden] = useState<{ columna: number; asc: boolean }>(ordenInicial)
  const [pagina, setPagina] = useState(0)
  const [porPagina, setPorPagina] = useState(porPaginaInicial)
  const idPorPagina = useId()
  const inicio = useRef<HTMLDivElement>(null)

  // Al cambiar de página se vuelve al principio de la lista (si quedó arriba,
  // fuera de la vista), para no quedar mirando el pie de la pantalla
  function irA(nueva: number) {
    setPagina(nueva)
    const arriba = inicio.current?.getBoundingClientRect().top
    // 96 px: lo que ocupa la barra superior fija
    if (arriba !== undefined && arriba < 96) {
      window.scrollTo({ top: window.scrollY + arriba - 96 })
    }
  }

  const visibles = useMemo(() => {
    const texto = normalizar(busqueda.trim())
    const filtradas = texto ? filas.filter((f) => normalizar(textoBusqueda(f)).includes(texto)) : filas
    const criterio = columnas[orden.columna]?.orden
    if (!criterio) return filtradas
    return [...filtradas].sort((a, b) => {
      const x = criterio(a)
      const y = criterio(b)
      const r = typeof x === 'number' && typeof y === 'number' ? x - y : String(x).localeCompare(String(y), 'es')
      return orden.asc ? r : -r
    })
  }, [filas, busqueda, orden, columnas, textoBusqueda])

  const paginas = Math.max(1, Math.ceil(visibles.length / porPagina))
  const actual = Math.min(pagina, paginas - 1)
  const deLaPagina = visibles.slice(actual * porPagina, (actual + 1) * porPagina)

  function ordenarPor(i: number) {
    setOrden((o) => ({ columna: i, asc: o.columna === i ? !o.asc : true }))
    setPagina(0)
  }

  return (
    <div className="grilla" ref={inicio}>
      <div className="grilla-filtros">
        <div className="campo grilla-buscar">
          <label htmlFor={idBuscar}>Buscar</label>
          <input
            id={idBuscar}
            type="search"
            value={busqueda}
            placeholder="Escribí para filtrar"
            onChange={(e) => {
              setBusqueda(e.target.value)
              setPagina(0)
            }}
          />
        </div>
        {filtros}
      </div>

      <p className="grilla-cantidad" aria-live="polite">
        {visibles.length} {visibles.length === 1 ? sustantivo[0] : sustantivo[1]}
      </p>

      {deLaPagina.length === 0 ? (
        <p className="grilla-vacia">No hay {sustantivo[1]} que coincidan.</p>
      ) : (
        <table>
          <thead>
            <tr>
              {columnas.map((c, i) => (
                <th
                  key={c.titulo}
                  scope="col"
                  aria-sort={orden.columna === i ? (orden.asc ? 'ascending' : 'descending') : undefined}
                >
                  {c.orden ? (
                    <button type="button" onClick={() => ordenarPor(i)}>
                      {c.titulo}
                      <span aria-hidden="true">{orden.columna === i ? (orden.asc ? ' ↑' : ' ↓') : ''}</span>
                    </button>
                  ) : (
                    c.titulo
                  )}
                </th>
              ))}
              {acciones && (
                <th scope="col">
                  <span className="solo-lector">Acciones</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {deLaPagina.map((f) => (
              <tr key={clave(f)}>
                {columnas.map((c) => (
                  <td key={c.titulo} data-titulo={c.titulo}>
                    {c.celda(f)}
                  </td>
                ))}
                {acciones && <td className="grilla-acciones">{acciones(f)}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {visibles.length > Math.min(porPaginaInicial, OPCIONES_POR_PAGINA[0]) && (
        <nav className="grilla-paginas" aria-label="Páginas">
          <button className="enlace" disabled={actual === 0} onClick={() => irA(actual - 1)}>
            ‹ Anterior
          </button>
          <span className="grilla-paginas-centro">
            <span>
              Página {actual + 1} de {paginas}
            </span>
            <label className="grilla-por-pagina" htmlFor={idPorPagina}>
              Ver
              <select
                id={idPorPagina}
                value={porPagina}
                onChange={(e) => {
                  setPorPagina(Number(e.target.value))
                  irA(0)
                }}
              >
                {[...new Set([porPaginaInicial, ...OPCIONES_POR_PAGINA])]
                  .sort((a, b) => a - b)
                  .map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
              </select>
              por página
            </label>
          </span>
          <button className="enlace" disabled={actual >= paginas - 1} onClick={() => irA(actual + 1)}>
            Siguiente ›
          </button>
        </nav>
      )}
    </div>
  )
}
