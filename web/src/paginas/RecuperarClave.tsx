import { useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { api, ErrorApi } from '../api/cliente'
import { PantallaAcceso } from '../componentes/PantallaAcceso'
import { Flecha } from '../componentes/Ornamentos'
import { Campo } from '../componentes/Campo'
import { AvisoError, AvisoOk } from '../componentes/Avisos'

export function RecuperarClave() {
  const [email, setEmail] = useState('')
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErrores([])
    try {
      const r = await api<{ mensaje: string }>('/auth/recuperar-clave', {
        metodo: 'POST',
        cuerpo: { email },
      })
      setMensaje(r.mensaje)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo enviar el pedido.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PantallaAcceso titulo="Recuperá tu clave">
      {mensaje ? (
        <AvisoOk>
          <p>{mensaje}</p>
          <p>Revisá tu correo: el enlace vence en 30 minutos.</p>
        </AvisoOk>
      ) : (
        <form onSubmit={enviar}>
          <p>Escribí el email con el que ingresás y te mandamos un enlace para elegir una clave nueva.</p>
          <AvisoError errores={errores} />
          <Campo
            etiqueta="Email"
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button className="boton boton-principal" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar enlace'}
          {!enviando && <Flecha />}
          </button>
        </form>
      )}
      <Link to="/ingresar">Volver a ingresar</Link>
    </PantallaAcceso>
  )
}
