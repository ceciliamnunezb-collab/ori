// Campanita del encabezado: cuántos turnos esperan confirmación (los que
// piden las clientas desde el portal). Al tocarla, la lista con Confirmar y
// Rechazar ahí mismo, y el WhatsApp de la clienta para escribirle.
// Se actualiza sola cada minuto y al volver a la pestaña.
import { useCallback, useEffect, useState } from 'react'
import { Bell } from 'lucide-react'
import { PanelLateral } from './PanelLateral'
import { FormReprogramar } from './FormReprogramar'
import { useSesion } from '../sesion/contexto'
import { AvisoError } from './Avisos'
import { ErrorApi } from '../api/cliente'
import { cambiarEstado, duracion, EVENTO_TURNOS, hora, traerPendientes, type Accion, type TurnoAgenda } from '../api/agenda'
import { enlaceWhatsapp, telefonoLegible } from '../api/negocio'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']
const fecha = (iso: string) => {
  const f = new Date(iso)
  return `${DIAS[f.getDay()]} ${f.getDate()} de ${MESES[f.getMonth()]}`
}

export function Pendientes() {
  const [turnos, setTurnos] = useState<TurnoAgenda[]>([])
  const [abierto, setAbierto] = useState(false)
  const [ocupado, setOcupado] = useState<string | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [moviendo, setMoviendo] = useState<string | null>(null) // turno que se reprograma
  const { tienePermiso } = useSesion()

  const cargar = useCallback(() => {
    traerPendientes()
      .then(setTurnos)
      .catch(() => undefined) // si falla, se reintenta en el próximo minuto
  }, [])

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
      setTurnos((t) => t.filter((x) => x.id !== turno.id))
      // la agenda, si está abierta, se vuelve a pedir
      window.dispatchEvent(new Event(EVENTO_TURNOS))
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo actualizar el turno.'])
    } finally {
      setOcupado(null)
    }
  }

  const cerrar = useCallback(() => setAbierto(false), [])
  const cantidad = turnos.length

  return (
    <>
      <button
        type="button"
        className="campanita"
        onClick={() => setAbierto(true)}
        aria-label={cantidad ? `${cantidad} turno${cantidad > 1 ? 's' : ''} para confirmar` : 'No hay turnos para confirmar'}
      >
        <Bell size={22} strokeWidth={1.5} aria-hidden />
        {cantidad > 0 && <span className="campanita-numero">{cantidad > 9 ? '9+' : cantidad}</span>}
      </button>

      {abierto && (
        <PanelLateral rotulo="Para confirmar" titulo={cantidad ? 'Turnos pedidos' : 'Todo al día'} onCerrar={cerrar}>
          <AvisoError errores={errores} />
          {cantidad === 0 ? (
            <p className="pendientes-vacio">No hay turnos esperando confirmación.</p>
          ) : (
            <ul className="pendientes">
              {turnos.map((t) => (
                <li key={t.id}>
                  <p className="pendiente-cuando">
                    {fecha(t.fechaHora)} · {hora(t.fechaHora)} h
                  </p>
                  <p className="pendiente-nombre">{t.cliente.nombre}</p>
                  <p className="pendiente-detalle">
                    {t.servicios.map((s) => s.nombre).join(' + ') || 'Turno'} · {duracion(t.duracionMin)}
                  </p>
                  <p className="pendiente-detalle">
                    <a href={enlaceWhatsapp(t.cliente.telefono)} target="_blank" rel="noreferrer">
                      WhatsApp {telefonoLegible(t.cliente.telefono)}
                    </a>
                  </p>
                  {t.observaciones && <p className="pendiente-comentario">{t.observaciones}</p>}
                  <div className="pendiente-acciones">
                    <button type="button" className="boton boton-primario" disabled={ocupado === t.id} onClick={() => void ejecutar(t, 'confirmar')}>
                      Confirmar
                    </button>
                    <button type="button" className="boton boton-secundario" disabled={ocupado === t.id} onClick={() => void ejecutar(t, 'rechazar')}>
                      Rechazar
                    </button>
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
          )}
        </PanelLateral>
      )}
    </>
  )
}
