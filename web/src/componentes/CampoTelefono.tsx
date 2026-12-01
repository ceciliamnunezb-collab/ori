// Campo de WhatsApp / teléfono con el +54 de Argentina puesto: se escribe
// la característica y el número (ej.: 341 555 1234 o 11 4567 8542).
import { useId, type InputHTMLAttributes } from 'react'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  etiqueta: string
  ayuda?: string
}

export function CampoTelefono({ etiqueta, ayuda, ...input }: Props) {
  const id = useId()
  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="campo-telefono">
        <span className="campo-telefono-pais" aria-hidden="true">
          +54
        </span>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          placeholder="341 555 1234"
          aria-describedby={ayuda ? `${id}-ayuda` : undefined}
          {...input}
          value={sinPais(String(input.value ?? ''))}
        />
      </div>
      {ayuda && (
        <span id={`${id}-ayuda`} className="ayuda">
          {ayuda}
        </span>
      )}
    </div>
  )
}

// Si el número ya viene guardado con el país (+549...), se muestra sin él
function sinPais(valor: string) {
  return valor.replace(/^\+?54\s?9?\s?(?=\d)/, '')
}
