// Pie de página "revelado": queda fijo al fondo, detrás del contenido.
// La página es una hoja que se apoya encima; al terminar el scroll, la hoja
// sube y descubre el pie: una imagen a pantalla casi completa con el logo
// al centro y, abajo, una línea con los accesos de la cuenta. No repite el
// menú (para eso está "Menú").
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { SITIO } from '../sitio'
import { Logotipo } from './Logotipo'
import { Ornamento } from './Ornamentos'

const ANIO = new Date().getFullYear()

export function PieRevelado() {
  const { cerrarSesion } = useSesion()
  const navegar = useNavigate()
  const pie = useRef<HTMLElement>(null)
  const [sinImagen, setSinImagen] = useState(false)

  // La hoja deja abajo un hueco del alto del pie, para que se vea al final
  useEffect(() => {
    const elemento = pie.current
    if (!elemento) return
    const medir = () => document.documentElement.style.setProperty('--alto-pie', `${elemento.offsetHeight}px`)
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    return () => observador.disconnect()
  }, [])

  function salir() {
    cerrarSesion()
    navegar('/ingresar', { replace: true })
  }

  return (
    <footer ref={pie} className="pie-revelado">
      {SITIO.videoPie ? (
        <video className="pie-fondo" src={SITIO.videoPie} autoPlay muted loop playsInline aria-hidden="true" />
      ) : SITIO.imagenPie && !sinImagen ? (
        // Si la imagen no está en web/public/pie/, el pie queda en tinta
        <img className="pie-fondo" src={SITIO.imagenPie} alt="" onError={() => setSinImagen(true)} />
      ) : null}
      <div className="pie-velo" aria-hidden="true" />

      <div className="pie-contenido">
        <div className="pie-marca">
          <Logotipo tamano={88} negativo />
          <Ornamento alineado="centro" />
          <p>{SITIO.descripcion}</p>
        </div>

        <div className="pie-base">
          <ul>
            <li>
              <Link to="/mi-clave">Cambiar mi clave</Link>
            </li>
            <li>
              <button type="button" onClick={salir}>
                Salir
              </button>
            </li>
          </ul>
          {SITIO.emailSoporte && (
            <ul>
              <li>
                <a href={`mailto:${SITIO.emailSoporte}`}>Ayuda: {SITIO.emailSoporte}</a>
              </li>
            </ul>
          )}
          <p className="pie-legal">
            © {ANIO} Ori · Versión {SITIO.version}
          </p>
        </div>
      </div>
    </footer>
  )
}
