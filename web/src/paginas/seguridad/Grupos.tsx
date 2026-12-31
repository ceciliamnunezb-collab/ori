// ABM de grupos: qué puede hacer cada rol del local. Un grupo tiene permisos
// propios y puede incluir otros grupos, de los que hereda sus permisos
// (patrón Composite). El backend rechaza ciclos (RN-33) y que alguien se
// quite a sí mismo la administración de usuarios (RN-35).
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import * as seg from '../../api/seguridad'
import { AREAS, heredados, type Grupo, type Permiso } from '../../api/seguridad'
import { Campo } from '../../componentes/Campo'
import { AvisoError, AvisoOk } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { PanelLateral } from '../../componentes/PanelLateral'
import { useSesion } from '../../sesion/contexto'

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

export function Grupos() {
  const { tienePermiso } = useSesion()
  const [lista, setLista] = useState<Grupo[]>([])
  const [catalogo, setCatalogo] = useState<Permiso[]>([])
  const [errores, setErrores] = useState<string[]>([])
  const [editando, setEditando] = useState<string | 'nuevo' | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    Promise.all([seg.grupos(), seg.permisos()])
      .then(([g, p]) => {
        setLista(g)
        setCatalogo(p)
      })
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer los grupos.')))
  }, [version])

  const recargar = () => setVersion((v) => v + 1)

  const columnas: Columna<Grupo>[] = [
    {
      titulo: 'Grupo',
      orden: (g) => g.nombre,
      celda: (g) => (
        <>
          <span className="grilla-principal">{g.nombre}</span>
          {g.descripcion && <small className="grilla-secundario">{g.descripcion}</small>}
        </>
      ),
    },
    {
      titulo: 'Incluye',
      orden: (g) => g.subgrupos.map((s) => s.nombre).join(', '),
      celda: (g) => g.subgrupos.map((s) => s.nombre).join(', ') || '—',
    },
    {
      titulo: 'Permisos',
      orden: (g) => g.permisos.length + heredados(g.subgrupos.map((s) => s.id), lista).size,
      celda: (g) => {
        const total = new Set([...g.permisos, ...heredados(g.subgrupos.map((s) => s.id), lista).keys()]).size
        return `${total} de ${catalogo.length}`
      },
    },
    { titulo: 'Usuarios', orden: (g) => g.cantidadUsuarios, celda: (g) => g.cantidadUsuarios },
  ]

  const grupoEditado = lista.find((g) => g.id === editando)

  return (
    <section className="pagina">
      <p className="rotulo">Seguridad</p>
      <div className="cabecera-abm">
        <h1 className="titular">
          Grupos <em>y permisos</em>
        </h1>
        {tienePermiso('GRP_CREAR') && (
          <button className="boton boton-principal" onClick={() => setEditando('nuevo')}>
            Nuevo grupo
            <Flecha />
          </button>
        )}
      </div>
      <Ornamento />
      <AvisoError errores={errores} />

      <Grilla
        filas={lista}
        columnas={columnas}
        clave={(g) => g.id}
        textoBusqueda={(g) => `${g.nombre} ${g.descripcion ?? ''}`}
        sustantivo={['grupo', 'grupos']}
        acciones={(g) => (
          <button className="enlace" onClick={() => setEditando(g.id)}>
            {tienePermiso(['GRP_MODIFICAR', 'GRP_ASIGNAR_PERMISOS', 'GRP_ASIGNAR_SUBGRUPOS']) ? 'Editar' : 'Ver'}
          </button>
        )}
      />

      {editando === 'nuevo' && (
        <NuevoGrupo
          onCerrar={() => setEditando(null)}
          onCreado={(id) => {
            setEditando(id) // sigue en el editor para asignarle permisos
            recargar()
          }}
        />
      )}
      {grupoEditado && (
        <EditarGrupo
          key={grupoEditado.id}
          grupo={grupoEditado}
          todos={lista}
          catalogo={catalogo}
          onCerrar={() => setEditando(null)}
          onCambio={recargar}
          onEliminado={() => {
            setEditando(null)
            recargar()
          }}
        />
      )}
    </section>
  )
}

function NuevoGrupo({ onCerrar, onCreado }: { onCerrar: () => void; onCreado: (id: string) => void }) {
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [errores, setErrores] = useState<string[]>([])

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setErrores([])
    try {
      onCreado((await seg.crearGrupo({ nombre, descripcion })).id)
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo crear el grupo.'))
    }
  }

  return (
    <PanelLateral rotulo="Grupos y permisos" titulo="Nuevo grupo" onCerrar={onCerrar}>
      <form onSubmit={enviar} className="formulario">
        <AvisoError errores={errores} />
        <Campo etiqueta="Nombre" placeholder="Por ejemplo: Masajista" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <Campo etiqueta="Descripción" placeholder="Opcional" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        <p className="opcion-detalle">Después de crearlo, elegís sus permisos.</p>
        <button className="boton boton-principal">
          Crear grupo
          <Flecha />
        </button>
      </form>
    </PanelLateral>
  )
}

function EditarGrupo({
  grupo,
  todos,
  catalogo,
  onCerrar,
  onCambio,
  onEliminado,
}: {
  grupo: Grupo
  todos: Grupo[]
  catalogo: Permiso[]
  onCerrar: () => void
  onCambio: () => void
  onEliminado: () => void
}) {
  const { tienePermiso } = useSesion()
  const puedeModificar = tienePermiso('GRP_MODIFICAR')
  const puedePermisos = tienePermiso('GRP_ASIGNAR_PERMISOS')
  const puedeSubgrupos = tienePermiso('GRP_ASIGNAR_SUBGRUPOS')
  const [nombre, setNombre] = useState(grupo.nombre)
  const [descripcion, setDescripcion] = useState(grupo.descripcion ?? '')
  const [incluye, setIncluye] = useState(grupo.subgrupos.map((s) => s.id))
  const [propios, setPropios] = useState(grupo.permisos)
  const [errores, setErrores] = useState<string[]>([])
  const [ok, setOk] = useState('')
  // Sección donde se tocó el botón: el resultado se muestra al lado de ese botón
  const [seccion, setSeccion] = useState<'datos' | 'permisos' | 'eliminar'>('datos')
  const avisos = (donde: typeof seccion) =>
    seccion === donde && (
      <>
        <AvisoError errores={errores} />
        {ok && <AvisoOk>{ok}</AvisoOk>}
      </>
    )

  // Lo que hereda según los grupos tildados ahora (se actualiza en vivo)
  const deOtros = heredados(incluye, todos)
  const otros = todos.filter((g) => g.id !== grupo.id)
  const requiere = (codigo: string) => catalogo.find((p) => p.codigo === codigo)?.requiere ?? []

  // RN-40: los permisos propios siempre llevan los que necesitan. Si no los
  // hereda de un grupo incluido, se suman como propios.
  function completar(codigos: string[], heredadosAhora: Map<string, string>) {
    const resultado = new Set(codigos)
    for (const c of codigos) {
      for (const r of requiere(c)) if (!heredadosAhora.has(r)) resultado.add(r)
    }
    return [...resultado]
  }

  function alternarPermiso(codigo: string) {
    if (propios.includes(codigo)) {
      // Al sacar un permiso se sacan también los que lo necesitan
      setPropios(propios.filter((c) => c !== codigo && !requiere(c).includes(codigo)))
    } else {
      setPropios(completar([...propios, codigo], deOtros))
    }
  }

  function alternarIncluye(id: string) {
    const nuevos = incluye.includes(id) ? incluye.filter((x) => x !== id) : [...incluye, id]
    setIncluye(nuevos)
    // Si al sacar un grupo se pierde algo que un permiso propio necesita, pasa a ser propio
    setPropios(completar(propios, heredados(nuevos, todos)))
  }

  async function ejecutar(accion: () => Promise<unknown>, exito: string, donde: typeof seccion) {
    setSeccion(donde)
    setErrores([])
    setOk('')
    try {
      await accion()
      setOk(exito)
      onCambio()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  async function guardarPermisos(e: FormEvent) {
    e.preventDefault()
    // Primero los propios y después los grupos incluidos: los propios ya traen
    // todo lo que necesitan (RN-40), así que sacar un grupo incluido nunca deja
    // un permiso sin lo que necesita. Los propios se mandan completos: un permiso
    // puede ser propio y además heredado (así el Administrador conserva los
    // cobros aunque se editen en Profesional).
    await ejecutar(async () => {
      if (puedePermisos) await seg.permisosDeGrupo(grupo.id, propios)
      if (puedeSubgrupos) await seg.subgruposDeGrupo(grupo.id, incluye)
    }, 'Los permisos quedaron guardados.', 'permisos')
  }

  async function eliminar() {
    setSeccion('eliminar')
    setOk('')
    setErrores([])
    try {
      await seg.eliminarGrupo(grupo.id)
      onEliminado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo eliminar el grupo.'))
    }
  }

  const areas = Object.entries(AREAS)
    .map(([prefijo, area]) => ({
      area,
      // Primero los que no dependen de otro (los de "ver"), después el resto por nombre
      permisos: catalogo
        .filter((p) => p.codigo.startsWith(`${prefijo}_`))
        .sort((x, y) => Number(x.requiere.length > 0) - Number(y.requiere.length > 0) || x.nombre.localeCompare(y.nombre)),
    }))
    .filter((a) => a.permisos.length)

  return (
    <PanelLateral rotulo="Grupos y permisos" titulo={grupo.nombre} onCerrar={onCerrar}>
      <form
        className="formulario"
        onSubmit={(e) => {
          e.preventDefault()
          void ejecutar(() => seg.modificarGrupo(grupo.id, { nombre, descripcion }), 'Los datos quedaron guardados.', 'datos')
        }}
      >
        <fieldset className="campos-bloque" disabled={!puedeModificar}>
          <Campo etiqueta="Nombre" required value={nombre} onChange={(e) => setNombre(e.target.value)} />
          <Campo etiqueta="Descripción" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
        </fieldset>
        {avisos('datos')}
        {puedeModificar && (
          <button className="boton boton-secundario">
            Guardar datos
            <Flecha />
          </button>
        )}
      </form>

      <form className="formulario panel-seccion" onSubmit={guardarPermisos}>
        {otros.length > 0 && (
          <fieldset className="opciones" disabled={!puedeSubgrupos}>
            <legend className="campo-rotulo">Incluye todo lo de</legend>
            {otros.map((g) => (
              <label key={g.id} className="opcion">
                <input
                  type="checkbox"
                  checked={incluye.includes(g.id)}
                  onChange={() => alternarIncluye(g.id)}
                />
                <span className="opcion-nombre">{g.nombre}</span>
              </label>
            ))}
          </fieldset>
        )}

        {areas.map(({ area, permisos }) => (
          <fieldset key={area} className="opciones" disabled={!puedePermisos}>
            <legend className="campo-rotulo">{area}</legend>
            {permisos.map((p) => {
              const origen = deOtros.get(p.codigo)
              return (
                <label key={p.codigo} className={origen ? 'opcion heredado' : 'opcion'}>
                  <input
                    type="checkbox"
                    disabled={!!origen}
                    checked={!!origen || propios.includes(p.codigo)}
                    onChange={() => alternarPermiso(p.codigo)}
                  />
                  <span className="opcion-nombre">{p.nombre}</span>
                  {origen && <span className="opcion-detalle">por {origen}</span>}
                </label>
              )
            })}
          </fieldset>
        ))}

        {avisos('permisos')}
        {(puedePermisos || puedeSubgrupos) && (
          <button className="boton boton-secundario">
            Guardar permisos
            <Flecha />
          </button>
        )}
      </form>

      {tienePermiso('GRP_ELIMINAR') && (
        <div className="panel-seccion">
          {avisos('eliminar')}
          <p className="opcion-detalle">
            {grupo.cantidadUsuarios > 0
              ? `Tiene ${grupo.cantidadUsuarios} usuario${grupo.cantidadUsuarios > 1 ? 's' : ''}: para eliminarlo, primero sacáselo a cada uno.`
              : 'Ningún usuario tiene este grupo.'}
          </p>
          {grupo.cantidadUsuarios === 0 && (
            <button className="enlace enlace-alerta" onClick={() => void eliminar()}>
              Eliminar grupo
            </button>
          )}
        </div>
      )}
    </PanelLateral>
  )
}
