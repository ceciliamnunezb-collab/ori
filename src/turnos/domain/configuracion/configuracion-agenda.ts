// src/turnos/domain/configuracion/configuracion-agenda.ts
// Reglas de la configuración de la agenda del profesional. Son las que después
// usan las validaciones del turno: capacidad (RN-03), horario de atención
// (RN-23) y fechas bloqueadas.

export const MAX_SIMULTANEOS_PERMITIDO = 10;
export const DIAS_SEMANA = [
  'domingo',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábado',
];

export interface Franja {
  diaSemana: number; // 0=domingo … 6=sábado
  horaInicio: string; // "09:00"
  horaFin: string; // "13:00"
}

export interface NuevoBloqueo {
  fechaInicio: string; // "2026-12-24"
  fechaFin: string; // "2026-12-26"
  motivo: string;
}

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

// RN-03: cuántas clientas atiende a la vez
export function validarMaxSimultaneos(valor: unknown): string[] {
  if (
    typeof valor !== 'number' ||
    !Number.isInteger(valor) ||
    valor < 1 ||
    valor > MAX_SIMULTANEOS_PERMITIDO
  ) {
    return [
      `Los turnos simultáneos tienen que ser un número entero entre 1 y ${MAX_SIMULTANEOS_PERMITIDO}.`,
    ];
  }
  return [];
}

// RN-23: cada franja termina después de empezar; las de un mismo día no se pisan
export function validarFranjas(franjas: Franja[]): string[] {
  const errores: string[] = [];
  for (const f of franjas) {
    const dia = DIAS_SEMANA[f.diaSemana];
    if (!Number.isInteger(f.diaSemana) || dia === undefined) {
      errores.push('Hay una franja con un día inválido.');
      continue;
    }
    if (!HORA.test(f.horaInicio) || !HORA.test(f.horaFin)) {
      errores.push(
        `El ${dia} tiene una hora con formato inválido (usá HH:MM).`,
      );
      continue;
    }
    if (f.horaFin <= f.horaInicio) {
      errores.push(
        `El ${dia}, la franja de ${f.horaInicio} a ${f.horaFin} tiene que terminar después de empezar.`,
      );
    }
  }
  if (errores.length) return errores;

  for (let d = 0; d < 7; d++) {
    const delDia = franjas
      .filter((f) => f.diaSemana === d)
      .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
    for (let i = 1; i < delDia.length; i++) {
      if (delDia[i].horaInicio < delDia[i - 1].horaFin) {
        errores.push(
          `El ${DIAS_SEMANA[d]}, las franjas ${delDia[i - 1].horaInicio}–${delDia[i - 1].horaFin} y ${delDia[i].horaInicio}–${delDia[i].horaFin} se superponen.`,
        );
      }
    }
  }
  return errores;
}

// Fechas bloqueadas (vacaciones, feriados): rango válido, no vencido y con motivo
export function validarBloqueo(b: NuevoBloqueo, hoy: string): string[] {
  const errores: string[] = [];
  if (!FECHA.test(b.fechaInicio ?? '') || !FECHA.test(b.fechaFin ?? '')) {
    return ['Las fechas del bloqueo son inválidas.'];
  }
  if (b.fechaFin < b.fechaInicio) {
    errores.push('La fecha "hasta" no puede ser anterior a la fecha "desde".');
  }
  if (b.fechaFin < hoy) {
    errores.push('No se puede bloquear un período que ya pasó.');
  }
  const motivo = (b.motivo ?? '').trim();
  if (!motivo) errores.push('Indicá el motivo del bloqueo.');
  if (motivo.length > 100) {
    errores.push('El motivo puede tener hasta 100 caracteres.');
  }
  return errores;
}
