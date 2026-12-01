// Inicio: saludo según la hora, el índice de secciones como lista editorial
// y, en una franja aparte, el logo del negocio.
import { useState } from 'react'
import { Link } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { MENU } from '../menu'
import { Flecha, Ornamento } from '../componentes/Ornamentos'
import { SITIO } from '../sitio'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function saludo(hora: number) {
  if (hora < 13) return 'Buen día'
  if (hora < 20) return 'Buenas tardes'
  return 'Buenas noches'
}

export function Inicio() {
  const { usuario, tienePermiso } = useSesion()
  const [ahora] = useState(() => new Date())
  const [sinLogo, setSinLogo] = useState(!SITIO.logoNegocio)
  const secciones = MENU.filter((o) => o.ruta !== '/' && (!o.permiso || tienePermiso(o.permiso)))

  return (
    <>
      <section className="pagina">
        <p className="rotulo">
          {DIAS[ahora.getDay()]} {ahora.getDate()} de {MESES[ahora.getMonth()]}
        </p>
        <h1 className="titular">
          {saludo(ahora.getHours())},<br />
          <em>{usuario?.nombre.split(' ')[0]}.</em>
        </h1>
        <Ornamento />

        <ul className="indice">
          {secciones.map(({ ruta, titulo, descripcion }) => (
            <li key={ruta}>
              <Link to={ruta}>
                <span className="indice-titulo">{titulo}</span>
                <span className="indice-descripcion">{descripcion}</span>
                <Flecha />
              </Link>
            </li>
          ))}
        </ul>
      </section>

      {!sinLogo && (
        // Si el archivo no está en web/public/negocio/, la franja no aparece
        <section className="franja franja-arena franja-logo">
          <img src={SITIO.logoNegocio} alt="Logo del negocio" onError={() => setSinLogo(true)} />
        </section>
      )}
    </>
  )
}
