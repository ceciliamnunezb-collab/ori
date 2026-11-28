import { useId, type InputHTMLAttributes } from 'react'

interface Props extends InputHTMLAttributes<HTMLInputElement> {
  etiqueta: string
  ayuda?: string
}

export function Campo({ etiqueta, ayuda, ...input }: Props) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <input id={id} aria-describedby={ayuda ? `${id}-ayuda` : undefined} {...input} />
      {ayuda && (
        <span id={`${id}-ayuda`} className="ayuda">
          {ayuda}
        </span>
      )}
    </div>
  )
}
