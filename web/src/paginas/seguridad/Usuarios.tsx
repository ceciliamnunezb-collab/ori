// ABM de usuarios: quién entra a Ori y con qué grupos.
// Alta, modificación, baja lógica (se conserva el historial), desbloqueo
// y reseteo de clave por mail.
import { useEffect, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { ErrorApi } from '../../api/cliente'
import * as seg from '../../api/seguridad'
import type { Grupo, UsuarioAbm } from '../../api/seguridad'
import { useSesion } from '../../sesion/contexto'
import { Campo } from '../../componentes/Campo'
import { CampoClave } from '../../componentes/CampoClave'
import { AvisoError, AvisoOk } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { PanelLateral } from '../../componentes/PanelLateral'

type Filtro = 'todos' | 'activos' | 'bloqueados' | 'baja'

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

function estado(u: UsuarioAbm) {
  if (!u.activo) return { texto: 'Dado de baja', clase: 'estado-cancelado' }
  if (u.bloqueado) return { texto: 'Bloqueado', clase: 'estado-pendiente' }
  return { texto: 'Activo', clase: 'estado-confirmado' }
}

export function Usuarios() {
  const { tienePermiso } = useSesion()
  const veGrupos = tienePermiso('GRP_VER')
  const [lista, setLista] = useState<UsuarioAbm[]>([])
  const [todosLosGrupos, setGrupos] = useState<Grupo[]>([])
  const [errores, setErrores] = useState<string[]>([])
  const [filtro, setFiltro] = useState<Filtro>('activos')
  const [editando, setEditando] = useState<string | 'nuevo' | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    // La lista de grupos solo hace falta para elegirlos (y pide su propio permiso)
    Promise.all([seg.usuarios(), veGrupos ? seg.grupos() : Promise.resolve([])])
      .then(([u, g]) => {
        setLista(u)
        setGrupos(g)
      })
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer los usuarios.')))
  }, [version, veGrupos])

  const recargar = () => setVersion((v) => v + 1)
  const filtrados = lista.filter(
    (u) =>
      filtro === 'todos' ||
      (filtro === 'activos' && u.activo) ||
      (filtro === 'bloqueados' && u.activo && u.bloqueado) ||
      (filtro === 'baja' && !u.activo),
  )

  const columnas: Columna<UsuarioAbm>[] = [
    {
      titulo: 'Nombre',
      orden: (u) => u.nombre,
      celda: (u) => (
        <>
          <span className="grilla-principal">{u.nombre}</span>
          <small className="grilla-secundario">{u.email}</small>
        </>
      ),
    },
    {
      titulo: 'Grupos',
      orden: (u) => u.grupos.map((g) => g.nombre).join(', '),
      celda: (u) => u.grupos.map((g) => g.nombre).join(', ') || '—',
    },
    {
      titulo: 'Estado',
      orden: (u) => estado(u).texto,
      celda: (u) => <span className={`etiqueta ${estado(u).clase}`}>{estado(u).texto}</span>,
    },
  ]

  const usuarioEditado = lista.find((u) => u.id === editando)

  return (
    <section className="pagina">
      <p className="rotulo">Seguridad</p>
      <div className="cabecera-abm">
        <h1 className="titular">Usuarios</h1>
        {tienePermiso('USR_CREAR') && (
          <button className="boton boton-principal" onClick={() => setEditando('nuevo')}>
            Nuevo usuario
            <Flecha />
          </button>
        )}
      </div>
      <Ornamento />
      <AvisoError errores={errores} />

      <Grilla
        filas={filtrados}
        columnas={columnas}
        clave={(u) => u.id}
        textoBusqueda={(u) => `${u.nombre} ${u.email} ${u.grupos.map((g) => g.nombre).join(' ')}`}
        sustantivo={['usuario', 'usuarios']}
        filtros={
          <div className="campo">
            <label htmlFor="filtro-usuarios">Mostrar</label>
            <select id="filtro-usuarios" value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)}>
              <option value="activos">Activos</option>
              <option value="bloqueados">Bloqueados</option>
              <option value="baja">Dados de baja</option>
              <option value="todos">Todos</option>
            </select>
          </div>
        }
        acciones={(u) => (
          <button className="enlace" onClick={() => setEditando(u.id)}>
            {tienePermiso(['USR_MODIFICAR', 'USR_ASIGNAR_GRUPOS']) ? 'Editar' : 'Ver'}
          </button>
        )}
      />

      {editando === 'nuevo' && (
        <NuevoUsuario
          grupos={todosLosGrupos}
          onCerrar={() => setEditando(null)}
          onCreado={() => {
            setEditando(null)
            recargar()
          }}
        />
      )}
      {usuarioEditado && (
        <EditarUsuario
          key={usuarioEditado.id}
          usuario={usuarioEditado}
          grupos={todosLosGrupos}
          onCerrar={() => setEditando(null)}
          onCambio={recargar}
        />
      )}
    </section>
  )
}

function SelectorGrupos({ grupos, elegidos, onCambiar }: { grupos: Grupo[]; elegidos: string[]; onCambiar: (ids: string[]) => void }) {
  return (
    <fieldset className="opciones">
      <legend className="campo-rotulo">Grupos</legend>
      {grupos.map((g) => (
        <label key={g.id} className="opcion">
          <input
            type="checkbox"
            checked={elegidos.includes(g.id)}
            onChange={() => onCambiar(elegidos.includes(g.id) ? elegidos.filter((x) => x !== g.id) : [...elegidos, g.id])}
          />
          <span className="opcion-nombre">{g.nombre}</span>
          <span className="opcion-detalle">{g.descripcion}</span>
        </label>
      ))}
    </fieldset>
  )
}

function NuevoUsuario({ grupos, onCerrar, onCreado }: { grupos: Grupo[]; onCerrar: () => void; onCreado: () => void }) {
  const [nombre, setNombre] = useState('')
  const [email, setEmail] = useState('')
  const [clave, setClave] = useState('')
  const [grupoIds, setGrupoIds] = useState<string[]>([])
  const [errores, setErrores] = useState<string[]>([])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErrores([])
    try {
      await seg.crearUsuario({ nombre, email, clave, grupoIds })
      onCreado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo crear el usuario.'))
    }
  }

  return (
    <PanelLateral rotulo="Usuarios" titulo="Nuevo usuario" onCerrar={onCerrar}>
      <form onSubmit={enviar} className="formulario">
        <AvisoError errores={errores} />
        <Campo etiqueta="Nombre" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <Campo etiqueta="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        <CampoClave
          etiqueta="Clave inicial"
          autoComplete="new-password"
          required
          ayuda="Al menos 8 caracteres, con una letra y un número. La persona la puede cambiar después."
          value={clave}
          onChange={(e) => setClave(e.target.value)}
        />
        <SelectorGrupos grupos={grupos} elegidos={grupoIds} onCambiar={setGrupoIds} />
        <button className="boton boton-principal">
          Crear usuario
          <Flecha />
        </button>
      </form>
    </PanelLateral>
  )
}

function EditarUsuario({
  usuario,
  grupos,
  onCerrar,
  onCambio,
}: {
  usuario: UsuarioAbm
  grupos: Grupo[]
  onCerrar: () => void
  onCambio: () => void
}) {
  const { usuario: yo, tienePermiso } = useSesion()
  const [nombre, setNombre] = useState(usuario.nombre)
  const [email, setEmail] = useState(usuario.email)
  const [grupoIds, setGrupoIds] = useState(usuario.grupos.map((g) => g.id))
  const [errores, setErrores] = useState<string[]>([])
  const [ok, setOk] = useState('')
  const soyYo = yo?.id === usuario.id
  // Sección donde se tocó el botón: el resultado se muestra al lado de ese botón
  const [seccion, setSeccion] = useState<'datos' | 'grupos' | 'acceso'>('datos')
  const avisos = (donde: typeof seccion) =>
    seccion === donde && (
      <>
        <AvisoError errores={errores} />
        {ok && <AvisoOk>{ok}</AvisoOk>}
      </>
    )

  async function ejecutar(accion: () => Promise<unknown>, exito: string, donde: typeof seccion) {
    setSeccion(donde)
    setErrores([])
    setOk('')
    try {
      const r = await accion()
      setOk((r as { mensaje?: string })?.mensaje ?? exito)
      onCambio()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  return (
    <PanelLateral rotulo="Usuarios" titulo={usuario.nombre} onCerrar={onCerrar}>
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault()
          void ejecutar(() => seg.modificarUsuario(usuario.id, { nombre, email }), 'Los datos quedaron guardados.', 'datos')
        }}
      >
        <fieldset className="campos-bloque" disabled={!tienePermiso('USR_MODIFICAR')}>
          <Campo etiqueta="Nombre" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <Campo etiqueta="Email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
        </fieldset>
        {avisos('datos')}
        {tienePermiso('USR_MODIFICAR') && (
          <button className="boton boton-secundario">
            Guardar datos
            <Flecha />
          </button>
        )}
      </form>

      {tienePermiso('USR_ASIGNAR_GRUPOS') ? (
        <form
          className="formulario panel-seccion"
          onSubmit={(e) => {
            e.preventDefault()
            void ejecutar(() => seg.gruposDeUsuario(usuario.id, grupoIds), 'Los grupos quedaron guardados.', 'grupos')
          }}
        >
          <SelectorGrupos grupos={grupos} elegidos={grupoIds} onCambiar={setGrupoIds} />
          {avisos('grupos')}
          <button className="boton boton-secundario">
            Guardar grupos
            <Flecha />
          </button>
        </form>
      ) : (
        <div className="panel-seccion">
          <p className="campo-rotulo">Grupos</p>
          <p>{usuario.grupos.map((g) => g.nombre).join(', ') || '—'}</p>
        </div>
      )}

      {tienePermiso(['AUD_INGRESOS', 'USR_RESETEAR_CLAVE', 'USR_DESBLOQUEAR', 'USR_BAJA', 'USR_REACTIVAR']) && (
        <div className="panel-seccion acciones-usuario">
          <p className="campo-rotulo">Acceso</p>
          {avisos('acceso')}
          {tienePermiso('AUD_INGRESOS') && (
            <Link className="enlace" to={`/auditoria?vista=sesiones&usuario=${usuario.id}`}>
              Ver sus sesiones
            </Link>
          )}
          {usuario.activo && tienePermiso('USR_RESETEAR_CLAVE') && (
            <button className="enlace" onClick={() => void ejecutar(() => seg.resetearClave(usuario.id), '', 'acceso')}>
              Resetear clave por mail
            </button>
          )}
          {usuario.activo && usuario.bloqueado && tienePermiso('USR_DESBLOQUEAR') && (
            <button className="enlace" onClick={() => void ejecutar(() => seg.desbloquear(usuario.id), 'El usuario quedó desbloqueado.', 'acceso')}>
              Desbloquear
            </button>
          )}
          {!soyYo && tienePermiso(usuario.activo ? 'USR_BAJA' : 'USR_REACTIVAR') && (
            <button
              className="enlace"
              onClick={() =>
                void ejecutar(
                  () => seg.cambiarActivo(usuario.id, !usuario.activo),
                  usuario.activo ? 'El usuario quedó dado de baja.' : 'El usuario quedó dado de alta.',
                  'acceso',
                )
              }
            >
              {usuario.activo ? 'Dar de baja' : 'Dar de alta'}
            </button>
          )}
        </div>
      )}
    </PanelLateral>
  )
}
