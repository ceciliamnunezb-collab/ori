// Pie de página "revelado": queda fijo al fondo, detrás del contenido.
// La página es una hoja que se apoya encima; al terminar el scroll,
// la hoja sube y descubre el pie, como la última hoja de una revista.
import { useEffect, useRef } from 'react'
import { Link } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { MENU } from '../menu'
import { SITIO } from '../sitio'
import { Logotipo } from './Logotipo'
import { Ornamento } from './Ornamentos'

const ANIO = new Date().getFullYear()

export function PieRevelado() {
  const { tienePermiso } = useSesion()
  const pie = useRef<HTMLElement>(null)
  const atajos = MENU.filter((o) => !o.permiso || tienePermiso(o.permiso))

  // La hoja deja abajo un hueco del alto del pie, para que se vea al final
  useEffect(() => {
    const elemento = pie.current
    if (!elemento) return
    const medir = () =>
      document.documentElement.style.setProperty('--alto-pie', `${elemento.offsetHeight}px`)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])

  return (
    <footer ref={pie} className="pie-revelado">
      {SITIO.videoPie ? (
        <video className="pie-fondo" src={SITIO.videoPie} autoPlay muted loop playsInline aria-hidden="true" />
      ) : SITIO.imagenPie ? (
        <img className="pie-fondo" src={SITIO.imagenPie} alt="" />
      ) : null}
      <div className="pie-velo" aria-hidden="true" />

      <div className="pie-contenido">
        <div className="pie-marca">
          <Logotipo tamano={56} negativo />
          <Ornamento alineado="centro" />
          <p>{SITIO.descripcion}</p>
        </div>

        <div className="pie-columnas">
          <div>
            <h2>Secciones</h2>
            <ul>
              {atajos.map(({ ruta, titulo }) => (
                <li key={ruta}>
                  <Link to={ruta}>{titulo}</Link>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Tu cuenta</h2>
            <ul>
              <li>
                <Link to="/mi-clave">Cambiar mi clave</Link>
              </li>
            </ul>
          </div>
          {SITIO.emailSoporte && (
            <div>
              <h2>Ayuda</h2>
              <ul>
                <li>
                  <a href={`mailto:${SITIO.emailSoporte}`}>{SITIO.emailSoporte}</a>
                </li>
              </ul>
            </div>
          )}
        </div>

        <div className="pie-legal">
          <span>© {ANIO} Ori</span>
          <span>Versión {SITIO.version}</span>
        </div>
      </div>
    </footer>
  )
}
