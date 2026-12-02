// ABM del catálogo de servicios: duración (arma la del turno, RN-14),
// precio o "a consultar" (RN-05), seguimiento (RN-07) y activo (RN-12).
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import * as cat from '../../api/catalogos'
import type { DatosServicio, ServicioAbm, Visibilidad } from '../../api/catalogos'
import { duracion, pesos } from '../../api/agenda'
import { Campo } from '../../componentes/Campo'
import { CampoTexto } from '../../componentes/CampoTexto'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { PanelLateral } from '../../componentes/PanelLateral'

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

const VISIBILIDAD: Record<Visibilidad, string> = {
  PUBLICO: 'Se muestra el precio',
  OCULTO: 'Se muestra "Consultá precio"',
  A_CONSULTAR: 'Se muestra "A consultar"',
}

type Filtro = 'activos' | 'inactivos' | 'todos'

export function Servicios() {
  const [lista, setLista] = useState<ServicioAbm[]>([])
  const [categorias, setCategorias] = useState<string[]>([])
  const [errores, setErrores] = useState<string[]>([])
  const [filtro, setFiltro] = useState<Filtro>('activos')
  const [editando, setEditando] = useState<ServicioAbm | 'nuevo' | null>(null)
  const [version, setVersion] = useState(0)

  useEffect(() => {
    cat
      .servicios()
      .then((r) => {
        setLista(r.servicios)
        setCategorias(r.categorias)
      })
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer los servicios.')))
  }, [version])

  const filtrados = lista.filter((s) => filtro === 'todos' || (filtro === 'activos') === s.activo)

  const columnas: Columna<ServicioAbm>[] = [
    {
      titulo: 'Servicio',
      orden: (s) => s.nombre,
      celda: (s) => (
        <>
          <span className="grilla-principal">{s.nombre}</span>
          {s.categoria && <small className="grilla-secundario">{s.categoria}</small>}
          {s.descripcion && <small className="grilla-descripcion">{s.descripcion}</small>}
        </>
      ),
    },
    { titulo: 'Duración', orden: (s) => s.duracionMin, celda: (s) => duracion(s.duracionMin) },
    {
      titulo: 'Precio',
      orden: (s) => s.precio ?? 0,
      celda: (s) => (s.precio === null ? 'A consultar' : pesos(s.precio)),
    },
    {
      titulo: 'Estado',
      orden: (s) => (s.activo ? 0 : 1),
      celda: (s) => (
        <span className={`etiqueta ${s.activo ? 'estado-confirmado' : 'estado-cancelado'}`}>
          {s.activo ? 'Activo' : 'Inactivo'}
        </span>
      ),
    },
  ]

  return (
    <section className="pagina">
      <p className="rotulo">Soporte</p>
      <div className="cabecera-abm">
        <h1 className="titular">Servicios</h1>
        <button className="boton boton-principal" onClick={() => setEditando('nuevo')}>
          Nuevo servicio
          <Flecha />
        </button>
      </div>
      <Ornamento />
      <AvisoError errores={errores} />

      <Grilla
        filas={filtrados}
        columnas={columnas}
        clave={(s) => s.id}
        textoBusqueda={(s) => `${s.nombre} ${s.categoria ?? ''} ${s.descripcion ?? ''}`}
        sustantivo={['servicio', 'servicios']}
        filtros={
          <div className="campo">
            <label htmlFor="filtro-servicios">Mostrar</label>
            <select id="filtro-servicios" value={filtro} onChange={(e) => setFiltro(e.target.value as Filtro)}>
              <option value="activos">Activos</option>
              <option value="inactivos">Inactivos</option>
              <option value="todos">Todos</option>
            </select>
          </div>
        }
        acciones={(s) => (
          <button className="enlace" onClick={() => setEditando(s)}>
            Editar
          </button>
        )}
      />

      {editando && (
        <FormularioServicio
          key={editando === 'nuevo' ? 'nuevo' : editando.id}
          servicio={editando === 'nuevo' ? null : editando}
          categorias={categorias}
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

const NUEVO: DatosServicio = {
  nombre: '',
  descripcion: null,
  categoria: null,
  duracionMin: 30,
  precio: null,
  visibilidadPrecio: 'PUBLICO',
  diasSeguimiento: null,
  activo: true,
}

function FormularioServicio({
  servicio,
  categorias,
  onCerrar,
  onGuardado,
}: {
  servicio: ServicioAbm | null
  categorias: string[]
  onCerrar: () => void
  onGuardado: () => void
}) {
  const [d, setD] = useState<DatosServicio>(servicio ?? NUEVO)
  const [precio, setPrecio] = useState(servicio?.precio?.toString() ?? '')
  const [seguimiento, setSeguimiento] = useState(servicio?.diasSeguimiento?.toString() ?? '')
  const [errores, setErrores] = useState<string[]>([])
  const cambiar = <K extends keyof DatosServicio>(campo: K, valor: DatosServicio[K]) => setD({ ...d, [campo]: valor })

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrores([])
    const datos: DatosServicio = {
      ...d,
      precio: precio === '' ? null : Number(precio),
      diasSeguimiento: seguimiento === '' ? null : Number(seguimiento),
    }
    try {
      if (servicio) await cat.modificarServicio(servicio.id, datos)
      else await cat.crearServicio(datos)
      onGuardado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  async function eliminar() {
    setErrores([])
    try {
      await cat.eliminarServicio(servicio!.id)
      onGuardado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo eliminar.'))
    }
  }

  return (
    <PanelLateral rotulo="Servicios" titulo={servicio ? servicio.nombre : 'Nuevo servicio'} onCerrar={onCerrar}>
      <form onSubmit={guardar} className="formulario">
        <AvisoError errores={errores} />
        <Campo etiqueta="Nombre" required value={d.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />
        <CampoTexto
          etiqueta="Descripción"
          placeholder="Opcional: qué es o qué incluye"
          ayuda="Se muestra como detalle en el portal de reservas."
          maxLength={500}
          value={d.descripcion ?? ''}
          onChange={(e) => cambiar('descripcion', e.target.value || null)}
        />
        <Campo
          etiqueta="Categoría"
          list="categorias-servicio"
          placeholder="Opcional: elegí una o escribí una nueva"
          value={d.categoria ?? ''}
          onChange={(e) => cambiar('categoria', e.target.value || null)}
        />
        <datalist id="categorias-servicio">
          {categorias.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
        <div className="campos-en-linea">
          <Campo
            etiqueta="Duración (min)"
            type="number"
            min={5}
            max={600}
            step={5}
            required
            value={d.duracionMin}
            onChange={(e) => cambiar('duracionMin', Number(e.target.value))}
          />
          <Campo
            etiqueta="Precio"
            type="number"
            min={1}
            placeholder="A consultar"
            value={precio}
            onChange={(e) => setPrecio(e.target.value)}
          />
        </div>
        {precio !== '' && (
          <fieldset className="opciones">
            <legend className="campo-rotulo">En el portal de turnos</legend>
            {(['PUBLICO', 'OCULTO'] as const).map((v) => (
              <label key={v} className="opcion">
                <input
                  type="radio"
                  name="visibilidad"
                  checked={d.visibilidadPrecio === v}
                  onChange={() => cambiar('visibilidadPrecio', v)}
                />
                <span className="opcion-nombre">{VISIBILIDAD[v]}</span>
              </label>
            ))}
          </fieldset>
        )}
        <Campo
          etiqueta="Seguimiento (días después)"
          type="number"
          min={1}
          max={365}
          placeholder="Sin seguimiento"
          ayuda="A los cuántos días escribirle a la clienta para saber cómo le fue."
          value={seguimiento}
          onChange={(e) => setSeguimiento(e.target.value)}
        />
        <label className="opcion">
          <input type="checkbox" checked={d.activo} onChange={(e) => cambiar('activo', e.target.checked)} />
          <span className="opcion-nombre">Activo: se ofrece al dar turnos</span>
        </label>
        <button className="boton boton-principal">
          {servicio ? 'Guardar cambios' : 'Crear servicio'}
          <Flecha />
        </button>
      </form>

      {servicio && (
        <div className="panel-seccion">
          <p className="opcion-detalle">
            {servicio.cantidadTurnos > 0
              ? `Está en ${servicio.cantidadTurnos} turno${servicio.cantidadTurnos > 1 ? 's' : ''}: no se puede eliminar, pero sí desactivar.`
              : 'No está en ningún turno.'}
          </p>
          {servicio.cantidadTurnos === 0 && (
            <button className="enlace enlace-alerta" onClick={() => void eliminar()}>
              Eliminar servicio
            </button>
          )}
        </div>
      )}
    </PanelLateral>
  )
}
