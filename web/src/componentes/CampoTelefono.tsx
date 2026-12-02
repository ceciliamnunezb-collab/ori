// Campo de WhatsApp / teléfono. El país arranca en Argentina (+54) y se
// puede cambiar; con "Otro" se escribe el código a mano.
// Devuelve el número listo para la API: sin "+" si es de Argentina (la API
// le agrega el +549) y con "+código" si es de otro país.
import { useId, useState, type InputHTMLAttributes } from 'react'
import { OTRO_PAIS, PAISES, paisDe } from '../api/telefono'

interface Props extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type' | 'value' | 'onChange'> {
  etiqueta: string
  ayuda?: string
  value: string
  alCambiar: (valor: string) => void
}

export function CampoTelefono({ etiqueta, ayuda, value, alCambiar, ...input }: Props) {
  const id = useId()
  const detectado = paisDe(value)
  const [elegido, setElegido] = useState(detectado)
  // Si llega un número guardado de otro país (al editar), manda ese país
  const pais = value.trim().startsWith('+') ? detectado : elegido

  const armar = (p: string, numero: string) => {
    const limpio = numero.replace(/^\+/, '')
    if (p === '54') return limpio
    if (p === OTRO_PAIS) return limpio ? `+${limpio}` : ''
    return limpio ? `+${p} ${limpio}` : ''
  }

  return (
    <div className="campo">
      <label htmlFor={id}>{etiqueta}</label>
      <div className="campo-telefono">
        <select
          className="campo-telefono-pais"
          aria-label="País"
          value={pais}
          disabled={input.disabled}
          onChange={(e) => {
            setElegido(e.target.value)
            alCambiar(armar(e.target.value, numeroSinPais(value, pais)))
          }}
        >
          {PAISES.map((p) => (
            <option key={p.codigo} value={p.codigo} title={p.nombre}>
              {p.bandera} +{p.codigo}
            </option>
          ))}
          <option value={OTRO_PAIS}>Otro +</option>
        </select>
        <input
          id={id}
          type="tel"
          inputMode="tel"
          placeholder={pais === '54' ? '341 555 1234' : pais === OTRO_PAIS ? 'código y número' : 'número'}
          aria-describedby={ayuda ? `${id}-ayuda` : undefined}
          {...input}
          value={numeroSinPais(value, pais)}
          onChange={(e) => alCambiar(armar(pais, e.target.value))}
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

// Lo que se ve en el campo: el número sin el código de país
function numeroSinPais(valor: string, pais: string) {
  if (pais === '54') return valor.replace(/^\+?54\s?9?\s?(?=\d)/, '')
  if (pais === OTRO_PAIS) return valor.replace(/^\+/, '')
  return valor.replace(new RegExp(`^\\+${pais}\\s?`), '')
}
