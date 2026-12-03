// src/clientes/domain/telefono.ts
// RN-17: todo teléfono se normaliza a formato internacional, sin espacios ni
// símbolos, antes de guardarlo o compararlo. Así "0341 15 555-1234",
// "341 5551234" y "+54 9 341 555 1234" son el mismo número (RN-16).
//
// Números argentinos: +549 + característica + número (10 dígitos en total).
// Se aceptan con o sin 0 delante de la característica y con o sin el 15.
// Números de otros países: se escriben con + y se controla el largo según
// el país (por ejemplo, 10 dígitos después del +1 de Estados Unidos).

export type TelefonoNormalizado =
  | { ok: true; valor: string }
  | { ok: false; error: string };

const MENSAJE =
  'El teléfono no es válido: escribilo con la característica, por ejemplo 341 555 1234.';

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
};

function validarExtranjero(digitos: string): TelefonoNormalizado {
  if (digitos.length < 8 || digitos.length > 15) {
    return { ok: false, error: MENSAJE };
  }
  const codigo = Object.keys(LARGOS)
    .sort((a, b) => b.length - a.length)
    .find((c) => digitos.startsWith(c));
  if (codigo) {
    const { nombre, largos } = LARGOS[codigo];
    const nacional = digitos.length - codigo.length;
    if (!largos.includes(nacional)) {
      return {
        ok: false,
        error: `Un número de ${nombre} tiene ${largos.join(' u ')} dígitos después del +${codigo}.`,
      };
    }
  }
  return { ok: true, valor: `+${digitos}` };
}

export function normalizarTelefono(entrada: string): TelefonoNormalizado {
  const texto = (entrada ?? '').trim();
  let digitos = texto.replace(/\D/g, '');
  if (!digitos) return { ok: false, error: 'El teléfono es obligatorio.' };

  // Internacional que no es de Argentina: se respeta
  if (texto.startsWith('+') && !digitos.startsWith('54')) {
    return validarExtranjero(digitos);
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
