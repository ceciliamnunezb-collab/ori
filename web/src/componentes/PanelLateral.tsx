// Panel que entra desde la derecha, de alto completo, para formularios cortos
// (nuevo turno, registrar cobro). Mismo lenguaje que el menú, pero claro.
// Se monta en <body> para quedar por encima del encabezado.
import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { Ornamento } from './Ornamentos'

interface Props {
  rotulo?: string
  titulo: string
  /** false: el contenido pone sus propios títulos (la campanita) */
  conTitulo?: boolean
  onCerrar: () => void
  children: ReactNode
}

export function PanelLateral({ rotulo, titulo, conTitulo = true, onCerrar, children }: Props) {
  const panel = useRef<HTMLDivElement>(null)

  // Escape cierra; al abrir, el foco va al primer campo
  useEffect(() => {
    panel.current?.querySelector<HTMLElement>('input, select, textarea, button:not(.panel-cerrar)')?.focus()
    const alTeclear = (e: KeyboardEvent) => e.key === 'Escape' && onCerrar()
    document.addEventListener('keydown', alTeclear)
    return () => document.removeEventListener('keydown', alTeclear)
  }, [onCerrar])

  return createPortal(
    <>
      <div className="menu-fondo" onClick={onCerrar} aria-hidden="true" />
      <div ref={panel} className="panel-lateral" role="dialog" aria-modal="true" aria-label={titulo}>
        <button type="button" className="panel-cerrar" onClick={onCerrar}>
          Cerrar <span aria-hidden="true">✕</span>
        </button>
        {conTitulo && (
          <>
            {rotulo && <p className="rotulo">{rotulo}</p>}
            <h2 className="panel-titulo">{titulo}</h2>
            <Ornamento />
          </>
        )}
        {children}
      </div>
    </>,
    document.body,
  )
}
