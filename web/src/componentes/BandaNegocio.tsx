// Banda oscura al final de cada pantalla, antes del pie: los datos del
// negocio (contacto, dónde está y el horario de hoy, redes). No repite el
// menú. El horario de toda la semana no se lista: si cada día es distinto
// queda una lista larga; se muestra solo el de hoy.
// Solo muestra lo que está cargado; si no hay nada, no aparece (y a quien
// administra le indica dónde cargarlo).
import { Clock, Mail, MapPin } from 'lucide-react'
import { useEffect, useState, type ReactNode } from 'react'
import { siInstagram, siThreads, siWhatsapp } from 'simple-icons'
import { Link } from 'react-router'
import { enlaceMapa, enlaceWhatsapp, telefonoLegible, traerNegocio, type Negocio } from '../api/negocio'
import { useSesion } from '../sesion/contexto'
import { EVENTO_NEGOCIO } from '../api/negocio'

const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

function Marca() {
  // La línea con el anillo de Ori, debajo de cada título
  return (
    <svg className="banda-marca" width="44" height="10" viewBox="0 0 44 10" aria-hidden="true">
      <line x1="0" y1="5" x2="16" y2="5" stroke="currentColor" strokeWidth="1" />
      <circle cx="22" cy="5" r="3.5" fill="none" stroke="currentColor" strokeWidth="1" />
      <circle cx="22" cy="5" r="1.2" fill="currentColor" />
      <line x1="28" y1="5" x2="44" y2="5" stroke="currentColor" strokeWidth="1" />
    </svg>
  )
}

// Ícono de una red (WhatsApp, Instagram, Threads), del paquete simple-icons
function IconoRed({ icono }: { icono: { title: string; path: string } }) {
  return (
    <svg className="banda-icono" viewBox="0 0 24 24" aria-hidden="true">
      <path d={icono.path} fill="currentColor" />
    </svg>
  )
}

// Un dato de la banda: el símbolo y el texto (con enlace si corresponde)
function Dato({ icono, etiqueta, href, children }: { icono: ReactNode; etiqueta: string; href?: string; children: ReactNode }) {
  const contenido = (
    <>
      {icono}
      <span className="sr-solo">{etiqueta}: </span>
      <span>{children}</span>
    </>
  )
  return (
    <p className="banda-dato">
      {href ? (
        <a href={href} target={href.startsWith('mailto:') ? undefined : '_blank'} rel="noreferrer">
          {contenido}
        </a>
      ) : (
        contenido
      )}
    </p>
  )
}

const ICONO_LINEA = { size: 17, strokeWidth: 1.5, className: 'banda-icono', 'aria-hidden': true } as const

// Sin "datos" los pide a la API (pantallas internas); el portal público se
// los pasa ya cargados.
export function BandaNegocio({ datos }: { datos?: Negocio } = {}) {
  const { tienePermiso } = useSesion()
  const [pedido, setNegocio] = useState<Negocio | null | undefined>(undefined)
  const negocio = datos ?? pedido
  const [dia] = useState(() => new Date().getDay())

  // Se vuelve a pedir cuando se guardan los datos en Configuración
  useEffect(() => {
    if (datos) return
    const cargar = () =>
      traerNegocio()
        .then(setNegocio)
        .catch(() => setNegocio(null))
    void cargar()
    window.addEventListener(EVENTO_NEGOCIO, cargar)
    return () => window.removeEventListener(EVENTO_NEGOCIO, cargar)
  }, [datos])

  if (!negocio) return null
  const contacto = negocio.telefono || negocio.email
  const hayHorario = negocio.horarioPorDia.some(Boolean)
  const hoy = negocio.horarioPorDia[dia]
  const lugar = negocio.direcciones.length > 0 || hayHorario
  const redes = negocio.instagram || negocio.threads

  if (!contacto && !lugar && !redes) {
    return tienePermiso('AGE_CONFIGURAR') ? (
      <section className="banda-negocio banda-vacia">
        <p>
          Acá se van a ver el contacto, la dirección y el horario del negocio.{' '}
          <Link to="/agenda/configuracion">Cargalos en Configuración de la agenda</Link>.
        </p>
      </section>
    ) : null
  }

  return (
    <section className="banda-negocio" aria-label="Datos del negocio">
      <div className="banda-columnas">
        {contacto && (
          <div>
            <h2>Turnos y consultas</h2>
            <Marca />
            {negocio.telefono && (
              <Dato icono={<IconoRed icono={siWhatsapp} />} etiqueta="WhatsApp" href={enlaceWhatsapp(negocio.telefono)}>
                {telefonoLegible(negocio.telefono)}
              </Dato>
            )}
            {negocio.email && (
              <Dato icono={<Mail {...ICONO_LINEA} />} etiqueta="Email" href={`mailto:${negocio.email}`}>
                {negocio.email}
              </Dato>
            )}
          </div>
        )}
        {lugar && (
          <div>
            <h2>Dónde y cuándo</h2>
            <Marca />
            {negocio.direcciones.map((d) => (
              <Dato key={d.direccion} icono={<MapPin {...ICONO_LINEA} />} etiqueta="Dirección" href={enlaceMapa(d.direccion)}>
                {d.direccion}
                {d.aclaracion && <span className="banda-aclaracion">{d.aclaracion}</span>}
              </Dato>
            ))}
            {hayHorario && (
              <Dato icono={<Clock {...ICONO_LINEA} />} etiqueta="Horario">
                Hoy, {DIAS[dia]}: {hoy ?? 'cerrado'}
              </Dato>
            )}
          </div>
        )}
        {redes && (
          <div>
            <h2>Seguinos</h2>
            <Marca />
            {negocio.instagram && (
              <Dato icono={<IconoRed icono={siInstagram} />} etiqueta="Instagram" href={`https://www.instagram.com/${negocio.instagram}/`}>
                @{negocio.instagram}
              </Dato>
            )}
            {negocio.threads && (
              <Dato icono={<IconoRed icono={siThreads} />} etiqueta="Threads" href={`https://www.threads.com/@${negocio.threads}`}>
                @{negocio.threads}
              </Dato>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
