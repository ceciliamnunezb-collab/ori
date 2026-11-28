import { createContext, useContext } from 'react'
import type { Sesion } from './tipos'

export const SesionContexto = createContext<Sesion | null>(null)

export function useSesion(): Sesion {
  const sesion = useContext(SesionContexto)
  if (!sesion) throw new Error('useSesion se usa dentro de <SesionProvider>')
  return sesion
}
