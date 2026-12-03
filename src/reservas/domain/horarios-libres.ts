// src/reservas/domain/horarios-libres.ts
// Portal de reservas: qué horarios puede pedir una clienta para un servicio.
// Función pura (se prueba sin base). Aplica las mismas reglas que el
// validador de turnos, para no ofrecer un horario que después se rechace:
//  - no en el pasado (RN de fecha no pasada)
//  - dentro de la ventana de reserva (RN-18)
//  - el día no está bloqueado y el negocio atiende ese día (disponibilidad)
//  - el turno ENTERO entra en la franja: empieza y termina adentro
//  - no supera el máximo de turnos simultáneos (RN-03)
// Las horas son locales (las del negocio), como en las reglas del validador.

export interface Franja {
  diaSemana: number; // 0 = domingo
  horaInicio: string; // "09:00"
  horaFin: string; // "13:00"
}

export interface Bloqueo {
  desde: string; // "2026-12-24"
  hasta: string; // "2026-12-26"
}

export interface Ocupado {
  turnoId?: string;
  clienteId?: string;
  inicio: Date;
  duracionMin: number;
}

export interface DiaLibre {
  fecha: string; // "2026-12-04"
  horarios: string[]; // ["09:00", "09:30", ...]; vacío si no hay lugar
}

export interface ParametrosHorarios {
  ahora: Date;
  ventanaDias: number;
  intervaloMin: number;
  duracionMin: number;
  maxSimultaneos: number;
  franjas: Franja[];
  bloqueos: Bloqueo[];
  ocupados: Ocupado[];
}

const dosDigitos = (n: number) => String(n).padStart(2, '0');

export const claveDia = (d: Date) =>
  `${d.getFullYear()}-${dosDigitos(d.getMonth() + 1)}-${dosDigitos(d.getDate())}`;

export const claveHora = (d: Date) =>
  `${dosDigitos(d.getHours())}:${dosDigitos(d.getMinutes())}`;

const aMinutos = (hora: string) => {
  const [h, m] = hora.split(':').map(Number);
  return h * 60 + m;
};

// Un día y una hora locales -> Date
export function fechaLocal(dia: string, hora: string): Date {
  const [a, m, d] = dia.split('-').map(Number);
  const [hh, mm] = hora.split(':').map(Number);
  return new Date(a, m - 1, d, hh, mm, 0, 0);
}

export function horariosLibres(p: ParametrosHorarios): DiaLibre[] {
  const limite = new Date(p.ahora);
  limite.setDate(limite.getDate() + p.ventanaDias);
  const paso = Math.max(5, p.intervaloMin);
  const dias: DiaLibre[] = [];

  const dia = new Date(p.ahora);
  dia.setHours(0, 0, 0, 0);
  while (dia <= limite) {
    const clave = claveDia(dia);
    const bloqueado = p.bloqueos.some(
      (b) => b.desde <= clave && clave <= b.hasta,
    );
    const horarios: string[] = [];

    if (!bloqueado) {
      const franjas = p.franjas
        .filter((f) => f.diaSemana === dia.getDay())
        .sort((a, b) => a.horaInicio.localeCompare(b.horaInicio));
      for (const f of franjas) {
        const fin = aMinutos(f.horaFin);
        for (
          let m = aMinutos(f.horaInicio);
          m + p.duracionMin <= fin;
          m += paso
        ) {
          const inicio = new Date(dia);
          inicio.setHours(Math.floor(m / 60), m % 60, 0, 0);
          if (inicio <= p.ahora || inicio > limite) continue;
          if (
            cuantosSeSolapan(inicio, p.duracionMin, p.ocupados) >=
            p.maxSimultaneos
          ) {
            continue;
          }
          const hora = claveHora(inicio);
          if (!horarios.includes(hora)) horarios.push(hora);
        }
      }
    }

    dias.push({ fecha: clave, horarios });
    dia.setDate(dia.getDate() + 1);
  }
  return dias;
}

// Igual que la consulta de superposición: se pisan si uno empieza antes de
// que el otro termine
function cuantosSeSolapan(
  inicio: Date,
  duracionMin: number,
  ocupados: Ocupado[],
) {
  const fin = inicio.getTime() + duracionMin * 60_000;
  return ocupados.filter((o) => {
    const oInicio = o.inicio.getTime();
    const oFin = oInicio + o.duracionMin * 60_000;
    return oInicio < fin && oFin > inicio.getTime();
  }).length;
}
