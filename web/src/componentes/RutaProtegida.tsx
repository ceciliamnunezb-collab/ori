// Sin sesión -> a /ingresar. Sin el permiso de la ruta -> aviso.
import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { AvisoError } from './Avisos'

export function RutaProtegida({ permiso, children }: { permiso?: string | string[]; children: ReactNode }) {
  const { usuario, cargando, salioAdrede, tienePermiso } = useSesion()
  const { pathname } = useLocation()

  if (cargando) return <p className="pagina detalle">Cargando…</p>
  if (!usuario) {
    // Si la sesión venció, después de ingresar se vuelve a esta misma página
    return <Navigate to="/ingresar" replace state={salioAdrede ? undefined : { desde: pathname }} />
  }
  if (permiso && !tienePermiso(permiso)) {
    return (
      <section className="pagina">
        <p className="rotulo">Acceso restringido</p>
        <AvisoError errores={['No tenés permiso para entrar a esta sección.']} />
      </section>
    )
  }
  return children
}
