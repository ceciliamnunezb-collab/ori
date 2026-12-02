// Panel de notificaciones (RF-08, esquema híbrido): los recordatorios de
// turnos y los seguimientos después de un servicio. El sistema arma el
// mensaje; la profesional lo revisa, lo puede retocar y lo manda por
// WhatsApp con un clic. Al mandarlo queda registrada como Enviada.
import { useEffect, useState } from 'react'
import { ErrorApi } from '../../api/cliente'
import { DIAS, hora, MESES } from '../../api/agenda'
import { telefonoLegible } from '../../api/negocio'
import {
  enviarNotificacion,
  generarRecordatorios,
  TIPOS,
  traerNotificaciones,
  type Notificacion,
  type TipoNotificacion,
} from '../../api/notificaciones'
import { useSesion } from '../../sesion/contexto'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha, Ornamento } from '../../componentes/Ornamentos'

type Vista = 'hoy' | 'proximas' | 'enviadas'
const VISTAS: Record<Vista, string> = { hoy: 'Para enviar', proximas: 'Próximas', enviadas: 'Enviadas' }

const mensajes = (e: unknown, porDefecto: string) => (e instanceof ErrorApi ? e.errores : [porDefecto])

// "jueves 3 de diciembre, 10:00"
function fechaLarga(iso: string) {
  const d = new Date(iso)
  return `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}, ${hora(d)}`
}

export function Notificaciones() {
  const { tienePermiso } = useSesion()
  const [vista, setVista] = useState<Vista>('hoy')
  const [lista, setLista] = useState<Notificacion[] | null>(null)
  const [errores, setErrores] = useState<string[]>([])
  const [aviso, setAviso] = useState<string | null>(null)
  const [version, setVersion] = useState(0)
  const [generando, setGenerando] = useState(false)

  useEffect(() => {
    let vigente = true
    traerNotificaciones(vista)
      .then((l) => vigente && setLista(l))
      .catch((e) => vigente && setErrores(mensajes(e, 'No se pudieron traer las notificaciones.')))
    return () => {
      vigente = false
    }
  }, [vista, version])

  function cambiarVista(v: Vista) {
    setVista(v)
    setLista(null)
    setErrores([])
    setAviso(null)
  }

  async function generar() {
    setGenerando(true)
    setErrores([])
    try {
      const n = await generarRecordatorios()
      setAviso(n ? `Se armaron ${n} recordatorios nuevos.` : 'No hay turnos nuevos para recordar.')
      setVersion((v) => v + 1)
    } catch (e) {
      setErrores(mensajes(e, 'No se pudieron generar los recordatorios.'))
    } finally {
      setGenerando(false)
    }
  }

  // Agrupadas por tipo, en un orden fijo
  const grupos = (['RECORDATORIO', 'SEGUIMIENTO', 'CUMPLEANIOS'] as TipoNotificacion[])
    .map((t) => [t, (lista ?? []).filter((n) => n.tipo === t)] as const)
    .filter(([, l]) => l.length > 0)

  return (
    <section className="pagina">
      <p className="rotulo">Día a día</p>
      <div className="cabecera-abm">
        <h1 className="titular">Notificaciones</h1>
        {tienePermiso('NOT_GENERAR') && (
          <button className="boton boton-secundario" disabled={generando} onClick={() => void generar()}>
            {generando ? 'Buscando…' : 'Buscar turnos para recordar'}
            {!generando && <Flecha />}
          </button>
        )}
      </div>
      <Ornamento />
      <p className="bajada">
        Ori arma los mensajes de los recordatorios y de los seguimientos. Revisalos, cambiá lo que quieras y mandalos por
        WhatsApp.
      </p>

      <nav className="pestanas" aria-label="Vistas de las notificaciones">
        {(Object.keys(VISTAS) as Vista[]).map((v) => (
          <button
            key={v}
            type="button"
            className={v === vista ? 'pestana activa' : 'pestana'}
            aria-current={v === vista ? 'page' : undefined}
            onClick={() => cambiarVista(v)}
          >
            {VISTAS[v]}
          </button>
        ))}
      </nav>

      <AvisoError errores={errores} />
      {aviso && <p className="aviso-ok">{aviso}</p>}

      {lista === null && !errores.length && <p className="reprogramar-nota">Cargando…</p>}
      {lista?.length === 0 && (
        <p className="vacio">
          {vista === 'hoy'
            ? 'No hay mensajes para mandar ahora.'
            : vista === 'proximas'
              ? 'No hay mensajes programados para más adelante.'
              : 'Todavía no se mandó ningún mensaje.'}
        </p>
      )}

      {grupos.map(([tipo, items]) => (
        <section key={tipo} className="notificaciones-grupo">
          <h2 className="notificaciones-tipo">
            {TIPOS[tipo]} <small>{items.length}</small>
          </h2>
          <ul className="notificaciones">
            {items.map((n) => (
              <TarjetaNotificacion
                key={n.id}
                n={n}
                puedeEnviar={vista !== 'enviadas' && tienePermiso('NOT_ENVIAR')}
                alEnviar={() => setVersion((v) => v + 1)}
              />
            ))}
          </ul>
        </section>
      ))}
    </section>
  )
}

function TarjetaNotificacion({ n, puedeEnviar, alEnviar }: { n: Notificacion; puedeEnviar: boolean; alEnviar: () => void }) {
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
      <p className="notificacion-fecha">
        {n.estado === 'ENVIADA' && n.fechaEnvio
          ? `Enviada el ${fechaLarga(n.fechaEnvio)}`
          : `Para mandar desde el ${fechaLarga(n.fechaProgramada)}`}
      </p>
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
