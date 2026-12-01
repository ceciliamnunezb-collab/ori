// Portal de reservas: la clienta pide un turno sin cuenta.
// Elige el servicio, el día y el horario libre, y deja su nombre y WhatsApp.
// El turno nace Pendiente (Factory Method, origen "cliente") y el negocio lo
// confirma desde la agenda.
import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { Campo } from '../../componentes/Campo'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { BandaNegocio } from '../../componentes/BandaNegocio'
import { PieRevelado } from '../../componentes/PieRevelado'
import { AvisoError } from '../../componentes/Avisos'
import { ErrorApi } from '../../api/cliente'
import { SITIO } from '../../sitio'
import type { Negocio } from '../../api/negocio'
import {
  fechaDelDia,
  pedirTurno,
  traerDisponibilidad,
  traerPortal,
  type DatosPortal,
  type DiaLibre,
  type TurnoPedido,
} from '../../api/portal'
import { BuscadorServicio } from './BuscadorServicio'
import { duracion, precioPublico, type ServicioPublico } from './servicioPublico'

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

  const [servicio, setServicio] = useState<ServicioPublico | null>(null)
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

  useEffect(() => {
    traerPortal()
      .then(setPortal)
      .catch((e) => setErrorPortal(mensajes(e, 'No se pudo cargar la página de reservas.')))
  }, [])

  // Al elegir el servicio se piden sus horarios libres
  function elegirServicio(s: ServicioPublico) {
    setServicio(s)
    setDia(null)
    setHora(null)
    setErrores([])
    setBuscando(true)
    traerDisponibilidad(s.id)
      .then(setDias)
      .catch((e) => setErrores(mensajes(e, 'No se pudieron traer los horarios.')))
      .finally(() => setBuscando(false))
  }

  const tira = useMemo(
    () => (servicio && dias ? dias : diasVacios(Math.min(portal?.ventanaReservaDias ?? 14, 60))),
    [servicio, dias, portal],
  )
  const libres = tira.find((d) => d.fecha === dia)?.horarios ?? []
  const manana = libres.filter((h) => h < '13:00')
  const tarde = libres.filter((h) => h >= '13:00')
  const completo = Boolean(servicio && dia && hora && nombre.trim() && telefono.trim())

  async function pedir(e: FormEvent) {
    e.preventDefault()
    if (!servicio || !dia || !hora) return
    setEnviando(true)
    setErrores([])
    try {
      const turno = await pedirTurno({
        servicioId: servicio.id,
        fechaHora: fechaDelDia(dia, hora).toISOString(),
        nombre,
        telefono,
        comentario,
        sitio,
      })
      setPedido(turno)
      window.scrollTo(0, 0)
    } catch (error) {
      setErrores(mensajes(error, 'No se pudo pedir el turno. Probá de nuevo.'))
      // si el horario se ocupó mientras tanto, se actualizan los libres
      traerDisponibilidad(servicio.id).then(setDias).catch(() => undefined)
    } finally {
      setEnviando(false)
    }
  }

  function otroTurno() {
    setPedido(null)
    setServicio(null)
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
            {telefono}.
          </p>
          <button type="button" className="boton boton-secundario" onClick={otroTurno}>
            Pedir otro turno
            <Flecha />
          </button>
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

      <form className="reserva-cuerpo" onSubmit={pedir}>
        <div className="reserva-pasos">
          {/* 01 — Servicio */}
          <section className="reserva-paso">
            <h2 className="reserva-paso-titulo">
              <span>01</span> ¿Qué te querés hacer?
            </h2>
            {portal.servicios.length ? (
              <BuscadorServicio servicios={portal.servicios} elegido={servicio} alElegir={elegirServicio} />
            ) : (
              <p className="reserva-nota">Por ahora no hay servicios para reservar online.</p>
            )}
          </section>

          {/* 02 — Día y horario */}
          <section className={`reserva-paso${servicio ? '' : ' reserva-paso-bloqueado'}`}>
            <h2 className="reserva-paso-titulo">
              <span>02</span> ¿Qué día y a qué hora?
            </h2>

            {/* En el celu: dos desplegables, para no ocupar tanta pantalla */}
            <div className="reserva-desplegables solo-celu">
              <div className="campo">
                <label htmlFor="reserva-dia">Día</label>
                <select
                  id="reserva-dia"
                  disabled={!servicio || buscando}
                  value={dia ?? ''}
                  onChange={(e) => {
                    setDia(e.target.value || null)
                    setHora(null)
                  }}
                >
                  <option value="">{buscando ? 'Buscando…' : 'Elegí un día'}</option>
                  {tira.map((d) => (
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

            <div className="reserva-dias solo-compu" role="list">
              {tira.map((d) => {
                const f = fechaDelDia(d.fecha)
                const sinLugar = d.horarios.length === 0
                const elegido = dia === d.fecha
                return (
                  <button
                    key={d.fecha}
                    type="button"
                    role="listitem"
                    disabled={!servicio || buscando || sinLugar}
                    className={elegido ? 'elegido' : undefined}
                    aria-pressed={elegido}
                    aria-label={`${fechaLarga(f)}${sinLugar && servicio ? ', sin lugar' : ''}`}
                    onClick={() => {
                      setDia(d.fecha)
                      setHora(null)
                    }}
                  >
                    <span className="reserva-dia-nombre">{DIAS_CORTOS[f.getDay()]}</span>
                    <span className="reserva-dia-numero">{f.getDate()}</span>
                  </button>
                )
              })}
            </div>

            {dia && (
              <div className="reserva-horarios solo-compu">
                {(
                  [
                    ['Mañana', manana],
                    ['Tarde', tarde],
                  ] as const
                ).map(([titulo, lista]) =>
                  lista.length ? (
                    <div key={titulo}>
                      <p className="reserva-franja">{titulo}</p>
                      <div className="reserva-horas">
                        {lista.map((h) => (
                          <button
                            key={h}
                            type="button"
                            className={hora === h ? 'elegido' : undefined}
                            aria-pressed={hora === h}
                            onClick={() => setHora(h)}
                          >
                            {h}
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : null,
                )}
              </div>
            )}
          </section>

          {/* 03 — Datos */}
          <section className={`reserva-paso${hora ? '' : ' reserva-paso-bloqueado'}`}>
            <h2 className="reserva-paso-titulo">
              <span>03</span> Tus datos
            </h2>
            <div className="campos-en-linea">
              <Campo etiqueta="Nombre y apellido" autoComplete="name" maxLength={80} value={nombre} onChange={(e) => setNombre(e.target.value)} disabled={!hora} />
              <Campo
                etiqueta="WhatsApp"
                type="tel"
                autoComplete="tel"
                placeholder="341 555 1234"
                value={telefono}
                onChange={(e) => setTelefono(e.target.value)}
                disabled={!hora}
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

        {/* Resumen: acompaña al costado en la compu, abajo en el celu */}
        <aside className="reserva-resumen" aria-label="Tu turno">
          <p className="reserva-resumen-titulo">Tu turno</p>
          <Ornamento />
          <dl>
            <dt>Servicio</dt>
            <dd>
              {servicio ? (
                <>
                  {servicio.nombre}
                  <span className="reserva-resumen-detalle">
                    {duracion(servicio.duracionMin)} · {precioPublico(servicio)}
                  </span>
                </>
              ) : (
                <span className="reserva-vacio">Elegí un servicio</span>
              )}
            </dd>
            <dt>Día</dt>
            <dd>{dia ? fechaLarga(fechaDelDia(dia)) : <span className="reserva-vacio">Elegí un día</span>}</dd>
            <dt>Hora</dt>
            <dd>{hora ? `${hora} h` : <span className="reserva-vacio">Elegí un horario</span>}</dd>
          </dl>
          <div className="reserva-errores">
            <AvisoError errores={errores} />
          </div>
          <button className="boton boton-principal" disabled={!completo || enviando}>
            {enviando ? 'Enviando…' : 'Pedir turno'}
            {!enviando && <Flecha />}
          </button>
          <p className="reserva-nota">Te confirmamos por WhatsApp. Si no podés venir, avisanos así otra persona aprovecha el turno.</p>
        </aside>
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
