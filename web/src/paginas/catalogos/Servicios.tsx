// ABM del catálogo de servicios: duración (arma la del turno, RN-14),
// precio o "a consultar" (RN-05), seguimiento (RN-07) y activo (RN-12).
// También los combos (Composite): agrupan servicios con precio propio.
import { useEffect, useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import * as cat from '../../api/catalogos'
import type { DatosServicio, ServicioAbm, ServicioIncluido, Visibilidad } from '../../api/catalogos'
import { duracion, pesos } from '../../api/agenda'
import { Campo } from '../../componentes/Campo'
import { CampoTexto } from '../../componentes/CampoTexto'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { Grilla, type Columna } from '../../componentes/Grilla'
import { PanelLateral } from '../../componentes/PanelLateral'
import { useSesion } from '../../sesion/contexto'

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

const VISIBILIDAD: Record<Visibilidad, string> = {
  PUBLICO: 'Se muestra el precio',
  OCULTO: 'Se muestra "Consultá precio"',
  A_CONSULTAR: 'Se muestra "A consultar"',
}

type Filtro = 'activos' | 'inactivos' | 'todos'

export function Servicios() {
  const { tienePermiso } = useSesion()
  const [lista, setLista] = useState<ServicioAbm[]>([])
  const [categorias, setCategorias] = useState<string[]>([])
  const [errores, setErrores] = useState<string[]>([])
  const [filtro, setFiltro] = useState<Filtro>('activos')
  const [editando, setEditando] = useState<ServicioAbm | 'nuevo' | 'combo' | null>(null)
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
          {s.esCombo ? (
            <small className="grilla-secundario">
              Combo · {s.incluye.length} servicios{s.vigenteHasta ? ` · hasta el ${fechaCorta(s.vigenteHasta)}` : ''}
            </small>
          ) : (
            s.categoria && <small className="grilla-secundario">{s.categoria}</small>
          )}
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
        {tienePermiso('SRV_CREAR') && (
          <div className="cabecera-acciones">
            <button className="boton boton-secundario" onClick={() => setEditando('combo')}>
              Nuevo combo
              <Flecha />
            </button>
            <button className="boton boton-principal" onClick={() => setEditando('nuevo')}>
              Nuevo servicio
              <Flecha />
            </button>
          </div>
        )}
      </div>
      <Ornamento />
      <AvisoError errores={errores} />

      <Grilla
        filas={filtrados}
        columnas={columnas}
        clave={(s) => s.id}
        textoBusqueda={(s) =>
          `${s.nombre} ${s.esCombo ? 'combo' : (s.categoria ?? '')} ${s.descripcion ?? ''} ${s.incluye.map((i) => i.nombre).join(' ')}`
        }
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
            {tienePermiso('SRV_MODIFICAR') ? 'Editar' : 'Ver'}
          </button>
        )}
      />

      {editando && (
        <FormularioServicio
          key={typeof editando === 'string' ? editando : editando.id}
          servicio={typeof editando === 'string' ? null : editando}
          esCombo={editando === 'combo' || (typeof editando !== 'string' && editando.esCombo)}
          simples={lista.filter((s) => !s.esCombo)}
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

// "2026-12-31" -> "31/12"
const fechaCorta = (f: string) => `${f.slice(8, 10)}/${f.slice(5, 7)}`

const NUEVO: DatosServicio = {
  nombre: '',
  descripcion: null,
  esCombo: false,
  incluye: [],
  vigenteDesde: null,
  vigenteHasta: null,
  categoria: null,
  duracionMin: 30,
  precio: null,
  visibilidadPrecio: 'PUBLICO',
  diasSeguimiento: null,
  activo: true,
}

function FormularioServicio({
  servicio,
  esCombo,
  simples,
  categorias,
  onCerrar,
  onGuardado,
}: {
  servicio: ServicioAbm | null
  esCombo: boolean
  simples: ServicioAbm[]
  categorias: string[]
  onCerrar: () => void
  onGuardado: () => void
}) {
  const { tienePermiso } = useSesion()
  // Sin permiso de modificar, los datos se ven pero no se editan
  const puedeGuardar = tienePermiso(servicio ? 'SRV_MODIFICAR' : 'SRV_CREAR')
  const [d, setD] = useState<DatosServicio>(
    servicio
      ? { ...servicio, incluye: servicio.incluye.map((i) => i.id) }
      : { ...NUEVO, esCombo, duracionMin: esCombo ? 0 : NUEVO.duracionMin },
  )
  // En un combo nuevo la duración sigue la suma de sus servicios hasta que se la cambia a mano
  const [duracionTocada, setDuracionTocada] = useState(Boolean(servicio))
  const [precio, setPrecio] = useState(servicio?.precio?.toString() ?? '')
  const [seguimiento, setSeguimiento] = useState(servicio?.diasSeguimiento?.toString() ?? '')
  const [errores, setErrores] = useState<string[]>([])
  const cambiar = <K extends keyof DatosServicio>(campo: K, valor: DatosServicio[K]) => setD({ ...d, [campo]: valor })

  async function guardar(e: FormEvent) {
    e.preventDefault()
    setErrores([])
    const datos: DatosServicio = {
      ...d,
      duracionMin: esCombo && !duracionTocada ? sugerida : d.duracionMin,
      precio: precio === '' ? null : Number(precio),
      diasSeguimiento: seguimiento === '' ? null : Number(seguimiento),
      visibilidadPrecio: esCombo ? 'PUBLICO' : d.visibilidadPrecio,
      categoria: esCombo ? null : d.categoria,
    }
    try {
      if (servicio) await cat.modificarServicio(servicio.id, datos)
      else await cat.crearServicio(datos)
      onGuardado()
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo guardar.'))
    }
  }

  // Combo: lo que incluye y lo que suma por separado
  const incluidos: ServicioIncluido[] = d.incluye
    .map((id) => simples.find((s) => s.id === id) ?? servicio?.incluye.find((i) => i.id === id))
    .filter((s): s is ServicioIncluido => Boolean(s))
  const sugerida = incluidos.reduce((t, s) => t + s.duracionMin, 0)
  const separado = incluidos.some((s) => s.precio === null) ? null : incluidos.reduce((t, s) => t + (s.precio ?? 0), 0)
  const ahorro = separado !== null && precio !== '' ? separado - Number(precio) : 0
  const disponibles = simples.filter((s) => s.activo && !d.incluye.includes(s.id))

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
    <PanelLateral
      rotulo={esCombo ? 'Combos' : 'Servicios'}
      titulo={servicio ? servicio.nombre : esCombo ? 'Nuevo combo' : 'Nuevo servicio'}
      onCerrar={onCerrar}
    >
      <form onSubmit={guardar} className="formulario">
        <AvisoError errores={errores} />
        <fieldset className="campos-bloque" disabled={!puedeGuardar}>
          <Campo etiqueta="Nombre" required value={d.nombre} onChange={(e) => cambiar('nombre', e.target.value)} />
          <CampoTexto
            etiqueta="Descripción"
            placeholder="Opcional: qué es o qué incluye"
            ayuda="Se muestra como detalle en el portal de reservas."
            maxLength={500}
            value={d.descripcion ?? ''}
            onChange={(e) => cambiar('descripcion', e.target.value || null)}
          />
          {esCombo ? (
            <div className="combo-incluye">
              <p className="campo-rotulo">Qué incluye</p>
              {incluidos.length === 0 && <p className="ayuda">Agregá al menos dos servicios.</p>}
              <ul>
                {incluidos.map((s) => (
                  <li key={s.id}>
                    <span className="combo-incluye-nombre">{s.nombre}</span>
                    <span className="combo-incluye-datos">
                      {duracion(s.duracionMin)} · {s.precio === null ? 'a consultar' : pesos(s.precio)}
                    </span>
                    <button
                      type="button"
                      className="combo-quitar"
                      aria-label={`Sacar ${s.nombre} del combo`}
                      onClick={() => cambiar('incluye', d.incluye.filter((id) => id !== s.id))}
                    >
                      ×
                    </button>
                  </li>
                ))}
              </ul>
              {disponibles.length > 0 && (
                <div className="campo">
                  <label htmlFor="combo-agregar">Agregar servicio</label>
                  <select
                    id="combo-agregar"
                    value=""
                    onChange={(e) => e.target.value && cambiar('incluye', [...d.incluye, e.target.value])}
                  >
                    <option value="">Elegí un servicio</option>
                    {disponibles.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {incluidos.length > 0 && (
                <p className="ayuda">
                  Por separado: {duracion(sugerida)} · {separado === null ? 'algún servicio es a consultar' : pesos(separado)}
                </p>
              )}
            </div>
          ) : (
            <>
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
            </>
          )}
          <div className="campos-en-linea">
            <Campo
              etiqueta={esCombo ? 'Precio del combo' : 'Precio'}
              type="number"
              min={1}
              required={esCombo}
              placeholder={esCombo ? '' : 'A consultar'}
              ayuda={esCombo && ahorro > 0 ? `Ahorra ${pesos(ahorro)}` : undefined}
              value={precio}
              onChange={(e) => setPrecio(e.target.value)}
            />
            <Campo
              etiqueta="Duración (min)"
              type="number"
              min={5}
              max={600}
              step={5}
              required
              ayuda={esCombo && duracionTocada && sugerida && sugerida !== d.duracionMin ? `Suma de los servicios: ${sugerida}` : undefined}
              value={esCombo && !duracionTocada ? sugerida || '' : d.duracionMin}
              onChange={(e) => {
                setDuracionTocada(true)
                cambiar('duracionMin', Number(e.target.value))
              }}
            />
          </div>
          {esCombo && (
            <>
              <div className="campos-en-linea">
                <Campo
                  etiqueta="Válido desde"
                  type="date"
                  value={d.vigenteDesde ?? ''}
                  onChange={(e) => cambiar('vigenteDesde', e.target.value || null)}
                />
                <Campo
                  etiqueta="Hasta"
                  type="date"
                  value={d.vigenteHasta ?? ''}
                  onChange={(e) => cambiar('vigenteHasta', e.target.value || null)}
                />
              </div>
              <p className="ayuda">Opcional. Cuando vence, deja de ofrecerse solo.</p>
            </>
          )}
          {precio !== '' && !esCombo && (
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
        </fieldset>
        {puedeGuardar && (
          <button className="boton boton-principal">
            {servicio ? 'Guardar cambios' : esCombo ? 'Crear combo' : 'Crear servicio'}
            <Flecha />
          </button>
        )}
      </form>

      {servicio && tienePermiso('SRV_ELIMINAR') && (
        <div className="panel-seccion">
          {servicio.enCombos.length > 0 && (
            <p className="opcion-detalle">
              Está incluido en {servicio.enCombos.map((c) => `"${c}"`).join(', ')}: para eliminarlo, primero sacalo del combo.
            </p>
          )}
          <p className="opcion-detalle">
            {servicio.cantidadTurnos > 0
              ? `Está en ${servicio.cantidadTurnos} turno${servicio.cantidadTurnos > 1 ? 's' : ''}: no se puede eliminar, pero sí desactivar.`
              : 'No está en ningún turno.'}
          </p>
          {servicio.cantidadTurnos === 0 && servicio.enCombos.length === 0 && (
            <button className="enlace enlace-alerta" onClick={() => void eliminar()}>
              {servicio.esCombo ? 'Eliminar combo' : 'Eliminar servicio'}
            </button>
          )}
        </div>
      )}
    </PanelLateral>
  )
}
