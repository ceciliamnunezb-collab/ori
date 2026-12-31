// Agenda: la semana en una tira de días y, debajo, los turnos del día elegido
// como filas separadas por líneas finas. Cada turno muestra si se superpone
// con otros (RN-03) y las acciones que permiten su estado y los permisos.
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { ErrorApi } from '../../api/cliente'
import {
  cambiarEstado,
  marcarTransferenciaRecibida,
  DIAS,
  duracion,
  ESTADOS,
  hora,
  lunesDe,
  MESES,
  mismoDia,
  pesos,
  sumarDias,
  traerSemana,
  type Accion,
  type TurnoAgenda,
  EVENTO_TURNOS,
  mensajeCancelado,
  mensajeReprogramado,
} from '../../api/agenda'
import { useSesion } from '../../sesion/contexto'
import { enlaceWhatsapp, traerNegocio } from '../../api/negocio'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'
import { NuevoTurno } from './NuevoTurno'
import { RegistrarCobro } from './RegistrarCobro'
import { HistorialTurno } from '../../componentes/HistorialTurno'
import { FormReprogramar } from '../../componentes/FormReprogramar'

const ACCIONES: { accion: Accion; texto: string; permiso: string; desde: TurnoAgenda['estado'] }[] = [
  { accion: 'confirmar', texto: 'Confirmar', permiso: 'TUR_CONFIRMAR', desde: 'PENDIENTE' },
  { accion: 'rechazar', texto: 'Rechazar', permiso: 'TUR_RECHAZAR', desde: 'PENDIENTE' },
  { accion: 'cancelar', texto: 'Cancelar', permiso: 'TUR_CANCELAR', desde: 'CONFIRMADO' },
  { accion: 'inasistencia', texto: 'No vino', permiso: 'TUR_INASISTENCIA', desde: 'CONFIRMADO' },
  // Pedido que nunca se confirmó y ya pasó: se cierra con "Vino" o "No vino"
  { accion: 'inasistencia', texto: 'No vino', permiso: 'TUR_INASISTENCIA', desde: 'PENDIENTE' },
]

// Aviso a la clienta después de reprogramar o cancelar (RN-19)
type AvisoClienta = { nombre: string; telefono: string; texto: string }

export function Agenda() {
  const { usuario, tienePermiso } = useSesion()
  const [parametros, setParametros] = useSearchParams()
  const [diaElegido, setDia] = useState(() => new Date())
  // Horario de cada día de la semana (null = no atiende), para mostrar solo
  // los días que trabaja
  const [horario, setHorario] = useState<(string | null)[] | null>(null)
  // "Ahora": se actualiza con cada refresco, así un turno que empieza
  // mientras la agenda está abierta ofrece Cobrar sin recargar la página
  const [hoy, setHoy] = useState(() => new Date())
  // Lo último que trajo la API, con la clave de la consulta que lo pidió:
  // mientras la clave no coincide con la semana actual, se está cargando.
  const [datos, setDatos] = useState<{ clave: string; turnos: TurnoAgenda[] }>({ clave: '', turnos: [] })
  const [version, setVersion] = useState(0)
  const [errores, setErrores] = useState<string[]>([])
  const [cobrando, setCobrando] = useState<TurnoAgenda | null>(null)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [historial, setHistorial] = useState<string | null>(null)
  const [moviendo, setMoviendo] = useState<string | null>(null) // turno que se reprograma
  const [aviso, setAviso] = useState<AvisoClienta | null>(null)

  const lunes = lunesDe(diaElegido)
  const claveSemana = lunes.getTime()
  const clave = `${claveSemana}-${version}`
  const cargando = datos.clave !== clave
  const turnos = datos.turnos
  const creando = parametros.get('nuevo') === '1' && tienePermiso('TUR_CREAR')
  const recargar = () => setVersion((v) => v + 1)

  useEffect(() => {
    traerNegocio()
      .then((n) => setHorario(n?.horarioPorDia ?? null))
      .catch(() => setHorario(null))
  }, [])

  // Si se confirma o rechaza un turno desde la campanita, se vuelve a pedir
  useEffect(() => {
    const alCambiar = () => setVersion((v) => v + 1)
    window.addEventListener(EVENTO_TURNOS, alCambiar)
    return () => window.removeEventListener(EVENTO_TURNOS, alCambiar)
  }, [])

  useEffect(() => {
    let vigente = true
    traerSemana(new Date(claveSemana))
      .then((t) => {
        if (!vigente) return
        setDatos({ clave: `${claveSemana}-${version}`, turnos: t })
        setErrores([])
      })
      .catch((error) => {
        if (!vigente) return
        setDatos({ clave: `${claveSemana}-${version}`, turnos: [] })
        setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo traer la agenda.'])
      })
    return () => {
      vigente = false
    }
  }, [claveSemana, version])

  // La agenda se refresca sola cada minuto y al volver a la pestaña (por
  // ejemplo, cuando entra un pedido del portal o la asistente carga un turno),
  // sin mostrar "Cargando…" ni mover la pantalla
  useEffect(() => {
    const refrescar = () => {
      setHoy(new Date())
      traerSemana(new Date(claveSemana))
        .then((t) => setDatos((d) => (d.clave === clave ? { clave, turnos: t } : d)))
        .catch(() => undefined) // si falla, se reintenta en el próximo minuto
    }
    const cadaMinuto = setInterval(refrescar, 60_000)
    const alVolver = () => document.visibilityState === 'visible' && refrescar()
    document.addEventListener('visibilitychange', alVolver)
    return () => {
      clearInterval(cadaMinuto)
      document.removeEventListener('visibilitychange', alVolver)
    }
  }, [claveSemana, clave])

  async function transferenciaRecibida(turno: TurnoAgenda) {
    setOcupado(turno.id)
    setErrores([])
    try {
      await marcarTransferenciaRecibida(turno.id)
      recargar()
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo marcar la transferencia.'])
    } finally {
      setOcupado(null)
    }
  }

  async function ejecutar(turno: TurnoAgenda, accion: Accion) {
    setOcupado(turno.id)
    setErrores([])
    try {
      await cambiarEstado(turno.id, accion)
      if (accion === 'cancelar') {
        setAviso({
          nombre: turno.cliente.nombre,
          telefono: turno.cliente.telefono,
          texto: mensajeCancelado(turno.cliente.nombre, new Date(turno.fechaHora)),
        })
      }
      // avisa a la campanita; la agenda se vuelve a pedir con el mismo evento
      window.dispatchEvent(new Event(EVENTO_TURNOS))
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo actualizar el turno.'])
    } finally {
      setOcupado(null)
    }
  }

  function cerrarNuevo() {
    parametros.delete('nuevo')
    setParametros(parametros, { replace: true })
  }

  // Solo los días que atiende (si todavía no cargó el horario, todos)
  const atiende = (d: Date) => !horario || horario.every((h) => h === null) || horario[d.getDay()] !== null
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i)).filter(atiende)
  // Si el día elegido no se atiende (ej.: hoy es domingo), se muestra el
  // primer día de atención de esa semana
  const dia = atiende(diaElegido) ? diaElegido : (semana[0] ?? diaElegido)
  const delDia = turnos.filter((t) => mismoDia(new Date(t.fechaHora), dia))
  return (
    <section className="pagina">
      <p className="rotulo">Agenda</p>
      <h1 className="titular">
        Semana del <em>{lunes.getDate()} de {MESES[lunes.getMonth()]}</em>
      </h1>
      <Ornamento />

      <nav className="semana" aria-label="Días de la semana">
        <button className="enlace" onClick={() => setDia(sumarDias(dia, -7))} aria-label="Semana anterior">
          ‹ Anterior
        </button>
        <ol style={{ gridTemplateColumns: `repeat(${semana.length}, 1fr)` }}>
          {semana.map((d) => {
            const cantidad = turnos.filter(
              (t) => mismoDia(new Date(t.fechaHora), d) && t.estado !== 'CANCELADO' && t.estado !== 'RECHAZADO',
            ).length
            return (
              <li key={d.getTime()}>
                <button
                  className={mismoDia(d, dia) ? 'dia elegido' : 'dia'}
                  aria-pressed={mismoDia(d, dia)}
                  onClick={() => setDia(d)}
                >
                  <span className="dia-nombre">{DIAS[d.getDay()].slice(0, 3)}</span>
                  <span className={mismoDia(d, hoy) ? 'dia-numero hoy' : 'dia-numero'}>{d.getDate()}</span>
                  <span className="dia-cantidad">{cantidad ? `${cantidad} turno${cantidad > 1 ? 's' : ''}` : '—'}</span>
                </button>
              </li>
            )
          })}
        </ol>
        <button className="enlace" onClick={() => setDia(sumarDias(dia, 7))} aria-label="Semana siguiente">
          Siguiente ›
        </button>
      </nav>

      <div className="agenda-dia">
        <h2 className="titulo-seccion">
          {DIAS[dia.getDay()]} {dia.getDate()} de {MESES[dia.getMonth()]}
        </h2>
        {!mismoDia(dia, hoy) && (
          <button className="enlace" onClick={() => setDia(hoy)}>
            Ir a hoy
          </button>
        )}
      </div>

      <AvisoError errores={errores} />
      {aviso && (
        <div className="aviso aviso-ok aviso-clienta">
          <a
            className="boton boton-secundario boton-chico"
            href={enlaceWhatsapp(aviso.telefono, aviso.texto)}
            target="_blank"
            rel="noreferrer"
            onClick={() => setAviso(null)}
          >
            Avisarle a {aviso.nombre} por WhatsApp
            <Flecha />
          </a>
          <button type="button" className="enlace" onClick={() => setAviso(null)}>
            Cerrar
          </button>
        </div>
      )}

      {cargando ? (
        <p className="agenda-vacia">Cargando la agenda…</p>
      ) : delDia.length === 0 ? (
        <p className="agenda-vacia">No hay turnos para este día.</p>
      ) : (
        <ul className="turnos">
          {delDia.map((t) => {
            const inactivo = ['CANCELADO', 'RECHAZADO', 'AUSENTE'].includes(t.estado)
            // Cobrar y "No vino" recién cuando llegó la hora del turno (RN-26)
            const empezo = new Date(t.fechaHora) <= hoy
            // Ya pasó el horario y nadie lo cerró (cobro o "No vino")
            const sinCerrar = t.estado === 'CONFIRMADO' && new Date(t.fin) <= hoy
            const pasoSinConfirmar = t.estado === 'PENDIENTE' && new Date(t.fechaHora) <= hoy
            const aVerificar = t.cobro?.medioPago === 'TRANSFERENCIA' && !t.cobro.transferenciaVerificada
            const acciones = ACCIONES.filter(
              (a) =>
                a.desde === t.estado &&
                tienePermiso(a.permiso) &&
                // Un pedido que ya pasó no se confirma ni rechaza: se cierra
                (t.estado !== 'PENDIENTE' || (a.accion === 'inasistencia') === empezo) &&
                (a.accion !== 'inasistencia' || empezo) &&
                // Un turno que ya empezó no se cancela: se cobra o "No vino"
                (a.accion !== 'cancelar' || !empezo),
            )
            const puedeCobrar =
              (t.estado === 'CONFIRMADO' || t.estado === 'PENDIENTE') && empezo && tienePermiso('COB_REGISTRAR')
            const puedeMover = (t.estado === 'PENDIENTE' || t.estado === 'CONFIRMADO') && !empezo && tienePermiso('TUR_REPROGRAMAR')
            return (
              <li key={t.id} className={inactivo ? 'turno inactivo' : 'turno'}>
                <div className="turno-hora">
                  <span>{hora(t.fechaHora)}</span>
                  <small>{hora(t.fin)}</small>
                </div>
                <div className="turno-cuerpo">
                  <p className="turno-clienta">{t.cliente.nombre}</p>
                  <p className="turno-servicios">
                    {t.servicios.map((s) => s.nombre).join(' + ') || 'Sin servicios'} · {duracion(t.duracionMin)}
                  </p>
                  <p className="turno-marcas">
                    <span className={`estado estado-${t.estado.toLowerCase()}`}>{ESTADOS[t.estado]}</span>
                    {t.simultaneos > 0 && (
                      <span className="simultaneo" title={`Hasta ${t.maxSimultaneos} turnos a la vez`}>
                        Superpuesto con {t.simultaneos} turno{t.simultaneos > 1 ? 's' : ''}
                      </span>
                    )}
                    {sinCerrar && <span className="sin-cerrar">Falta cerrar</span>}
                    {pasoSinConfirmar && <span className="sin-cerrar">Pasó sin confirmar</span>}
                    {t.cobro && <span className="cobrado">Cobrado {pesos(t.cobro.importe)}</span>}
                    {/* Quien puede marcarla ve el botón; el resto, el aviso */}
                    {aVerificar && !tienePermiso('COB_VERIFICAR_TRANSFERENCIA') && (
                      <span className="sin-cerrar">Transferencia a verificar</span>
                    )}
                  </p>
                  {t.observaciones && <p className="turno-nota">{t.observaciones}</p>}
                </div>
                {(acciones.length > 0 || puedeCobrar || puedeMover || aVerificar || tienePermiso('AUD_CAMBIOS')) && (
                  <div className="turno-acciones">
                    {acciones.map((a) => (
                      <button
                        key={a.accion}
                        className="enlace"
                        disabled={ocupado === t.id}
                        onClick={() => void ejecutar(t, a.accion)}
                      >
                        {a.texto}
                      </button>
                    ))}
                    {puedeMover && (
                      <button className="enlace" onClick={() => setMoviendo(moviendo === t.id ? null : t.id)}>
                        Reprogramar
                      </button>
                    )}
                    {tienePermiso('AUD_CAMBIOS') && (
                      <button className="enlace" onClick={() => setHistorial(t.id)}>
                        Historial
                      </button>
                    )}
                    {/* La acción principal va en su propia línea, debajo de los enlaces */}
                    {((aVerificar && tienePermiso('COB_VERIFICAR_TRANSFERENCIA')) || puedeCobrar) && (
                      <div className="turno-accion-principal">
                        {aVerificar && tienePermiso('COB_VERIFICAR_TRANSFERENCIA') && (
                          <button
                            className="boton boton-secundario boton-chico"
                            disabled={ocupado === t.id}
                            onClick={() => void transferenciaRecibida(t)}
                          >
                            Llegó la transferencia
                            <Flecha />
                          </button>
                        )}
                        {puedeCobrar && (
                          <button className="boton boton-secundario boton-chico" onClick={() => setCobrando(t)}>
                            {t.estado === 'PENDIENTE' ? 'Vino' : 'Cobrar'}
                            <Flecha />
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}
                {moviendo === t.id && (
                  <div className="turno-reprogramar">
                    <FormReprogramar
                      turno={t}
                      alTerminar={(nueva) => {
                        setMoviendo(null)
                        setAviso({
                          nombre: t.cliente.nombre,
                          telefono: t.cliente.telefono,
                          texto: mensajeReprogramado(t.cliente.nombre, nueva),
                        })
                      }}
                      alCancelar={() => setMoviendo(null)}
                    />
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}

      {/* "Nuevo turno" del encabezado abre este panel con ?nuevo=1 */}
      {creando && usuario?.profesionalId && (
        <NuevoTurno
          profesionalId={usuario.profesionalId}
          diaInicial={dia}
          onCerrar={cerrarNuevo}
          onCreado={(fecha) => {
            cerrarNuevo()
            recargar()
            setDia(fecha)
          }}
        />
      )}

      {historial && <HistorialTurno turnoId={historial} onCerrar={() => setHistorial(null)} />}

      {cobrando && (
        <RegistrarCobro
          turno={cobrando}
          onCerrar={() => setCobrando(null)}
          onCobrado={() => {
            setCobrando(null)
            recargar()
          }}
        />
      )}
    </section>
  )
}
