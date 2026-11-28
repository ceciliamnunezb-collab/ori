// Marco de las pantallas sin sesión (ingresar, recuperar y restablecer clave).
// Composición editorial: titular en serif a la izquierda, formulario a la derecha,
// y una franja oscura al pie.
import type { ReactNode } from 'react'
import { Logotipo } from './Logotipo'
import { Ornamento } from './Ornamentos'

const ANIO = new Date().getFullYear()

export function PantallaAcceso({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <div className="acceso">
      <header className="acceso-cabecera">
        <Logotipo tamano={34} />
      </header>

      <div className="acceso-cuerpo">
        <section>
          <p className="rotulo">Turnos · Clientes · Cobros</p>
          <p className="acceso-titular">
            La agenda,
            <br />
            <em>en orden.</em>
          </p>
          <Ornamento />
          <p className="acceso-bajada">
            Ori acompaña a salones, estéticas y consultorios en lo de todos los días: quién
            viene, a qué hora y qué falta cobrar.
          </p>
        </section>

        <main className="acceso-panel">
          <h1 className="titulo-seccion">{titulo}</h1>
          {children}
        </main>
      </div>

      <footer className="acceso-pie">
        <span>Ori · Turnos para negocios que trabajan con agenda</span>
        <span>© {ANIO}</span>
      </footer>
    </div>
  )
}
