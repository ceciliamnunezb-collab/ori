// Copia de la regla del backend (src/clientes/domain/telefono.ts, RN-17),
// para avisar en el momento si el WhatsApp está mal escrito. La API vuelve a
// validarlo igual: esta copia solo mejora el aviso.
export type TelefonoNormalizado =
  | { ok: true; valor: string }
  | { ok: false; error: string }

const MENSAJE =
  'El teléfono no es válido: escribilo con la característica, por ejemplo 341 555 1234.'

// Largo del número sin el código de país, para los países que se ofrecen en
// el formulario. Un país que no está en la lista solo se controla con el
// largo general de 8 a 15 dígitos (norma E.164).
const LARGOS: Record<string, { nombre: string; largos: number[] }> = {
  '598': { nombre: 'Uruguay', largos: [8] },
  '595': { nombre: 'Paraguay', largos: [9] },
  '591': { nombre: 'Bolivia', largos: [8] },
  '55': { nombre: 'Brasil', largos: [10, 11] },
  '56': { nombre: 'Chile', largos: [9] },
  '34': { nombre: 'España', largos: [9] },
  '39': { nombre: 'Italia', largos: [9, 10] },
  '1': { nombre: 'Estados Unidos', largos: [10] },
}

function validarExtranjero(digitos: string): TelefonoNormalizado {
  if (digitos.length < 8 || digitos.length > 15) {
    return { ok: false, error: MENSAJE }
  }
  const codigo = Object.keys(LARGOS)
    .sort((a, b) => b.length - a.length)
    .find((c) => digitos.startsWith(c))
  if (codigo) {
    const { nombre, largos } = LARGOS[codigo]
    const nacional = digitos.length - codigo.length
    if (!largos.includes(nacional)) {
      return {
        ok: false,
        error: `Un número de ${nombre} tiene ${largos.join(' u ')} dígitos después del +${codigo}.`,
      }
    }
  }
  return { ok: true, valor: `+${digitos}` }
}

export function normalizarTelefono(entrada: string): TelefonoNormalizado {
  const texto = (entrada ?? '').trim()
  let digitos = texto.replace(/\D/g, '')
  if (!digitos) return { ok: false, error: 'El teléfono es obligatorio.' }

  // Internacional que no es de Argentina: se respeta
  if (texto.startsWith('+') && !digitos.startsWith('54')) {
    return validarExtranjero(digitos)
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

// Países que se ofrecen en el campo de teléfono. Argentina va por defecto;
// "Otro" deja escribir cualquier código.
export const PAISES = [
  { codigo: '54', nombre: 'Argentina', bandera: '🇦🇷' },
  { codigo: '598', nombre: 'Uruguay', bandera: '🇺🇾' },
  { codigo: '55', nombre: 'Brasil', bandera: '🇧🇷' },
  { codigo: '56', nombre: 'Chile', bandera: '🇨🇱' },
  { codigo: '595', nombre: 'Paraguay', bandera: '🇵🇾' },
  { codigo: '591', nombre: 'Bolivia', bandera: '🇧🇴' },
  { codigo: '1', nombre: 'Estados Unidos', bandera: '🇺🇸' },
  { codigo: '34', nombre: 'España', bandera: '🇪🇸' },
  { codigo: '39', nombre: 'Italia', bandera: '🇮🇹' },
] as const

export const OTRO_PAIS = 'otro'

// De qué país es un número ya escrito o guardado. Sin "+" es de Argentina.
export function paisDe(valor: string): string {
  const texto = valor.trim()
  if (!texto.startsWith('+')) return '54'
  const digitos = texto.replace(/\D/g, '')
  const pais = [...PAISES]
    .sort((a, b) => b.codigo.length - a.codigo.length)
    .find((p) => digitos.startsWith(p.codigo))
  return pais ? pais.codigo : OTRO_PAIS
}
