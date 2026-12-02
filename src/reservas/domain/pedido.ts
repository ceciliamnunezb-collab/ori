// src/reservas/domain/pedido.ts
// Lo que manda la clienta desde el portal. Se valida antes de tocar la base.
import { normalizarTelefono } from '../../clientes/domain/telefono';

export interface PedidoTurno {
  servicioIds: string[]; // uno o más servicios, en el orden elegido
  fechaHora: Date;
  nombre: string;
  telefono: string; // normalizado (RN-17)
  comentario: string | null;
}

const texto = (v: unknown) =>
  typeof v === 'string' ? v.trim().replace(/\s+/g, ' ') : '';

export function validarPedido(entrada: Record<string, unknown>): {
  pedido: PedidoTurno | null;
  errores: string[];
} {
  const errores: string[] = [];

  const servicioIds = leerServicioIds(entrada);
  if (servicioIds.length === 0) errores.push('Elegí al menos un servicio.');
  else if (servicioIds.length > 10)
    errores.push('Podés elegir hasta 10 servicios por turno.');

  const fechaHora = new Date(texto(entrada.fechaHora));
  if (Number.isNaN(fechaHora.getTime()))
    errores.push('Elegí el día y la hora.');

  const nombre = texto(entrada.nombre);
  if (nombre.length < 2) errores.push('Escribí tu nombre.');
  else if (nombre.length > 80)
    errores.push('El nombre puede tener hasta 80 caracteres.');

  const t = normalizarTelefono(texto(entrada.telefono));
  if (!t.ok) errores.push(t.error);

  const comentario = texto(entrada.comentario) || null;
  if (comentario && comentario.length > 300) {
    errores.push('El comentario puede tener hasta 300 caracteres.');
  }

  if (errores.length > 0 || !t.ok) return { pedido: null, errores };
  return {
    errores,
    pedido: { servicioIds, fechaHora, nombre, telefono: t.valor, comentario },
  };
}

// servicioIds: ["a","b"] o "a,b"; también acepta el servicioId de antes.
// Sin repetidos y en el orden elegido.
export function leerServicioIds(entrada: Record<string, unknown>): string[] {
  const crudo = entrada.servicioIds ?? entrada.servicioId;
  const lista = Array.isArray(crudo)
    ? crudo
    : typeof crudo === 'string'
      ? crudo.split(',')
      : [];
  const ids = lista
    .filter((x): x is string => typeof x === 'string')
    .map((x) => x.trim())
    .filter(Boolean);
  return [...new Set(ids)];
}
