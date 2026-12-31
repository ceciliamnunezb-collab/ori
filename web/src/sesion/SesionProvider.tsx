// Guarda quién inició sesión y qué permisos tiene.
// El token vive en sessionStorage: se borra al cerrar la pestaña del navegador.
// Al recargar la página se le pregunta a la API quién soy (/auth/yo), así los
// permisos siempre son los actuales y un token vencido se descarta.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { almacenToken, api, configurarAlPerderSesion } from '../api/cliente'
import { SesionContexto } from './contexto'
import type { Sesion, UsuarioSesion } from './tipos'

export function SesionProvider({ children }: { children: ReactNode }) {
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null)
  const [cargando, setCargando] = useState(() => almacenToken.leer() !== null)
  const [salioAdrede, setSalioAdrede] = useState(false)

  // Sesión vencida o usuario bloqueado: se recuerda la página para retomarla
  const perderSesion = useCallback(() => {
    almacenToken.borrar()
    setUsuario(null)
  }, [])

  // Avisa a la API para que registre el cierre y el token deje de servir
  // (auditoría). Si falla, la sesión local se cierra igual.
  const cerrarSesion = useCallback(() => {
    void api('/auth/salir', { metodo: 'POST' }).catch(() => undefined)
    setSalioAdrede(true)
    perderSesion()
  }, [perderSesion])

  useEffect(() => {
    configurarAlPerderSesion(perderSesion)
    if (!almacenToken.leer()) return
    api<{ usuario: UsuarioSesion }>('/auth/yo')
      .then((r) => setUsuario(r.usuario))
      .catch(() => perderSesion())
      .finally(() => setCargando(false))
  }, [perderSesion])

  const iniciarSesion = useCallback(async (email: string, clave: string) => {
    const r = await api<{ token: string; usuario: UsuarioSesion }>('/auth/login', {
      metodo: 'POST',
      cuerpo: { email, clave },
    })
    almacenToken.guardar(r.token)
    setSalioAdrede(false)
    setUsuario(r.usuario)
  }, [])

  const actualizarUsuario = useCallback(
    (cambios: Partial<UsuarioSesion>) => setUsuario((u) => (u ? { ...u, ...cambios } : u)),
    [],
  )

  const sesion = useMemo<Sesion>(
    () => ({
      usuario,
      cargando,
      salioAdrede,
      iniciarSesion,
      cerrarSesion,
      actualizarUsuario,
      tienePermiso: (codigo) =>
        (Array.isArray(codigo) ? codigo : [codigo]).some((c) => usuario?.permisos.includes(c) ?? false),
    }),
    [usuario, cargando, salioAdrede, iniciarSesion, cerrarSesion, actualizarUsuario],
  )

  return <SesionContexto.Provider value={sesion}>{children}</SesionContexto.Provider>
}
