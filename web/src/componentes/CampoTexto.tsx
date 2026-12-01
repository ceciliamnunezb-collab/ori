// Campo de texto largo (varias líneas), con el mismo estilo que Campo.
import { useId, type TextareaHTMLAttributes } from 'react'

interface Props extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  etiqueta: string
  ayuda?: string
}

export function CampoTexto({ etiqueta, ayuda, rows = 3, ...area }: Props) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <textarea id={id} rows={rows} aria-describedby={ayuda ? `${id}-ayuda` : undefined} {...area} />
      {ayuda && (
        <span id={`${id}-ayuda`} className="ayuda">
          {ayuda}
        </span>
      )}
    </div>
  )
}
