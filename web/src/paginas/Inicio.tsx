// Inicio: saludo según la hora, el índice de secciones como lista editorial
// y, en una franja aparte, los permisos con los que cuenta el usuario.
import { useState } from 'react'
import { Link } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { MENU } from '../menu'
import { Flecha, Ornamento } from '../componentes/Ornamentos'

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

      <section className="franja franja-arena">
        <h2 className="titulo-seccion">Tu acceso</h2>
        <p className="franja-texto">
          Estos son los permisos que te dan tus grupos y los que tenés asignados en forma directa.
        </p>
        <ul className="permisos">
          {usuario?.permisos.map((p) => (
            <li key={p}>{p}</li>
          ))}
        </ul>
      </section>
    </>
  )
}
