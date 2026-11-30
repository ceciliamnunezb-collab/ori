// src/turnos/application/consultar-agenda.use-case.ts
// Agenda de un período: los turnos con su cliente y servicios, marcando
// cuántos turnos activos se superponen con cada uno (RN-03). La superposición
// es válida mientras no supere el máximo de turnos simultáneos del profesional;
// la agenda la muestra para que la profesional vea cómo se reparte el tiempo.
import { Inject, Injectable } from '@nestjs/common';
import type {
  IConsultaAgenda,
  TurnoAgenda,
} from '../domain/puertos/consulta-agenda.port';
import type { IDisponibilidadRepository } from '../domain/puertos/disponibilidad-repository.port';
import { ResultadoOperacion } from './resultado-operacion';

export const MAX_DIAS_AGENDA = 62; // dos meses: alcanza para la vista mensual

export interface TurnoEnAgenda extends TurnoAgenda {
  fin: Date;
  simultaneos: number; // turnos activos que se superponen con este
  maxSimultaneos: number; // capacidad del profesional (RN-03)
}

const ACTIVOS = new Set(['PENDIENTE', 'CONFIRMADO']);

// Función pura: se prueba sin base de datos.
export function marcarSuperposiciones(
  turnos: TurnoAgenda[],
  maxPorProfesional: Map<string, number>,
): TurnoEnAgenda[] {
  const conFin = turnos.map((t) => ({
    ...t,
    fin: new Date(t.fechaHora.getTime() + t.duracionMin * 60_000),
  }));
  return conFin.map((t) => {
    const simultaneos = !ACTIVOS.has(t.estado)
      ? 0
      : conFin.filter(
          (o) =>
            o.id !== t.id &&
            o.profesionalId === t.profesionalId &&
            ACTIVOS.has(o.estado) &&
            o.fechaHora < t.fin &&
            o.fin > t.fechaHora,
        ).length;
    return {
      ...t,
      simultaneos,
      maxSimultaneos: maxPorProfesional.get(t.profesionalId) ?? 1,
    };
  });
}

@Injectable()
export class ConsultarAgendaUseCase {
  constructor(
    @Inject('IConsultaAgenda') private readonly consulta: IConsultaAgenda,
    @Inject('IDisponibilidadRepository')
    private readonly disponibilidad: IDisponibilidadRepository,
  ) {}

  async ejecutar(
    desde: Date,
    hasta: Date,
  ): Promise<ResultadoOperacion<TurnoEnAgenda[]>> {
    if (hasta <= desde) {
      return ResultadoOperacion.fallo([
        'La fecha "hasta" tiene que ser posterior a "desde".',
      ]);
    }
    const dias = (hasta.getTime() - desde.getTime()) / 86_400_000;
    if (dias > MAX_DIAS_AGENDA) {
      return ResultadoOperacion.fallo([
        `La agenda se consulta de a ${MAX_DIAS_AGENDA} días como máximo.`,
      ]);
    }
    const turnos = await this.consulta.turnosEntre(desde, hasta);
    const maximos = new Map<string, number>();
    for (const id of new Set(turnos.map((t) => t.profesionalId))) {
      maximos.set(id, await this.disponibilidad.obtenerMaxSimultaneos(id));
    }
    return ResultadoOperacion.ok(marcarSuperposiciones(turnos, maximos));
  }
}
