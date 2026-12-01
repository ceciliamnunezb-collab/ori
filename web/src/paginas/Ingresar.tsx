import { useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useSesion } from '../sesion/contexto'
import { ErrorApi } from '../api/cliente'
import { PantallaAcceso } from '../componentes/PantallaAcceso'
import { Flecha } from '../componentes/Ornamentos'
import { Campo } from '../componentes/Campo'
import { CampoClave } from '../componentes/CampoClave'
import { AvisoError } from '../componentes/Avisos'

export function Ingresar() {
  const { usuario, iniciarSesion } = useSesion()
  const navegar = useNavigate()
  const destino = (useLocation().state as { desde?: string } | null)?.desde ?? '/'
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [errores, setErrores] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)

  if (usuario) return <Navigate to={destino} replace />

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErrores([])
    try {
      await iniciarSesion(email, clave)
      navegar(destino, { replace: true })
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo ingresar.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PantallaAcceso titulo="Ingresar">
      <form onSubmit={enviar}>
        <AvisoError errores={errores} />
        <Campo
          etiqueta="Email"
          type="email"
          autoComplete="username"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <CampoClave
          etiqueta="Clave"
          autoComplete="current-password"
          required
          value={clave}
          onChange={(e) => setClave(e.target.value)}
        />
        <button className="boton boton-principal" disabled={enviando}>
          {enviando ? 'Ingresando…' : 'Ingresar'}
          {!enviando && <Flecha />}
        </button>
      </form>
      <Link to="/recuperar-clave">¿Olvidaste tu clave?</Link>
    </PantallaAcceso>
  )
}
