// Historial de cambios de los datos de una clienta (auditoría): quién la
// cargó, quién cambió su teléfono o su email, con el valor anterior.
import { useEffect, useState } from 'react'
import { ErrorApi } from '../api/cliente'
import { historialCliente, type EventoCliente } from '../api/auditoria'
import { AvisoError } from './Avisos'
import { LineaTiempo } from './LineaTiempo'
import { PanelLateral } from './PanelLateral'

export function HistorialCliente({ clienteId, nombre, onCerrar }: { clienteId: string; nombre: string; onCerrar: () => void }) {
  const [eventos, setEventos] = useState<EventoCliente[] | null>(null)
  const [errores, setErrores] = useState<string[]>([])

  useEffect(() => {
    historialCliente(clienteId)
      .then((r) => setEventos(r.eventos))
      .catch((e) => setErrores(e instanceof ErrorApi ? e.errores : ['No se pudo traer el historial.']))
  }, [clienteId])

  return (
    <PanelLateral rotulo="Historial de cambios" titulo={nombre} onCerrar={onCerrar}>
      <AvisoError errores={errores} />
      {eventos && <LineaTiempo eventos={eventos} />}
      {eventos && eventos.length === 0 && (
        <p className="opcion-detalle">Esta clienta se cargó antes de la auditoría: todavía no tiene cambios registrados.</p>
      )}
    </PanelLateral>
  )
}
