// Desplegable con búsqueda para elegir uno o más servicios: se escribe
// "corte" y se ve solo lo que coincide (sin importar tildes ni mayúsculas).
// Cada servicio elegido sale de la lista y se muestra aparte (ServiciosElegidos);
// el buscador queda listo para agregar otro.
// Se maneja también con el teclado: flechas, Enter y Escape.
// Lo usan el portal de reservas y el Nuevo turno de la agenda.
import { useId, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { ChevronDown, Search } from 'lucide-react'

export interface OpcionServicio {
  id: string
  nombre: string
  categoria?: string | null
  descripcion?: string | null
}

const sinTildes = (s: string) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()

export function BuscadorServicio<T extends OpcionServicio>({
  servicios,
  elegidos,
  alElegir,
  datos,
  rotulo = 'Servicios',
}: {
  servicios: T[]
  elegidos: string[] // ids ya elegidos: no se ofrecen de nuevo
  alElegir: (s: T) => void
  datos: (s: T) => string // "40 min · $15.000"
  rotulo?: string
}) {
  const id = useId()
  const entrada = useRef<HTMLInputElement>(null)
  const [texto, setTexto] = useState('')
  const [abierto, setAbierto] = useState(false)
  const [activo, setActivo] = useState(0)

  const filtrados = useMemo(() => {
    const t = sinTildes(texto.trim())
    return servicios.filter(
      (s) =>
        !elegidos.includes(s.id) &&
        (!t || sinTildes(`${s.nombre} ${s.categoria ?? ''} ${s.descripcion ?? ''}`).includes(t)),
    )
  }, [servicios, elegidos, texto])

  // Agrupados por categoría, en el orden en que aparecen
  const grupos = useMemo(() => {
    const m = new Map<string, T[]>()
    for (const s of filtrados) {
      const c = s.categoria ?? 'Otros'
      m.set(c, [...(m.get(c) ?? []), s])
    }
    return [...m.entries()]
  }, [filtrados])

  function elegir(s: T) {
    alElegir(s)
    setTexto('')
    setAbierto(false)
    setActivo(0)
    entrada.current?.blur()
  }

  function teclas(e: KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setAbierto(true)
      setActivo((a) => Math.min(a + 1, filtrados.length - 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActivo((a) => Math.max(a - 1, 0))
    } else if (e.key === 'Enter' && abierto && filtrados[activo]) {
      e.preventDefault()
      elegir(filtrados[activo])
    } else if (e.key === 'Escape') {
      setAbierto(false)
    }
  }

  const quedan = servicios.some((s) => !elegidos.includes(s.id))
  if (!quedan) return null

  return (
    <div className={`buscador${abierto ? ' buscador-abierto' : ''}`}>
      <label htmlFor={id} className="buscador-rotulo">
        {elegidos.length ? 'Agregar otro servicio' : rotulo}
      </label>
      <div className="buscador-campo">
        <Search size={18} strokeWidth={1.5} aria-hidden className="buscador-lupa" />
        <input
          ref={entrada}
          id={id}
          role="combobox"
          aria-expanded={abierto}
          aria-controls={`${id}-lista`}
          aria-activedescendant={abierto && filtrados[activo] ? `${id}-${filtrados[activo].id}` : undefined}
          autoComplete="off"
          placeholder={elegidos.length ? 'Opcional: sumá otro servicio' : 'Buscá o elegí un servicio (ej.: corte)'}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            setActivo(0)
            setAbierto(true)
          }}
          onFocus={() => setAbierto(true)}
          onBlur={() => setTimeout(() => setAbierto(false), 120)}
          onKeyDown={teclas}
        />
        <ChevronDown size={18} strokeWidth={1.5} aria-hidden className="buscador-flecha" />
      </div>

      {abierto && (
        <ul id={`${id}-lista`} role="listbox" className="buscador-lista">
          {filtrados.length === 0 && <li className="buscador-nada">No encontramos "{texto}". Probá con otra palabra.</li>}
          {grupos.map(([categoria, lista]) => (
            <li key={categoria} role="presentation">
              <p className="buscador-categoria">{categoria}</p>
              <ul role="presentation">
                {lista.map((s) => {
                  const i = filtrados.indexOf(s)
                  return (
                    <li
                      key={s.id}
                      id={`${id}-${s.id}`}
                      role="option"
                      aria-selected={false}
                      className={i === activo ? 'buscador-activo' : undefined}
                      onMouseEnter={() => setActivo(i)}
                      onMouseDown={(e) => {
                        e.preventDefault()
                        elegir(s)
                      }}
                    >
                      <span className="buscador-nombre">{s.nombre}</span>
                      <span className="buscador-datos">{datos(s)}</span>
                    </li>
                  )
                })}
              </ul>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
