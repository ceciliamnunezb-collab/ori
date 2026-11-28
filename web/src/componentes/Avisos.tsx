import type { ReactNode } from 'react'

// Lista de errores que devuelve la API, o un mensaje de éxito.
export function AvisoError({ errores }: { errores: string[] }) {
  if (!errores.length) return null
  return (
    <div className="aviso aviso-error" role="alert">
      {errores.map((e) => (
        <p key={e}>{e}</p>
      ))}
    </div>
  )
}

export function AvisoOk({ children }: { children: ReactNode }) {
  return (
    <div className="aviso aviso-ok" role="status">
      {children}
    </div>
  )
}
