// src/comun/vigencia.ts
// Filtro de Prisma para los servicios que se ofrecen hoy: sin vigencia o
// con la fecha de hoy dentro de su vigencia (combos de temporada).
// Las vigencias son DATE: se compara con la fecha local de hoy a medianoche UTC.
export function vigenteHoy(ahora: Date = new Date()) {
  const hoy = new Date(
    Date.UTC(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()),
  );
  return {
    AND: [
      { OR: [{ vigenteDesde: null }, { vigenteDesde: { lte: hoy } }] },
      { OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: hoy } }] },
    ],
  };
}
