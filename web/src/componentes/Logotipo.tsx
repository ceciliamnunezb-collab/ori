// Firma de Ori: "ori" en minúscula con el punto de la i en ámbar.
// En negativo (sobre fondo oscuro) las letras van en crema.
export function Logotipo({ tamano = 36, negativo = false }: { tamano?: number; negativo?: boolean }) {
  return (
    <span className={`logotipo ${negativo ? 'logotipo-negativo' : ''}`} style={{ fontSize: tamano }} aria-label="Ori">
      or<span className="logotipo-i">ı</span>
    </span>
  )
}
