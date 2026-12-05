// Portal de reservas: la clienta pide un turno sin cuenta.
// Tres pantallas: 1) elige el servicio, el día y la hora, y deja su nombre y
// WhatsApp; 2) revisa el resumen y confirma (o vuelve); 3) turno pedido.
// El turno nace Pendiente (Factory Method, origen "cliente") y el negocio lo
// confirma desde la agenda.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Campo } from '../../componentes/Campo'
import { CampoTelefono } from '../../componentes/CampoTelefono'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { BandaNegocio } from '../../componentes/BandaNegocio'
import { PieRevelado } from '../../componentes/PieRevelado'
import { AvisoError } from '../../componentes/Avisos'
import { ErrorApi } from '../../api/cliente'
import { SITIO } from '../../sitio'
import { telefonoLegible, type Negocio } from '../../api/negocio'
import {
  fechaDelDia,
  pedirTurno,
  traerDisponibilidad,
  traerPortal,
  type DatosPortal,
  type DiaLibre,
  type TurnoPedido,
} from '../../api/portal'
import { BuscadorServicio } from '../../componentes/BuscadorServicio'
import { ServiciosElegidos } from '../../componentes/ServiciosElegidos'
import { DetalleCombo } from './DetalleCombo'
import { duracion, precioPublico, precioTotal, totalPublico, type ServicioPublico } from './servicioPublico'
import { normalizarTelefono } from '../../api/telefono'

const DIAS_CORTOS = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb']
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const fechaCorta = (f: Date) => `${DIAS_CORTOS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`
const fechaLarga = (f: Date) => `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`
const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

// Los días de la ventana, sin horarios: se muestran apagados hasta elegir servicio
function diasVacios(ventana: number): DiaLibre[] {
  const hoy = new Date()
  return Array.from({ length: ventana + 1 }, (_, i) => {
    const d = new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate() + i)
    const fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    return { fecha, horarios: [] }
  })
}

export function Reservar() {
  const [portal, setPortal] = useState<DatosPortal | null>(null)
  const [errorPortal, setErrorPortal] = useState<string[]>([])

  const [servicios, setServicios] = useState<ServicioPublico[]>([])
  const [viendoCombo, setViendoCombo] = useState<ServicioPublico | null>(null)
  const [dias, setDias] = useState<DiaLibre[] | null>(null)
  const [buscando, setBuscando] = useState(false)
  const [dia, setDia] = useState<string | null>(null)
  const [hora, setHora] = useState<string | null>(null)
  const [nombre, setNombre] = useState('')
  const [telefono, setTelefono] = useState('')
  const [comentario, setComentario] = useState('')
  const [sitio, setSitio] = useState('') // campo trampa para robots
  const [enviando, setEnviando] = useState(false)
  const [errores, setErrores] = useState<string[]>([])
  const [pedido, setPedido] = useState<TurnoPedido | null>(null)
  const [revisando, setRevisando] = useState(false)

  useEffect(() => {
    traerPortal()
      .then(setPortal)
      .catch((e) => setErrorPortal(mensajes(e, 'No se pudo cargar la página de reservas.')))
  }, [])

  // Al sumar o sacar un servicio se piden los horarios libres para la
  // duración total. Se conserva el día y la hora si siguen libres.
  function cambiarServicios(nuevos: ServicioPublico[]) {
    setServicios(nuevos)
    setErrores([])
    if (!nuevos.length) {
      setDias(null)
      setDia(null)
      setHora(null)
      return
    }
    setBuscando(true)
    traerDisponibilidad(nuevos.map((s) => s.id))
      .then((d) => {
        setDias(d)
        const horarios = d.find((x) => x.fecha === dia)?.horarios ?? []
        if (!horarios.length) setDia(null)
        if (!hora || !horarios.includes(hora)) setHora(null)
      })
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer los horarios.')))
      .finally(() => setBuscando(false))
  }

  const hayServicio = servicios.length > 0
  const opcionesDia = useMemo(
    () => (hayServicio && dias ? dias : diasVacios(Math.min(portal?.ventanaReservaDias ?? 14, 60))),
    [hayServicio, dias, portal],
  )
  const libres = opcionesDia.find((d) => d.fecha === dia)?.horarios ?? []
  const manana = libres.filter((h) => h < '13:00')
  const tarde = libres.filter((h) => h >= '13:00')
  // El WhatsApp se valida en el momento: el aviso aparece al salir del campo
  // (o al tocar Continuar) y no deja seguir hasta que sea válido
  const [telefonoTocado, setTelefonoTocado] = useState(false)
  const telefonoValido = normalizarTelefono(telefono)
  const errorTelefono = telefono.trim() && !telefonoValido.ok ? telefonoValido.error : null
  const telefonoMostrado = telefonoValido.ok ? telefonoLegible(telefonoValido.valor) : telefono.trim()
  const completo = Boolean(hayServicio && dia && hora && nombre.trim().length >= 2 && telefonoValido.ok)
  const total = precioTotal(servicios)
  // Al tocar Continuar con datos sin completar, esos campos se marcan en rojo
  const [intento, setIntento] = useState(false)
  const faltaNombre = intento && nombre.trim().length < 2
  const faltaTelefono = intento && !telefono.trim()

  function continuar(e: FormEvent) {
    e.preventDefault()
    setTelefonoTocado(true)
    setIntento(true)
    if (!completo) return
    setErrores([])
    setRevisando(true)
    window.scrollTo(0, 0)
  }

  async function confirmar() {
    if (!hayServicio || !dia || !hora) return
    setEnviando(true)
    setErrores([])
    try {
      const turno = await pedirTurno({
        servicioIds: servicios.map((s) => s.id),
        fechaHora: fechaDelDia(dia, hora).toISOString(),
        nombre,
        telefono,
        comentario,
        sitio,
      })
      setPedido(turno)
      setRevisando(false)
      window.scrollTo(0, 0)
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo pedir el turno. Probá de nuevo.'))
      // si el horario se ocupó mientras tanto, se actualizan los libres
      traerDisponibilidad(servicios.map((s) => s.id)).then(setDias).catch(() => undefined)
    } finally {
      setEnviando(false)
    }
  }

  function otroTurno() {
    setPedido(null)
    setRevisando(false)
    setServicios([])
    setDias(null)
    setDia(null)
    setHora(null)
    setComentario('')
  }

  if (!portal) {
    return (
      <Hoja negocio={null}>
        <section className="reserva-listo">
          {errorPortal.length ? <AvisoError errores={errorPortal} /> : <p className="reserva-nota">Cargando…</p>}
        </section>
      </Hoja>
    )
  }

  if (pedido) {
    const f = new Date(pedido.fechaHora)
    return (
      <Hoja negocio={portal.negocio}>
        <section className="reserva-listo">
          <p className="rotulo">Turno pedido</p>
          <h1 className="titular">
            ¡Listo, <em>{nombre.trim().split(' ')[0]}</em>!
          </h1>
          <Ornamento alineado="centro" />
          <p className="texto-serif">
            Pediste <strong>{pedido.servicio.toLowerCase()}</strong> para el {fechaLarga(f)} a las{' '}
            {f.toTimeString().slice(0, 5)} h.
          </p>
          <p className="reserva-nota">
            Tu turno queda <strong>pendiente</strong> hasta que lo confirmemos. Te escribimos por WhatsApp al{' '}
            {telefonoMostrado}.
          </p>
          <button type="button" className="boton boton-secundario" onClick={otroTurno}>
            Pedir otro turno
            <Flecha />
          </button>
        </section>
      </Hoja>
    )
  }

  if (revisando && hayServicio && dia && hora) {
    return (
      <Hoja negocio={portal.negocio}>
        <section className="reserva-revision">
          <p className="rotulo">Paso final</p>
          <h1 className="titular">
            Revisá <em>tu turno.</em>
          </h1>
          <Ornamento />
          <div className="reserva-resumen">
            <div className="reserva-resumen-pedido">
              <ul className="reserva-resumen-servicios">
                {servicios.map((servicio) => (
                  <li key={servicio.id}>{servicio.nombre}</li>
                ))}
              </ul>
              <dl className="reserva-resumen-totales">
                <dt>Tiempo</dt>
                <dd>{duracion(servicios.reduce((minutos, s) => minutos + s.duracionMin, 0))}</dd>
                <dt>Total</dt>
                <dd>
                  {total.importe ?? 'A consultar'}
                  {total.importe && total.aConsultar && <span className="reserva-resumen-detalle">+ a consultar</span>}
                </dd>
              </dl>
            </div>
            <dl>
              <dt>Día y hora</dt>
              <dd>
                {fechaLarga(fechaDelDia(dia))}, {hora} h
              </dd>
              <dt>A nombre de</dt>
              <dd>{nombre.trim()}</dd>
              {/* El número se muestra grande para que la clienta lo revise:
                  si está mal escrito, no le llega la confirmación */}
              <dt>Te vamos a escribir al</dt>
              <dd className="reserva-resumen-telefono">
                {telefonoMostrado}
                <span className="reserva-resumen-detalle">¿Es tu WhatsApp? Revisá que esté todo ok.</span>
              </dd>
              {comentario.trim() && (
                <>
                  <dt>Comentario</dt>
                  <dd className="reserva-resumen-comentario">{comentario.trim()}</dd>
                </>
              )}
            </dl>
            <div className="reserva-errores">
              <AvisoError errores={errores} />
            </div>
          </div>
          <div className="reserva-acciones">
            <button type="button" className="boton boton-principal" disabled={enviando} onClick={() => void confirmar()}>
              {enviando ? 'Enviando…' : 'Confirmar turno'}
              {!enviando && <Flecha />}
            </button>
            <button type="button" className="boton boton-secundario" disabled={enviando} onClick={() => setRevisando(false)}>
              Volver
            </button>
          </div>
          <p className="reserva-nota">
            Tu turno queda pendiente hasta que lo confirmemos por WhatsApp. Si no podés venir, avisanos así otra
            persona aprovecha el turno.
          </p>
        </section>
      </Hoja>
    )
  }

  return (
    <Hoja negocio={portal.negocio}>
      <section className="reserva-intro">
        <p className="rotulo">Reservá tu turno</p>
        <h1 className="titular">
          Elegí tu momento, <em>te esperamos.</em>
        </h1>
        <Ornamento />
      </section>

      <form className="reserva-cuerpo" onSubmit={continuar}>
        <div className="reserva-pasos">
          {/* 01 — Servicio */}
          <section className="reserva-paso">
            <h2 className="reserva-paso-titulo">
              <span>01</span> ¿Qué te querés hacer?
            </h2>
            {portal.servicios.length ? (
              <>
                <ServiciosElegidos
                  servicios={servicios}
                  datos={(s) => `${duracion(s.duracionMin)} · ${precioPublico(s)}`}
                  alQuitar={(s) => cambiarServicios(servicios.filter((x) => x.id !== s.id))}
                  total={totalPublico(servicios)}
                  detalle={(s) => (
                    <>
                      {s.descripcion && <p className="servicio-descripcion">{s.descripcion}</p>}
                      {s.esCombo && (
                        <p className="servicio-descripcion">
                          Incluye {s.incluye.length} servicios ·{' '}
                          <button type="button" className="enlace enlace-en-texto" onClick={() => setViendoCombo(s)}>
                            Ver detalle
                          </button>
                        </p>
                      )}
                    </>
                  )}
                />
                <BuscadorServicio
                  servicios={portal.servicios}
                  elegidos={servicios.map((s) => s.id)}
                  alElegir={(s) => cambiarServicios([...servicios, s])}
                  datos={(s) => `${duracion(s.duracionMin)} · ${precioPublico(s)}`}
                />
                {viendoCombo && <DetalleCombo combo={viendoCombo} onCerrar={() => setViendoCombo(null)} />}
              </>
            ) : (
              <p className="reserva-nota">Por ahora no hay servicios para reservar online.</p>
            )}
          </section>

          {/* 02 — Día y horario */}
          <section className={`reserva-paso${hayServicio ? '' : ' reserva-paso-bloqueado'}`}>
            <h2 className="reserva-paso-titulo">
              <span>02</span> ¿Qué día y a qué hora?
            </h2>

            {/* Día y hora en desplegables: en el celu, uno abajo del otro */}
            <div className="reserva-desplegables">
              <div className="campo">
                <label htmlFor="reserva-dia">Día</label>
                <select
                  id="reserva-dia"
                  disabled={!hayServicio || buscando}
                  value={dia ?? ''}
                  onChange={(e) => {
                    setDia(e.target.value || null)
                    setHora(null)
                  }}
                >
                  <option value="">{buscando ? 'Buscando…' : 'Elegí un día'}</option>
                  {opcionesDia.map((d) => (
                    <option key={d.fecha} value={d.fecha} disabled={d.horarios.length === 0}>
                      {fechaCorta(fechaDelDia(d.fecha))}
                      {d.horarios.length === 0 ? ' · sin lugar' : ''}
                    </option>
                  ))}
                </select>
              </div>
              <div className="campo">
                <label htmlFor="reserva-hora">Hora</label>
                <select id="reserva-hora" disabled={!dia} value={hora ?? ''} onChange={(e) => setHora(e.target.value || null)}>
                  <option value="">Elegí la hora</option>
                  {manana.length > 0 && (
                    <optgroup label="Mañana">
                      {manana.map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </optgroup>
                  )}
                  {tarde.length > 0 && (
                    <optgroup label="Tarde">
                      {tarde.map((h) => (
                        <option key={h}>{h}</option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </div>
            </div>

          </section>

          {/* 03 — Datos */}
          <section className={`reserva-paso${hora ? '' : ' reserva-paso-bloqueado'}`}>
            <h2 className="reserva-paso-titulo">
              <span>03</span> Tus datos
            </h2>
            <div className="campos-en-linea">
              <Campo
                etiqueta="Nombre y apellido"
                autoComplete="name"
                maxLength={80}
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                disabled={!hora}
                aria-invalid={faltaNombre}
                ayuda={faltaNombre ? 'Completar datos' : undefined}
              />
              <CampoTelefono
                etiqueta="WhatsApp"
                autoComplete="tel"
                value={telefono}
                alCambiar={setTelefono}
                onBlur={() => setTelefonoTocado(true)}
                disabled={!hora}
                aria-invalid={Boolean((telefonoTocado && errorTelefono) || faltaTelefono)}
                ayuda={faltaTelefono ? 'Completar datos' : telefonoTocado && errorTelefono ? errorTelefono : undefined}
              />
            </div>
            <Campo
              etiqueta="¿Algo que tengamos que saber? (opcional)"
              placeholder="Ej.: es para un casamiento"
              maxLength={300}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              disabled={!hora}
            />
            {/* Campo trampa: las personas no lo ven; los robots lo llenan */}
            <div className="campo-trampa" aria-hidden="true">
              <label htmlFor="reserva-sitio">Sitio web</label>
              <input id="reserva-sitio" tabIndex={-1} autoComplete="off" value={sitio} onChange={(e) => setSitio(e.target.value)} />
            </div>
          </section>
        </div>

        <div className="reserva-continuar">
          <AvisoError errores={errores} />
          <button className="boton boton-principal" disabled={!hayServicio || !dia || !hora}>
            Continuar
            <Flecha />
          </button>
        </div>
      </form>
    </Hoja>
  )
}

// La hoja del portal: arriba el logo del negocio (sin el menú de Ori); al
// final, la banda con sus datos y el pie de Ori, igual que en la app
function Hoja({ negocio, children }: { negocio: Negocio | null; children: ReactNode }) {
  return (
    <div className="reserva">
      <div className="hoja">
        <header className="reserva-cabecera">
          <img src={SITIO.logoNegocio} alt={negocio?.nombreNegocio ?? 'Logo del negocio'} />
        </header>
        <main className="reserva-contenido">{children}</main>
        {negocio && <BandaNegocio datos={negocio} />}
      </div>
      <PieRevelado />
    </div>
  )
}
