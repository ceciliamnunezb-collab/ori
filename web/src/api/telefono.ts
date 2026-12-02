// Copia de la regla del backend (src/clientes/domain/telefono.ts, RN-17),
// para avisar en el momento si el WhatsApp está mal escrito. La API vuelve a
// validarlo igual: esta copia solo mejora el aviso.
export type TelefonoNormalizado =
  | { ok: true; valor: string }
  | { ok: false; error: string }

const MENSAJE =
  'El teléfono no es válido: escribilo con la característica, por ejemplo 341 555 1234.'

export function normalizarTelefono(entrada: string): TelefonoNormalizado {
  const texto = (entrada ?? '').trim()
  let digitos = texto.replace(/\D/g, '')
  if (!digitos) return { ok: false, error: 'El teléfono es obligatorio.' }

  // Internacional que no es de Argentina: se respeta
  if (texto.startsWith('+') && !digitos.startsWith('54')) {
    return digitos.length >= 8 && digitos.length <= 15
      ? { ok: true, valor: `+${digitos}` }
      : { ok: false, error: MENSAJE }
  }

  if (digitos.startsWith('54')) {
    digitos = digitos.slice(2)
    if (digitos.startsWith('9')) digitos = digitos.slice(1)
  }
  if (digitos.startsWith('0')) digitos = digitos.slice(1)

  // Con el 15 son 12 dígitos: se saca el 15 que sigue a la característica
  // (2, 3 o 4 dígitos según la zona: 11 Buenos Aires, 341 Rosario, 3464…)
  if (digitos.length === 12) {
    for (const largo of [2, 3, 4]) {
      if (digitos.slice(largo, largo + 2) === '15') {
        digitos = digitos.slice(0, largo) + digitos.slice(largo + 2)
        break
      }
    }
  }

  return digitos.length === 10
    ? { ok: true, valor: `+549${digitos}` }
    : { ok: false, error: MENSAJE }
}
