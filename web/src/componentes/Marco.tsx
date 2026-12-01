// Marco de la app con sesión.
// Encabezado oscuro: menú y logotipo a la izquierda; a la derecha "Salir"
// y la acción principal. El menú se abre como un panel oscuro de alto completo,
// con las secciones centradas; muestra solo lo que permiten los permisos.
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, ScrollRestoration, useLocation, useNavigate } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { MENU } from '../menu'
import { Logotipo } from './Logotipo'
import { Flecha, Ornamento } from './Ornamentos'
import { PieRevelado } from './PieRevelado'
import { BandaNegocio } from './BandaNegocio'

export function Marco() {
  const { usuario, tienePermiso, cerrarSesion } = useSesion()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const [abierto, setAbierto] = useState(false)
  const primeraOpcion = useRef<HTMLAnchorElement>(null)
  const opciones = MENU.filter((o) => !o.permiso || tienePermiso(o.permiso))

  // Al cambiar de página se cierra el menú
  const [rutaAnterior, setRutaAnterior] = useState(pathname)
  if (rutaAnterior !== pathname) {
    setRutaAnterior(pathname)
    setAbierto(false)
  }

  // Con el menú abierto: Escape lo cierra y el foco va a la primera opción
  useEffect(() => {
    if (!abierto) return
    primeraOpcion.current?.focus()
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [abierto])

  function salir() {
    cerrarSesion()
    navegar('/ingresar', { replace: true })
  }

  return (
    <div className="marco">
      <header className="encabezado">
        <button
          className="menu-boton"
          aria-expanded={abierto}
          aria-controls="menu-principal"
          onClick={() => setAbierto(true)}
        >
          <span className="menu-icono" aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
          <span className="solo-escritorio">Menú</span>
        </button>
        <Link to="/" className="encabezado-logo" aria-label="Ori, ir al inicio">
          <Logotipo tamano={30} negativo />
        </Link>
        <div className="encabezado-acciones">
          <button className="boton boton-contorno solo-escritorio" onClick={salir}>
            Salir
            <Flecha />
          </button>
          {tienePermiso('TUR_CREAR') && (
            <Link to="/agenda?nuevo=1" className="boton boton-principal">
              Nuevo turno
              <Flecha />
            </Link>
          )}
        </div>
      </header>

      {abierto && <div className="menu-fondo" onClick={() => setAbierto(false)} aria-hidden="true" />}
      <nav
        id="menu-principal"
        className={`menu-panel ${abierto ? 'abierto' : ''}`}
        aria-label="Secciones"
        aria-hidden={!abierto}
        inert={!abierto}
      >
        <button className="menu-cerrar" onClick={() => setAbierto(false)}>
          <span aria-hidden="true">✕</span> Cerrar
        </button>

        <div className="menu-centro">
          <p className="menu-rotulo">Secciones</p>
          <Ornamento alineado="centro" />
          <ul>
            {opciones.map(({ ruta, titulo }, i) => (
              <li key={ruta}>
                <NavLink to={ruta} end={ruta === '/'} ref={i === 0 ? primeraOpcion : undefined}>
                  {titulo}
                </NavLink>
              </li>
            ))}
          </ul>
        </div>

        <div className="menu-pie">
          <p>{usuario?.nombre}</p>
          <p className="menu-email">{usuario?.email}</p>
          <div className="menu-pie-acciones">
            <NavLink to="/mi-clave">Cambiar mi clave</NavLink>
            <button onClick={salir}>Salir</button>
          </div>
        </div>
      </nav>

      {/* La hoja: todo el contenido, apoyado sobre el pie */}
      <div className="hoja">
        <main className="contenido">
          <Outlet />
          {/* Cada pantalla nueva arranca arriba (y volver atrás recupera la posición) */}
          <ScrollRestoration />
        </main>
        <BandaNegocio />
      </div>
      <PieRevelado />
    </div>
  )
}
