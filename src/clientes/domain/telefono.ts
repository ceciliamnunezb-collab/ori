// src/clientes/domain/telefono.ts
// RN-17: todo teléfono se normaliza a formato internacional, sin espacios ni
// símbolos, antes de guardarlo o compararlo. Así "0341 15 555-1234",
// "341 5551234" y "+54 9 341 555 1234" son el mismo número (RN-16).
//
// Números argentinos: +549 + característica + número (10 dígitos en total).
// Se aceptan con o sin 0 delante de la característica y con o sin el 15.
// Números de otros países: se escriben con + y se guardan tal cual.

export type TelefonoNormalizado =
  | { ok: true; valor: string }
  | { ok: false; error: string };

const MENSAJE =
  'El teléfono no es válido: escribilo con la característica, por ejemplo 341 555 1234.';

export function normalizarTelefono(entrada: string): TelefonoNormalizado {
  const texto = (entrada ?? '').trim();
  let digitos = texto.replace(/\D/g, '');
  if (!digitos) return { ok: false, error: 'El teléfono es obligatorio.' };

  // Internacional que no es de Argentina: se respeta
  if (texto.startsWith('+') && !digitos.startsWith('54')) {
    return digitos.length >= 8 && digitos.length <= 15
      ? { ok: true, valor: `+${digitos}` }
      : { ok: false, error: MENSAJE };
  }

  if (digitos.startsWith('54')) {
    digitos = digitos.slice(2);
    if (digitos.startsWith('9')) digitos = digitos.slice(1);
  }
  if (digitos.startsWith('0')) digitos = digitos.slice(1);

  // Con el 15 son 12 dígitos: se saca el 15 que sigue a la característica
  // (2, 3 o 4 dígitos según la zona: 11 Buenos Aires, 341 Rosario, 3464…)
  if (digitos.length === 12) {
    for (const largo of [2, 3, 4]) {
      if (digitos.slice(largo, largo + 2) === '15') {
        digitos = digitos.slice(0, largo) + digitos.slice(largo + 2);
        break;
      }
    }
  }

  return digitos.length === 10
    ? { ok: true, valor: `+549${digitos}` }
    : { ok: false, error: MENSAJE };
}
