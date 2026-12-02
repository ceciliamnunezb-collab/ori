// Registrar el cobro de un turno atendido (ECU-02): al cobrarlo, el turno
// queda completado. Para los servicios "a consultar" se informa el precio
// cobrado (RN-29); el importe se sugiere y se puede corregir.
import { useState, type FormEvent } from 'react'
import { ErrorApi } from '../../api/cliente'
import { duracion, hora, pesos, registrarCobro, type TurnoAgenda } from '../../api/agenda'
import { Campo } from '../../componentes/Campo'
import { CampoTexto } from '../../componentes/CampoTexto'
import { AvisoError } from '../../componentes/Avisos'
import { Flecha } from '../../componentes/Ornamentos'
import { PanelLateral } from '../../componentes/PanelLateral'

interface Props {
  turno: TurnoAgenda
  onCerrar: () => void
  onCobrado: () => void
}

export function RegistrarCobro({ turno, onCerrar, onCobrado }: Props) {
  const aConsultar = turno.servicios.filter((s) => s.precio === null)
  const [informados, setInformados] = useState<Record<string, string>>({})
  const [importeEditado, setImporteEditado] = useState<string | null>(null)
  const [medioPago, setMedioPago] = useState<'EFECTIVO' | 'TRANSFERENCIA'>('EFECTIVO')
  const [verificada, setVerificada] = useState(false)
  const [seguimiento, setSeguimiento] = useState(false)
  const [detalle, setDetalle] = useState('')
  const [errores, setErrores] = useState<string[]>([])
  const [enviando, setEnviando] = useState(false)

  const sugerido = turno.servicios.reduce(
    (t, s) => t + (s.precio ?? (Number(informados[s.servicioId]) || 0)),
    0,
  )
  const importe = importeEditado ?? String(sugerido || '')

  async function enviar(e: FormEvent) {
    e.preventDefault()
    setEnviando(true)
    setErrores([])
    try {
      await registrarCobro(turno.id, {
        importe: Number(importe),
        medioPago,
        transferenciaVerificada: medioPago === 'TRANSFERENCIA' && verificada,
        preciosInformados: aConsultar
          .filter((s) => informados[s.servicioId])
          .map((s) => ({ servicioId: s.servicioId, precio: Number(informados[s.servicioId]) })),
        requiereSeguimiento: seguimiento,
        detalleServicio: detalle.trim() || undefined,
      })
      onCobrado()
    } catch (error) {
      setErrores(error instanceof ErrorApi ? error.errores : ['No se pudo registrar el cobro.'])
    } finally {
      setEnviando(false)
    }
  }

  return (
    <PanelLateral rotulo="Cobro del turno" titulo={turno.cliente.nombre} onCerrar={onCerrar}>
      <p className="resumen">
        {hora(turno.fechaHora)} a {hora(turno.fin)} · {duracion(turno.duracionMin)}
      </p>
      <ul className="detalle-servicios">
        {turno.servicios.map((s) => (
          <li key={s.servicioId}>
            <span>{s.nombre}</span>
            <span>{s.precio === null ? 'a consultar' : pesos(s.precio)}</span>
          </li>
        ))}
      </ul>

      <form onSubmit={enviar} className="formulario">
        <AvisoError errores={errores} />

        {aConsultar.map((s) => (
          <Campo
            key={s.servicioId}
            etiqueta={`Precio de ${s.nombre}`}
            type="number"
            min={0}
            inputMode="numeric"
            value={informados[s.servicioId] ?? ''}
            onChange={(e) => setInformados({ ...informados, [s.servicioId]: e.target.value })}
          />
        ))}

        <Campo
          etiqueta="Importe cobrado"
          type="number"
          min={1}
          inputMode="numeric"
          required
          ayuda={sugerido ? `Sugerido: ${pesos(sugerido)}` : undefined}
          value={importe}
          onChange={(e) => setImporteEditado(e.target.value)}
        />

        <fieldset className="opciones">
          <legend className="campo-rotulo">Medio de pago</legend>
          {(['EFECTIVO', 'TRANSFERENCIA'] as const).map((m) => (
            <label key={m} className="opcion">
              <input type="radio" name="medio" checked={medioPago === m} onChange={() => setMedioPago(m)} />
              <span className="opcion-nombre">{m === 'EFECTIVO' ? 'Efectivo' : 'Transferencia'}</span>
            </label>
          ))}
          {medioPago === 'TRANSFERENCIA' && (
            <label className="opcion">
              <input type="checkbox" checked={verificada} onChange={(e) => setVerificada(e.target.checked)} />
              <span className="opcion-nombre">La transferencia ya llegó</span>
            </label>
          )}
          {medioPago === 'TRANSFERENCIA' && !verificada && (
            <p className="ayuda">Si todavía no llegó, dejalo sin tildar: queda en la agenda como transferencia a verificar.</p>
          )}
        </fieldset>

        <CampoTexto
          etiqueta="Qué se hizo"
          placeholder="Fórmula, productos, cambios… (opcional)"
          ayuda="Queda en la ficha de la clienta para la próxima visita."
          maxLength={2000}
          value={detalle}
          onChange={(e) => setDetalle(e.target.value)}
        />

        <label className="opcion">
          <input type="checkbox" checked={seguimiento} onChange={(e) => setSeguimiento(e.target.checked)} />
          <span className="opcion-nombre">Escribirle después para saber cómo le fue</span>
        </label>

        <button className="boton boton-principal" disabled={enviando}>
          {enviando ? 'Guardando…' : 'Registrar cobro'}
          {!enviando && <Flecha />}
        </button>
      </form>
    </PanelLateral>
  )
}
