// Se llega desde el enlace del mail: /restablecer-clave?token=...
import { useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api, ErrorApi } from '../api/cliente'
import { PantallaAcceso } from '../componentes/PantallaAcceso'
import { Flecha } from '../componentes/Ornamentos'
import { Campo } from '../componentes/Campo'
import { AvisoError, AvisoOk } from '../componentes/Avisos'

export function RestablecerClave() {
  const [parametros] = useSearchParams()
  const token = parametros.get('token') ?? ''
  const [clave, setClave] = useState('')
  const [repetida, setRepetida] = useState('')
  const [errores, setErrores] = useState<string[]>([])
  const [listo, setListo] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    if (clave !== repetida) {
      setErrores(['Las dos claves no coinciden.'])
      return
    }
    setEnviando(true)
    setErrores([])
    try {
      await api('/auth/restablecer-clave', { metodo: 'POST', cuerpo: { token, claveNueva: clave } })
      setListo(true)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo guardar la clave.'])
    } finally {
      setEnviando(false)
    }
  }

  if (!token) {
    return (
      <PantallaAcceso titulo="Enlace incompleto">
        <AvisoError errores={['Al enlace le falta el código. Abrilo de nuevo desde el mail o pedí uno nuevo.']} />
        <Link to="/recuperar-clave">Pedir un enlace nuevo</Link>
      </PantallaAcceso>
    )
  }

  return (
    <PantallaAcceso titulo="Elegí una clave nueva">
      {listo ? (
        <>
          <AvisoOk>
            <p>Listo, tu clave quedó cambiada. Ya podés ingresar con la nueva.</p>
          </AvisoOk>
          <Link to="/ingresar">Ingresar</Link>
        </>
      ) : (
        <>
          <form onSubmit={enviar}>
            <AvisoError errores={errores} />
            <Campo
              etiqueta="Clave nueva"
              type="password"
              autoComplete="new-password"
              ayuda="Al menos 8 caracteres, con una letra y un número."
              required
              value={clave}
              onChange={(e) => setClave(e.target.value)}
            />
            <Campo
              etiqueta="Repetí la clave"
              type="password"
              autoComplete="new-password"
              required
              value={repetida}
              onChange={(e) => setRepetida(e.target.value)}
            />
            <button className="boton boton-principal" disabled={enviando}>
              {enviando ? 'Guardando…' : 'Guardar clave'}
          {!enviando && <Flecha />}
            </button>
          </form>
          <Link to="/recuperar-clave">Pedir un enlace nuevo</Link>
        </>
      )}
    </PantallaAcceso>
  )
}
