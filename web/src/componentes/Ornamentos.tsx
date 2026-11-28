// Detalles gráficos de Ori, tomados del logo: el anillo y el punto ámbar
// ("la hora marcada").

// —○  : se agrega al final del texto de un botón o enlace de acción.
// Al pasar el mouse, la línea se estira y el anillo se rellena de ámbar.
export function Flecha() {
  return (
    <svg className="flecha" width="30" height="12" viewBox="0 0 30 12" aria-hidden="true">
      <line className="flecha-linea" x1="0" y1="6" x2="20" y2="6" stroke="currentColor" strokeWidth="1" />
      <circle className="flecha-anillo" cx="25" cy="6" r="4" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

// ——○——  : separador entre bloques, con el anillo al centro
export function Ornamento({ alineado = 'izquierda' }: { alineado?: 'izquierda' | 'centro' }) {
  return (
    <div className={`ornamento ornamento-${alineado}`} aria-hidden="true">
      <span />
      <svg width="12" height="12" viewBox="0 0 12 12">
        <circle cx="6" cy="6" r="4.5" fill="none" stroke="currentColor" strokeWidth="1" />
        <circle cx="6" cy="6" r="1.6" fill="currentColor" />
      </svg>
      <span />
    </div>
  )
}
