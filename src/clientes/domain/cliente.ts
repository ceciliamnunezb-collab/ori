// src/clientes/domain/cliente.ts
// Validación de los datos de una clienta (ABM de clientes).
import { normalizarTelefono } from './telefono';

export interface DatosCliente {
  nombre: string;
  telefono: string; // ya normalizado (RN-17)
  email: string | null;
  cumpleDia: number | null; // cumpleaños sin año (para el saludo)
  cumpleMes: number | null;
  esHabitual: boolean;
  aceptaPromociones: boolean;
}

export interface ClienteVista extends DatosCliente {
  id: string;
  cantidadTurnos: number;
  ultimoTurno: string | null; // ISO
}

// Solo se aceptan textos (o números, para el teléfono); lo demás cuenta como vacío
const texto = (v: unknown): string =>
  typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '';

// Una visita en la ficha de la clienta
export interface VisitaCliente {
  turnoId: string;
  fechaHora: string;
  estado: string;
  servicios: string[];
  observaciones: string | null; // lo que se anotó al dar el turno
  detalleServicio: string | null; // RN-22: qué se hizo
  cobro: { importe: number; medioPago: string } | null;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DIAS_POR_MES = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];

// El 29 de febrero se acepta: hay quien cumple ese día
export function cumpleValido(dia: number, mes: number): boolean {
  return (
    Number.isInteger(dia) &&
    Number.isInteger(mes) &&
    mes >= 1 &&
    mes <= 12 &&
    dia >= 1 &&
    dia <= DIAS_POR_MES[mes - 1]
  );
}

// Devuelve los datos limpios o la lista de errores
export function validarCliente(
  entrada: Partial<Record<keyof DatosCliente, unknown>>,
): { datos: DatosCliente; errores: string[] } {
  const errores: string[] = [];
  const nombre = texto(entrada.nombre).trim();
  if (!nombre) errores.push('El nombre es obligatorio.');
  if (nombre.length > 80)
    errores.push('El nombre puede tener hasta 80 caracteres.');

  const tel = normalizarTelefono(texto(entrada.telefono));
  if (!tel.ok) errores.push(tel.error);

  const email = texto(entrada.email).trim().toLowerCase() || null;
  if (email && !EMAIL.test(email)) errores.push('El email no es válido.');

  // Cumpleaños: día y mes, sin año. Los dos o ninguno.
  const cumpleDia =
    entrada.cumpleDia == null || entrada.cumpleDia === ''
      ? null
      : Number(entrada.cumpleDia);
  const cumpleMes =
    entrada.cumpleMes == null || entrada.cumpleMes === ''
      ? null
      : Number(entrada.cumpleMes);
  if ((cumpleDia === null) !== (cumpleMes === null)) {
    errores.push('Para el cumpleaños, indicá el día y el mes.');
  } else if (
    cumpleDia !== null &&
    cumpleMes !== null &&
    !cumpleValido(cumpleDia, cumpleMes)
  ) {
    errores.push('El cumpleaños no es una fecha válida.');
  }

  return {
    errores,
    datos: {
      nombre,
      telefono: tel.ok ? tel.valor : '',
      email,
      cumpleDia,
      cumpleMes,
      esHabitual: entrada.esHabitual === true,
      aceptaPromociones: entrada.aceptaPromociones === true,
    },
  };
}
