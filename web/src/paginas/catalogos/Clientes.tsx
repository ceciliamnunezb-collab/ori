// ABM de clientes: alta, modificación y baja. El teléfono identifica a la
// clienta y se guarda normalizado (RN-16, RN-17).
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import * as cat from '../../api/catalogos'
import { telefonoLegible, type Clienta, type DatosClienta } from '../../api/catalogos'
import { MESES } from '../../api/agenda'
import { Campo } from '../../componentes/Campo'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { PanelLateral } from '../../componentes/PanelLateral'

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

function fechaCorta(iso: string) {
  const d = new Date(iso)
  return `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)} ${d.getFullYear()}`
}

export function Clientes() {
  const [lista, setLista] = useState<Clienta[]>([])
  const [errores, setErrores] = useState<string[]>([])
  const [editando, setEditando] = useState<Clienta | 'nueva' | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    cat
      .clientas()
      .then(setLista)
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer las clientas.')))
  }, [version])

  const columnas: Columna<Clienta>[] = [
    {
      titulo: 'Clienta',
      orden: (c) => c.nombre,
      celda: (c) => (
        <>
          <span className="grilla-principal">{c.nombre}</span>
          <small className="grilla-secundario">
            {telefonoLegible(c.telefono)}
            {c.email && ` · ${c.email}`}
          </small>
        </>
      ),
    },
    { titulo: 'Turnos', orden: (c) => c.cantidadTurnos, celda: (c) => c.cantidadTurnos },
    {
      titulo: 'Último turno',
      orden: (c) => c.ultimoTurno ?? '',
      celda: (c) => (c.ultimoTurno ? fechaCorta(c.ultimoTurno) : '—'),
    },
    {
      titulo: 'Marcas',
      celda: (c) =>
        [c.esHabitual && 'Habitual', c.aceptaPromociones && 'Acepta promociones'].filter(Boolean).join(' · ') || '—',
    },
  ]

  return (
    <section className="pagina">
      <p className="rotulo">Soporte</p>
      <div className="cabecera-abm">
        <h1 className="titular">Clientes</h1>
        <button className="boton boton-principal" onClick={() => setEditando('nueva')}>
          Nueva clienta
          <Flecha />
        </button>
      </div>
      <Ornamento />
      <AvisoError errores={errores} />

      <Grilla
        filas={lista}
        columnas={columnas}
        clave={(c) => c.id}
        textoBusqueda={(c) => `${c.nombre} ${c.telefono} ${telefonoLegible(c.telefono)} ${c.email ?? ''}`}
        sustantivo={['clienta', 'clientas']}
        acciones={(c) => (
          <button className="enlace" onClick={() => setEditando(c)}>
            Editar
          </button>
        )}
      />

      {editando && (
        <FormularioClienta
          key={editando === 'nueva' ? 'nueva' : editando.id}
          clienta={editando === 'nueva' ? null : editando}
          onCerrar={() => setEditando(null)}
          onGuardado={() => {
            setEditando(null)
            setVersion((v) => v + 1)
          }}
        />
      )}
    </section>
  )
}

const VACIA: DatosClienta = {
  nombre: '',
  telefono: '',
  email: null,
  fechaNacimiento: null,
  esHabitual: false,
  aceptaPromociones: false,
}

function FormularioClienta({
  clienta,
  onCerrar,
  onGuardado,
}: {
  clienta: Clienta | null
  onCerrar: () => void
  onGuardado: () => void
}) {
  const [d, setD] = useState<DatosClienta>(
    clienta ? { ...clienta, telefono: telefonoLegible(clienta.telefono) } : VACIA,
  )
  const [errores, setErrores] = useState<string[]>([])
  const cambiar = <K extends keyof DatosClienta>(campo: K, valor: DatosClienta[K]) => setD({ ...d, [campo]: valor })

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrores([])
    try {
      if (clienta) await cat.modificarClienta(clienta.id, d)
      else await cat.crearClienta(d)
      onGuardado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  async function eliminar() {
    setErrores([])
    try {
      await cat.eliminarClienta(clienta!.id)
      onGuardado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo eliminar.'))
    }
  }

  return (
    <PanelLateral rotulo="Clientes" titulo={clienta ? clienta.nombre : 'Nueva clienta'} onCerrar={onCerrar}>
      <form onSubmit={guardar} className="formulario">
        <AvisoError errores={errores} />
        <Campo etiqueta="Nombre" required value={d.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />
        <Campo
          etiqueta="Teléfono"
          type="tel"
          required
          ayuda="Con la característica, por ejemplo 341 555 1234. Se guarda en formato internacional."
          value={d.telefono}
          onChange={(e) => cambiar('telefono', e.target.value)}
        />
        <Campo
          etiqueta="Email"
          type="email"
          placeholder="Opcional"
          value={d.email ?? ''}
          onChange={(e) => cambiar('email', e.target.value || null)}
        />
        <Campo
          etiqueta="Fecha de nacimiento"
          type="date"
          ayuda="Opcional: para el saludo de cumpleaños."
          value={d.fechaNacimiento ?? ''}
          onChange={(e) => cambiar('fechaNacimiento', e.target.value || null)}
        />
        <label className="opcion">
          <input type="checkbox" checked={d.esHabitual} onChange={(e) => cambiar('esHabitual', e.target.checked)} />
          <span className="opcion-nombre">Clienta habitual</span>
        </label>
        <label className="opcion">
          <input
            type="checkbox"
            checked={d.aceptaPromociones}
            onChange={(e) => cambiar('aceptaPromociones', e.target.checked)}
          />
          <span className="opcion-nombre">Acepta recibir promociones</span>
        </label>
        <button className="boton boton-principal">
          {clienta ? 'Guardar cambios' : 'Crear clienta'}
          <Flecha />
        </button>
      </form>

      {clienta && (
        <div className="panel-seccion">
          <p className="opcion-detalle">
            {clienta.cantidadTurnos > 0
              ? `Tiene ${clienta.cantidadTurnos} turno${clienta.cantidadTurnos > 1 ? 's' : ''} en su historial: no se puede eliminar.`
              : 'No tiene turnos.'}
          </p>
          {clienta.cantidadTurnos === 0 && (
            <button className="enlace enlace-alerta" onClick={() => void eliminar()}>
              Eliminar clienta
            </button>
          )}
        </div>
      )}
    </PanelLateral>
  )
}
