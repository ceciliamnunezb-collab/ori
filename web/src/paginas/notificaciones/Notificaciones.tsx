// Panel de notificaciones (RF-08, esquema híbrido): los recordatorios de
// turnos y los seguimientos después de un servicio. El sistema arma el
// mensaje; la profesional lo revisa, lo puede retocar y lo manda por
// WhatsApp con un clic. Al mandarlo queda registrada como Enviada.
import { useEffect, useState } from 'react'
import { ErrorApi } from '../../api/cliente'
import { DIAS, hora, MESES } from '../../api/agenda'
import { telefonoLegible } from '../../api/negocio'
import { enviarNotificacion, traerNotificaciones, type Notificacion, type TipoNotificacion } from '../../api/notificaciones'
import { useSesion } from '../../sesion/contexto'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'

// Pestañas por tipo; cada una muestra primero lo que ya se puede mandar y,
// al final, los próximos en gris
type Vista = 'RECORDATORIO' | 'SEGUIMIENTO' | 'ENVIADAS'
const VISTAS: Record<Vista, string> = { RECORDATORIO: 'Recordatorios', SEGUIMIENTO: 'Seguimientos', ENVIADAS: 'Enviados' }

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

// "jueves 3 de diciembre, 10:00"
function fechaLarga(iso: string) {
  const d = new Date(iso)
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}, ${hora(d)}`
}

// "31/12"
function fechaCorta(iso: string) {
  const d = new Date(iso)
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`
}

type Listas = { hoy: Notificacion[]; proximas: Notificacion[]; enviadas: Notificacion[] }

export function Notificaciones() {
  const { tienePermiso } = useSesion()
  const [vista, setVista] = useState<Vista>('RECORDATORIO')
  const [listas, setListas] = useState<Listas | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [version, setVersion] = useState(0)

  // Al abrir el panel la API pone al día los recordatorios
  useEffect(() => {
    let vigente = true
    Promise.all([traerNotificaciones('hoy'), traerNotificaciones('proximas'), traerNotificaciones('enviadas')])
      .then(([hoy, proximas, enviadas]) => vigente && setListas({ hoy, proximas, enviadas }))
      .catch((e) => vigente && setErrores(mensajes(e, 'No se pudieron traer las notificaciones.')))
    return () => {
      vigente = false
    }
  }, [version])

  const delTipo = (l: Notificacion[], tipo: TipoNotificacion) => l.filter((n) => n.tipo === tipo)
  const paraMandar = (v: Vista) => (listas && v !== 'ENVIADAS' ? delTipo(listas.hoy, v) : [])
  const proximos = vista !== 'ENVIADAS' && listas ? delTipo(listas.proximas, vista) : []
  const cantidad = (v: Vista) => (v === 'ENVIADAS' ? 0 : paraMandar(v).length)
  const actuales = vista === 'ENVIADAS' ? (listas?.enviadas ?? []) : paraMandar(vista)
  const recargar = () => setVersion((v) => v + 1)

  return (
    <section className="pagina">
      <p className="rotulo">Día a día</p>
      <h1 className="titular">Notificaciones</h1>
      <Ornamento />

      <nav className="pestanas" aria-label="Notificaciones">
        {(Object.keys(VISTAS) as Vista[]).map((v) => (
          <button
            key={v}
            type="button"
            className={v === vista ? 'pestana activa' : 'pestana'}
            aria-current={v === vista ? 'page' : undefined}
            onClick={() => setVista(v)}
          >
            {VISTAS[v]}
            {cantidad(v) > 0 && <small className="pestana-cantidad">{cantidad(v)}</small>}
          </button>
        ))}
      </nav>

      <AvisoError errores={errores} />

      {listas === null && !errores.length && <p className="reprogramar-nota">Cargando…</p>}
      {listas && actuales.length === 0 && proximos.length === 0 && (
        <p className="vacio">{vista === 'ENVIADAS' ? 'Todavía no se mandó ningún mensaje.' : 'No hay mensajes para mandar.'}</p>
      )}

      {actuales.length > 0 && (
        <ul className="notificaciones">
          {actuales.map((n) => (
            <TarjetaNotificacion
              key={n.id}
              n={n}
              puedeEnviar={vista !== 'ENVIADAS' && tienePermiso('NOT_ENVIAR')}
              alEnviar={recargar}
            />
          ))}
        </ul>
      )}

      {proximos.length > 0 && (
        <section className="notificaciones-grupo notificaciones-proximas">
          <h2 className="notificaciones-tipo">Próximos</h2>
          <ul className="notificaciones">
            {proximos.map((n) => (
              <TarjetaNotificacion key={n.id} n={n} proximo puedeEnviar={false} alEnviar={recargar} />
            ))}
          </ul>
        </section>
      )}
    </section>
  )
}

function TarjetaNotificacion({
  n,
  puedeEnviar,
  alEnviar,
  proximo = false,
}: {
  n: Notificacion
  puedeEnviar: boolean
  alEnviar: () => void
  proximo?: boolean
}) {
  const [mensaje, setMensaje] = useState(n.mensaje)
  const [enviando, setEnviando] = useState(false)
  const [errores, setErrores] = useState<string[]>([])

  async function enviar() {
    // La pestaña se abre ya, con el clic: si se abre después de esperar a
    // la API, el navegador del celu la bloquea
    const ventana = window.open('', '_blank')
    setEnviando(true)
    setErrores([])
    try {
      const enlace = await enviarNotificacion(n.id, mensaje)
      if (ventana) ventana.location.href = enlace
      else window.location.href = enlace
      alEnviar()
    } catch (e) {
      ventana?.close()
      setErrores(mensajes(e, 'No se pudo enviar la notificación.'))
    } finally {
      setEnviando(false)
    }
  }

  return (
    <li className="notificacion">
      <div className="notificacion-cabecera">
        <span className="notificacion-cliente">{n.cliente.nombre}</span>
        <span className="notificacion-telefono">{telefonoLegible(n.cliente.telefono)}</span>
      </div>
      {n.estado === 'ENVIADA' && n.fechaEnvio && <p className="notificacion-fecha">Enviada el {fechaLarga(n.fechaEnvio)}</p>}
      {proximo && (
        <p className="notificacion-fecha">Disponible a partir del {fechaCorta(n.fechaProgramada)}</p>
      )}
      <AvisoError errores={errores} />
      {puedeEnviar ? (
        <>
          <label className="sr-only" htmlFor={`msj-${n.id}`}>
            Mensaje para {n.cliente.nombre}
          </label>
          <textarea
            id={`msj-${n.id}`}
            className="notificacion-mensaje"
            rows={4}
            maxLength={1000}
            value={mensaje}
            onChange={(e) => setMensaje(e.target.value)}
          />
          <button
            className="boton boton-principal boton-chico"
            disabled={enviando || !mensaje.trim()}
            onClick={() => void enviar()}
          >
            {enviando ? 'Abriendo WhatsApp…' : 'Enviar por WhatsApp'}
            {!enviando && <Flecha />}
          </button>
        </>
      ) : (
        <p className="notificacion-texto">{n.mensaje}</p>
      )}
    </li>
  )
}
