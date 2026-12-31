// Marco de la app con sesión.
// Encabezado oscuro: menú y logotipo a la izquierda; a la derecha "Salir"
// y la acción principal. El menú se abre como un panel oscuro de alto completo,
// con las secciones centradas; muestra solo lo que permiten los permisos.
import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { MENU } from '../menu'
import { Logotipo } from './Logotipo'
import { Flecha, Ornamento } from './Ornamentos'
import { PieRevelado } from './PieRevelado'
import { BandaNegocio } from './BandaNegocio'
import { Pendientes } from './Pendientes'
import { SITIO } from '../sitio'

export function Marco() {
  const { tienePermiso, cerrarSesion } = useSesion()
  const navegar = useNavigate()
  const { pathname } = useLocation()
  const [abierto, setAbierto] = useState(false)
  const [sinLogo, setSinLogo] = useState(!SITIO.logoNegocio)
  const primeraOpcion = useRef<HTMLAnchorElement>(null)
  const opciones = MENU.filter((o) => !o.permiso || tienePermiso(o.permiso))

  // Al cambiar de página se cierra el menú
  const [rutaAnterior, setRutaAnterior] = useState(pathname)
  if (rutaAnterior !== pathname) {
    setRutaAnterior(pathname)
    setAbierto(false)
  }

  // Toda pantalla arranca arriba, también al volver atrás
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  // Con el menú abierto: Escape lo cierra y el foco va a la primera opción
  useEffect(() => {
    if (!abierto) return
    primeraOpcion.current?.focus()
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && setAbierto(false)
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [abierto])

  // Volver: a la pantalla anterior de Ori; si se entró directo, al Inicio
  function volver() {
    const indice = (window.history.state as { idx?: number } | null)?.idx ?? 0
    if (indice > 0) navegar(-1)
    else navegar('/')
  }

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
          {tienePermiso(['TUR_CONFIRMAR', 'TUR_RECHAZAR', 'COB_REGISTRAR']) && <Pendientes />}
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
          <p className="menu-rotulo">Día a día</p>
          <Ornamento alineado="centro" />
          <ul>
            {opciones
              .filter((o) => o.grupo === 'dia')
              .map(({ ruta, titulo }, i) => (
                <li key={ruta}>
                  <NavLink to={ruta} end={ruta === '/'} ref={i === 0 ? primeraOpcion : undefined}>
                    {titulo}
                  </NavLink>
                </li>
              ))}
          </ul>
          {opciones.some((o) => o.grupo === 'reportes') && (
            <>
              <p className="menu-rotulo menu-rotulo-grupo">Reportes</p>
              <ul className="menu-ajustes">
                {opciones
                  .filter((o) => o.grupo === 'reportes')
                  .map(({ ruta, titulo }) => (
                    <li key={ruta}>
                      <NavLink to={ruta}>{titulo}</NavLink>
                    </li>
                  ))}
              </ul>
            </>
          )}
          {opciones.some((o) => o.grupo === 'ajustes') && (
            <>
              <p className="menu-rotulo menu-rotulo-grupo">Configuración</p>
              <ul className="menu-ajustes">
                {opciones
                  .filter((o) => o.grupo === 'ajustes')
                  .map(({ ruta, titulo }) => (
                    <li key={ruta}>
                      <NavLink to={ruta}>{titulo}</NavLink>
                    </li>
                  ))}
              </ul>
            </>
          )}
        </div>

        <div className="menu-pie">
          <div className="menu-pie-acciones">
            <NavLink to="/mi-cuenta">Mi cuenta</NavLink>
            <button onClick={salir}>Salir</button>
          </div>
        </div>
      </nav>

      {/* La hoja: todo el contenido, apoyado sobre el pie */}
      <div className="hoja">
        <main className="contenido">
          {pathname !== '/' && (
            <div className="volver-barra">
              <button type="button" className="volver" onClick={volver}>
                <span aria-hidden="true">←</span> Volver
              </button>
            </div>
          )}
          <Outlet />
        </main>
        {/* El logo del negocio, en todas las pantallas, antes de sus datos */}
        {!sinLogo && (
          <section className="franja franja-arena franja-logo">
            <img src={SITIO.logoNegocio} alt="Logo del negocio" onError={() => setSinLogo(true)} />
          </section>
        )}
        <BandaNegocio />
      </div>
      <PieRevelado />
    </div>
  )
}
