import { useState, type FormEvent } from 'react'
import { api, ErrorApi } from '../api/cliente'
import { Campo } from '../componentes/Campo'
import { AvisoError, AvisoOk } from '../componentes/Avisos'
import { Flecha, Ornamento } from '../componentes/Ornamentos'

export function CambiarClave() {
  const [actual, setActual] = useState('')
  const [nueva, setNueva] = useState('')
  const [repetida, setRepetida] = useState('')
  const [errores, setErrores] = useState<string[]>([])
  const [listo, setListo] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setListo(false)
    if (nueva !== repetida) {
      setErrores(['Las dos claves nuevas no coinciden.'])
      return
    }
    setEnviando(true)
    setErrores([])
    try {
      await api('/auth/cambiar-clave', {
        metodo: 'POST',
        cuerpo: { claveActual: actual, claveNueva: nueva },
      })
      setListo(true)
      setActual('')
      setNueva('')
      setRepetida('')
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo cambiar la clave.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <section className="pagina pagina-angosta">
      <p className="rotulo">Tu cuenta</p>
      <h1 className="titular">Cambiar mi clave</h1>
      <Ornamento />
      <form onSubmit={enviar} className="formulario">
        {listo && (
          <AvisoOk>
            <p>Tu clave quedó cambiada.</p>
          </AvisoOk>
        )}
        <AvisoError errores={errores} />
        <Campo
          etiqueta="Clave actual"
          type="password"
          autoComplete="current-password"
          required
          value={actual}
          onChange={(e) => setActual(e.target.value)}
        />
        <Campo
          etiqueta="Clave nueva"
          type="password"
          autoComplete="new-password"
          ayuda="Al menos 8 caracteres, con una letra y un número."
          required
          value={nueva}
          onChange={(e) => setNueva(e.target.value)}
        />
        <Campo
          etiqueta="Repetí la clave nueva"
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
    </section>
  )
}
