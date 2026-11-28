// Secciones que todavía no tienen pantalla: el menú y los permisos ya funcionan.
import { Ornamento } from '../componentes/Ornamentos'

export function Proximamente({ titulo }: { titulo: string }) {
  return (
    <section className="pagina">
      <p className="rotulo">En construcción</p>
      <h1 className="titular">{titulo}</h1>
      <Ornamento />
      <p className="texto-serif">
        Esta sección todavía no está lista. Ya tenés el permiso para usarla cuando lo esté.
      </p>
    </section>
  )
}
