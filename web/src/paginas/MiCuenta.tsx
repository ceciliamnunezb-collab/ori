// Mi cuenta: cómo quiere que la app lo salude y el cambio de clave.
import { useState, type FormEvent } from 'react'
import { api, ErrorApi } from '../api/cliente'
import { useSesion } from '../sesion/contexto'
import { Campo } from '../componentes/Campo'
import { AvisoError, AvisoOk } from '../componentes/Avisos'
import { Flecha, Ornamento } from '../componentes/Ornamentos'

export function MiCuenta() {
  return (
    <section className="pagina pagina-angosta">
      <p className="rotulo">Tu cuenta</p>
      <h1 className="titular">Mi cuenta</h1>
      <Ornamento />
      <ComoTeLlamamos />
      <CambiarClave />
    </section>
  )
}

// Como el "¿Cómo querés que te llamemos?" de otras apps: cada uno elige
// el nombre con el que lo saluda el inicio. Vacío: el primer nombre.
function ComoTeLlamamos() {
  const { usuario, actualizarUsuario } = useSesion()
  const [valor, setValor] = useState(usuario?.comoLlamarte ?? '')
  const [errores, setErrores] = useState<string[]>([])
  const [listo, setListo] = useState(false)
  const [enviando, setEnviando] = useState(false)

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setListo(false)
    setEnviando(true)
    setErrores([])
    try {
      const r = await api<{ comoLlamarte: string | null }>('/auth/como-llamarte', {
        metodo: 'PUT',
        cuerpo: { comoLlamarte: valor },
      })
      actualizarUsuario({
        comoLlamarte: r.comoLlamarte,
        nombreParaSaludar: r.comoLlamarte ?? usuario?.nombre.split(' ')[0] ?? '',
      })
      setValor(r.comoLlamarte ?? '')
      setListo(true)
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo guardar.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <form onSubmit={enviar} className="formulario">
      <h2 className="titulo-seccion">Cómo te llamamos</h2>
      {listo && (
        <AvisoOk>
          <p>Listo, te vamos a saludar como {valor || usuario?.nombre.split(' ')[0]}.</p>
        </AvisoOk>
      )}
      <AvisoError errores={errores} />
      <Campo
        etiqueta="¿Cómo querés que te llamemos?"
        placeholder={usuario?.nombre.split(' ')[0]}
        ayuda="Es el nombre con el que te saluda Ori. Si lo dejás vacío, usamos tu nombre."
        maxLength={30}
        value={valor}
        onChange={(e) => setValor(e.target.value)}
      />
      <button className="boton boton-secundario" disabled={enviando}>
        {enviando ? 'Guardando…' : 'Guardar'}
        {!enviando && <Flecha />}
      </button>
    </form>
  )
}

function CambiarClave() {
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
    <form onSubmit={enviar} className="formulario formulario-separado">
      <h2 className="titulo-seccion">Cambiar mi clave</h2>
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
  )
}
