import { useEffect, useRef, type ReactNode } from 'react'

// Si el aviso aparece fuera de la vista (por ejemplo, arriba de un panel largo
// y el botón estaba abajo), se lleva a la vista para que siempre se lea.
function useALaVista<T extends HTMLElement>(clave: unknown) {
  const ref = useRef<T>(null)
  useEffect(() => {
    ref.current?.scrollIntoView?.({ block: 'nearest', behavior: 'smooth' })
  }, [clave])
  return ref
}

// Lista de errores que devuelve la API, o un mensaje de éxito.
export function AvisoError({ errores }: { errores: string[] }) {
  const ref = useALaVista<HTMLDivElement>(errores.join('|'))
  if (!errores.length) return null
  return (
    <div ref={ref} className="aviso aviso-error" role="alert">
      {errores.map((e) => (
        <p key={e}>{e}</p>
      ))}
    </div>
  )
}

export function AvisoOk({ children }: { children: ReactNode }) {
  const ref = useALaVista<HTMLDivElement>(children)
  return (
    <div ref={ref} className="aviso aviso-ok" role="status">
      {children}
    </div>
  )
}
