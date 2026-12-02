// Campo de clave con el ojito para verla mientras se escribe
import { useId, useState, type InputHTMLAttributes } from 'react'
import { Eye, EyeOff } from 'lucide-react'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  etiqueta: string
  ayuda?: string
}

export function CampoClave({ etiqueta, ayuda, ...input }: Props) {
  const id = useId()
  const [visible, setVisible] = useState(false)
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="campo-clave">
        <input id={id} type={visible ? 'text' : 'password'} aria-describedby={ayuda ? `${id}-ayuda` : undefined} {...input} />
        <button
          type="button"
          className="campo-clave-ojo"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Ocultar la clave' : 'Mostrar la clave'}
          aria-pressed={visible}
        >
          {visible ? <EyeOff size={20} strokeWidth={1.5} aria-hidden /> : <Eye size={20} strokeWidth={1.5} aria-hidden />}
        </button>
      </div>
      {ayuda && (
        <span id={`${id}-ayuda`} className="ayuda">
          {ayuda}
        </span>
      )}
    </div>
  )
}
