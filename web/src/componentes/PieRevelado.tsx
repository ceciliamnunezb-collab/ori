// Pie de página "revelado": queda fijo al fondo, detrás del contenido.
// La página es una hoja que se apoya encima; al terminar el scroll, la hoja
// sube y descubre el pie: una imagen que ocupa toda la pantalla debajo del
// encabezado, con el logo al centro y la leyenda de la versión. No tiene
// opciones: para eso está "Menú".
import { useEffect, useRef, useState } from 'react'
import { SITIO } from '../sitio'
import { Logotipo } from './Logotipo'
import { Ornamento } from './Ornamentos'

const ANIO = new Date().getFullYear()

export function PieRevelado() {
  const pie = useRef<HTMLElement>(null)
  const [sinImagen, setSinImagen] = useState(false)

  // La hoja deja abajo un hueco del alto del pie, para que se vea al final.
  // El pie mide lo que queda de pantalla debajo del encabezado, así al
  // terminar el scroll no se ve nada de la hoja.
  useEffect(() => {
    const elemento = pie.current
    const encabezado = document.querySelector<HTMLElement>('.encabezado')
    if (!elemento) return
    const raiz = document.documentElement.style
    const medir = () => {
      // Sin encabezado (portal de reservas) el pie ocupa toda la pantalla
      raiz.setProperty('--alto-encabezado', `${encabezado?.offsetHeight ?? 0}px`)
      raiz.setProperty('--alto-pie', `${elemento.offsetHeight}px`)
    }
    medir()
    const observador = new ResizeObserver(medir)
    observador.observe(elemento)
    if (encabezado) observador.observe(encabezado)
    return () => observador.disconnect()
  }, [])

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

        <p className="pie-legal">
          © {ANIO} Ori · Versión {SITIO.version}
        </p>
      </div>
    </footer>
  )
}
