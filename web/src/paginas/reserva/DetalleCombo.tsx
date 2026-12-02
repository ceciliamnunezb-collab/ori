// Detalle de un combo en el portal: cada servicio que incluye, con su
// descripción si la tiene.
import { PanelLateral } from '../../componentes/PanelLateral'
import { duracion, precioPublico, type ServicioPublico } from './servicioPublico'

export function DetalleCombo({ combo, onCerrar }: { combo: ServicioPublico; onCerrar: () => void }) {
  return (
    <PanelLateral rotulo="Combo" titulo={combo.nombre} onCerrar={onCerrar}>
      {combo.descripcion && <p className="detalle-combo-intro">{combo.descripcion}</p>}
      <p className="resumen">
        {duracion(combo.duracionMin)} · {precioPublico(combo)}
        {combo.vigenteHasta && ` · hasta el ${combo.vigenteHasta.slice(8, 10)}/${combo.vigenteHasta.slice(5, 7)}`}
      </p>
      <p className="campo-rotulo">Incluye</p>
      <ol className="detalle-combo">
        {combo.incluye.map((s) => (
          <li key={s.nombre}>
            <span className="detalle-combo-nombre">{s.nombre}</span>
            {s.descripcion && <span className="detalle-combo-texto">{s.descripcion}</span>}
          </li>
        ))}
      </ol>
      <button type="button" className="boton boton-principal" onClick={onCerrar}>
        Listo
      </button>
    </PanelLateral>
  )
}
