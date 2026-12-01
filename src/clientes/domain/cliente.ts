// src/clientes/domain/cliente.ts
// Validación de los datos de una clienta (ABM de clientes).
import { normalizarTelefono } from './telefono';

export interface DatosCliente {
  nombre: string;
  telefono: string; // ya normalizado (RN-17)
  email: string | null;
  fechaNacimiento: string | null; // "1990-05-14"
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

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// Devuelve los datos limpios o la lista de errores
export function validarCliente(
  entrada: Partial<Record<keyof DatosCliente, unknown>>,
  hoy: string,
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

  const fechaNacimiento = texto(entrada.fechaNacimiento).trim() || null;
  if (
    fechaNacimiento &&
    (!FECHA.test(fechaNacimiento) || fechaNacimiento >= hoy)
  ) {
    errores.push('La fecha de nacimiento no es válida.');
  }

  return {
    errores,
    datos: {
      nombre,
      telefono: tel.ok ? tel.valor : '',
      email,
      fechaNacimiento,
      esHabitual: entrada.esHabitual === true,
      aceptaPromociones: entrada.aceptaPromociones === true,
    },
  };
}
