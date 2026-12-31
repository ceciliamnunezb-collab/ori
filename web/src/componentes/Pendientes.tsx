// Campanita del encabezado, con dos grupos:
// - Nuevos turnos: los que piden las clientas desde el portal y todavía no
//   empezaron (Confirmar, Rechazar, Reprogramar).
// - Turnos sin cerrar: los que ya empezaron y nadie cerró (Cobrar o "No vino";
//   "Vino" si el pedido nunca se confirmó). Solo para quien puede cobrar.
// El número suma lo que ese usuario puede resolver. Se actualiza sola cada
// minuto y al volver a la pestaña.
import { useCallback, useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { PanelLateral } from './PanelLateral'
import { Ornamento } from './Ornamentos'
import { FormReprogramar } from './FormReprogramar'
import { useSesion } from '../sesion/contexto'
import { AvisoError } from './Avisos'
import { ErrorApi } from '../api/cliente'
import {
  cambiarEstado,
  duracion,
  EVENTO_TURNOS,
  hora,
  mismoDia,
  traerPendientes,
  traerSinCerrar,
  type Accion,
  type TurnoAgenda,
} from '../api/agenda'
import { enlaceWhatsapp, telefonoLegible } from '../api/negocio'
import { RegistrarCobro } from '../paginas/agenda/RegistrarCobro'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const fecha = (iso: string) => {
  const f = new Date(iso)
  if (mismoDia(f, new Date())) return 'hoy'
  return `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`
}

export function Pendientes() {
  const [nuevos, setNuevos] = useState<TurnoAgenda[]>([])
  const [sinCerrar, setSinCerrar] = useState<TurnoAgenda[]>([])
  const [abierto, setAbierto] = useState(false)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [moviendo, setMoviendo] = useState<string | null>(null) // turno que se reprograma
  const [cobrando, setCobrando] = useState<TurnoAgenda | null>(null)
  const { tienePermiso } = useSesion()
  const puedeCerrar = tienePermiso('COB_REGISTRAR')
  const puedeResolver = tienePermiso(['TUR_CONFIRMAR', 'TUR_RECHAZAR'])

  const cargar = useCallback(() => {
    if (puedeResolver) {
      traerPendientes()
        .then(setNuevos)
        .catch(() => undefined) // si falla, se reintenta en el próximo minuto
    }
    if (puedeCerrar) {
      traerSinCerrar()
        .then(setSinCerrar)
        .catch(() => undefined)
    }
  }, [puedeCerrar, puedeResolver])

  useEffect(() => {
    cargar()
    const cadaMinuto = setInterval(cargar, 60_000)
    const alVolver = () => document.visibilityState === 'visible' && cargar()
    document.addEventListener('visibilitychange', alVolver)
    window.addEventListener(EVENTO_TURNOS, cargar)
    return () => {
      clearInterval(cadaMinuto)
      document.removeEventListener('visibilitychange', alVolver)
      window.removeEventListener(EVENTO_TURNOS, cargar)
    }
  }, [cargar])

  async function ejecutar(turno: TurnoAgenda, accion: Accion) {
    setOcupado(turno.id)
    setErrores([])
    try {
      await cambiarEstado(turno.id, accion)
      setNuevos((t) => t.filter((x) => x.id !== turno.id))
      setSinCerrar((t) => t.filter((x) => x.id !== turno.id))
      // la agenda, si está abierta, se vuelve a pedir
      window.dispatchEvent(new Event(EVENTO_TURNOS))
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo actualizar el turno.'])
    } finally {
      setOcupado(null)
    }
  }

  const cerrar = useCallback(() => setAbierto(false), [])
  const porCerrar = puedeCerrar ? sinCerrar : []
  const cantidad = nuevos.length + porCerrar.length

  const encabezado = (t: TurnoAgenda) => (
    <>
      <p className="pendiente-cuando">
        {fecha(t.fechaHora)} · {hora(t.fechaHora)} h
      </p>
      <p className="pendiente-nombre">
        {t.cliente.nombre}
        {t.estado === 'PENDIENTE' && porCerrar.includes(t) && <span className="pendiente-marca">Sin confirmar</span>}
      </p>
      <p className="pendiente-detalle">
        {t.servicios.map((s) => s.nombre).join(' + ') || 'Turno'} · {duracion(t.duracionMin)}
      </p>
    </>
  )

  return (
    <>
      <button
        type="button"
        className="campanita"
        onClick={() => setAbierto(true)}
        aria-label={cantidad ? `${cantidad} turno${cantidad > 1 ? 's' : ''} para resolver` : 'No hay turnos para resolver'}
      >
        <Bell size={22} strokeWidth={1.5} aria-hidden />
        {cantidad > 0 && <span className="campanita-numero">{cantidad > 9 ? '9+' : cantidad}</span>}
      </button>

      {abierto && (
        <PanelLateral titulo="Turnos para resolver" conTitulo={false} onCerrar={cerrar}>
          <AvisoError errores={errores} />

          {nuevos.length > 0 && (
            <section className="pendientes-grupo">
              <h2 className="panel-titulo">
                Nuevos turnos <span className="pendientes-cantidad">{nuevos.length}</span>
              </h2>
              <Ornamento />
              <ul className="pendientes">
                {nuevos.map((t) => (
                  <li key={t.id}>
                    {encabezado(t)}
                    <p className="pendiente-detalle">
                      <a href={enlaceWhatsapp(t.cliente.telefono)} target="_blank" rel="noreferrer">
                        WhatsApp {telefonoLegible(t.cliente.telefono)}
                      </a>
                    </p>
                    {t.observaciones && <p className="pendiente-comentario">{t.observaciones}</p>}
                    <div className="pendiente-acciones">
                      {tienePermiso('TUR_CONFIRMAR') && (
                        <button type="button" className="boton boton-primario" disabled={ocupado === t.id} onClick={() => void ejecutar(t, 'confirmar')}>
                          Confirmar
                        </button>
                      )}
                      {tienePermiso('TUR_RECHAZAR') && (
                        <button type="button" className="boton boton-secundario" disabled={ocupado === t.id} onClick={() => void ejecutar(t, 'rechazar')}>
                          Rechazar
                        </button>
                      )}
                      {tienePermiso('TUR_REPROGRAMAR') && moviendo !== t.id && (
                        <button type="button" className="enlace" onClick={() => setMoviendo(t.id)}>
                          Reprogramar
                        </button>
                      )}
                    </div>
                    {moviendo === t.id && (
                      <FormReprogramar
                        turno={t}
                        alTerminar={() => {
                          setMoviendo(null)
                          cargar()
                        }}
                        alCancelar={() => setMoviendo(null)}
                      />
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {porCerrar.length > 0 && (
            <section className="pendientes-grupo">
              <h2 className="panel-titulo">
                Turnos sin cerrar <span className="pendientes-cantidad">{porCerrar.length}</span>
              </h2>
              <Ornamento />
              <ul className="pendientes">
                {porCerrar.map((t) => (
                  <li key={t.id}>
                    {encabezado(t)}
                    <div className="pendiente-acciones">
                      <button
                        type="button"
                        className="boton boton-primario"
                        disabled={ocupado === t.id}
                        onClick={() => {
                          setAbierto(false)
                          setCobrando(t)
                        }}
                      >
                        {t.estado === 'PENDIENTE' ? 'Vino' : 'Cobrar'}
                      </button>
                      {tienePermiso('TUR_INASISTENCIA') && (
                        <button
                          type="button"
                          className="boton boton-secundario"
                          disabled={ocupado === t.id}
                          onClick={() => void ejecutar(t, 'inasistencia')}
                        >
                          No vino
                        </button>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {cantidad === 0 && (
            <section className="pendientes-grupo">
              <h2 className="panel-titulo">Todo al día</h2>
              <Ornamento />
              <p className="pendientes-vacio">No hay turnos para resolver.</p>
            </section>
          )}
        </PanelLateral>
      )}

      {cobrando && (
        <RegistrarCobro
          turno={cobrando}
          onCerrar={() => setCobrando(null)}
          onCobrado={() => {
            setCobrando(null)
            setSinCerrar((t) => t.filter((x) => x.id !== cobrando.id))
            window.dispatchEvent(new Event(EVENTO_TURNOS))
          }}
        />
      )}
    </>
  )
}
