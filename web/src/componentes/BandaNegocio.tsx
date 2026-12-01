// Banda oscura al final de cada pantalla, antes del pie: los datos del
// negocio (contacto, dónde está y su horario, redes). No repite el menú.
// Solo muestra lo que está cargado; si no hay nada, no aparece (y a quien
// administra le indica dónde cargarlo).
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { enlaceMapa, enlaceWhatsapp, telefonoLegible, traerNegocio, type Negocio } from '../api/negocio'
import { useSesion } from '../sesion/contexto'
import { EVENTO_NEGOCIO } from '../api/negocio'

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

export function BandaNegocio() {
  const { tienePermiso } = useSesion()
  const [negocio, setNegocio] = useState<Negocio | null | undefined>(undefined)

  // Se vuelve a pedir cuando se guardan los datos en Configuración
  useEffect(() => {
    const cargar = () =>
      traerNegocio()
        .then(setNegocio)
        .catch(() => setNegocio(null))
    void cargar()
    window.addEventListener(EVENTO_NEGOCIO, cargar)
    return () => window.removeEventListener(EVENTO_NEGOCIO, cargar)
  }, [])

  if (!negocio) return null
  const contacto = negocio.telefono || negocio.email
  const lugar = negocio.direccion || negocio.horario.length > 0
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
      {negocio.nombreNegocio && <p className="banda-nombre">{negocio.nombreNegocio}</p>}
      <div className="banda-columnas">
        {contacto && (
          <div>
            <h2>Turnos y consultas</h2>
            <Marca />
            {negocio.telefono && (
              <p>
                <a href={enlaceWhatsapp(negocio.telefono)} target="_blank" rel="noreferrer">
                  WhatsApp {telefonoLegible(negocio.telefono)}
                </a>
              </p>
            )}
            {negocio.email && (
              <p>
                <a href={`mailto:${negocio.email}`}>{negocio.email}</a>
              </p>
            )}
          </div>
        )}
        {lugar && (
          <div>
            <h2>Dónde y cuándo</h2>
            <Marca />
            {negocio.direccion && (
              <p>
                <a href={enlaceMapa(negocio.direccion)} target="_blank" rel="noreferrer">
                  {negocio.direccion}
                </a>
              </p>
            )}
            {negocio.horario.map((h) => (
              <p key={h}>{h}</p>
            ))}
          </div>
        )}
        {redes && (
          <div>
            <h2>Seguinos</h2>
            <Marca />
            {negocio.instagram && (
              <p>
                <a href={`https://www.instagram.com/${negocio.instagram}/`} target="_blank" rel="noreferrer">
                  Instagram @{negocio.instagram}
                </a>
              </p>
            )}
            {negocio.threads && (
              <p>
                <a href={`https://www.threads.com/@${negocio.threads}`} target="_blank" rel="noreferrer">
                  Threads @{negocio.threads}
                </a>
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
