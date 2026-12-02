// src/reportes/infrastructure/prisma-fuente-ocupacion.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { IFuenteOcupacion } from '../domain/fuente-ocupacion.port';
import type { DatosOcupacion } from '../domain/reporte-ocupacion';

// TIME y DATE llegan como fechas en UTC
const hora = (d: Date) => d.toISOString().substring(11, 16);
const dia = (d: Date) => d.toISOString().substring(0, 10);

@Injectable()
export class PrismaFuenteOcupacion implements IFuenteOcupacion {
  constructor(private readonly prisma: PrismaService) {}

  async datosOcupacion(
    profesionalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<DatosOcupacion> {
    const [profesional, franjas, bloqueos, turnos] = await Promise.all([
      this.prisma.profesional.findUnique({
        where: { id: profesionalId },
        select: { maxTurnosSimultaneos: true },
      }),
      this.prisma.disponibilidad.findMany({ where: { profesionalId } }),
      this.prisma.bloqueoFecha.findMany({
        where: {
          profesionalId,
          fechaFin: { gte: new Date(dia(desde)) },
          fechaInicio: { lte: new Date(dia(hasta)) },
        },
      }),
      this.prisma.turno.findMany({
        where: {
          profesionalId,
          // el lugar estuvo reservado; los pendientes todavía no ocupan
          estado: { in: ['CONFIRMADO', 'COMPLETADO', 'AUSENTE'] },
          fechaHora: { gte: desde, lt: hasta },
        },
        select: { fechaHora: true, duracionMin: true },
      }),
    ]);
    return {
      maxSimultaneos: profesional?.maxTurnosSimultaneos ?? 1,
      franjas: franjas.map((f) => ({
        diaSemana: f.diaSemana,
        horaInicio: hora(f.horaInicio),
        horaFin: hora(f.horaFin),
      })),
      bloqueos: bloqueos.map((b) => ({
        desde: dia(b.fechaInicio),
        hasta: dia(b.fechaFin),
      })),
      turnos: turnos.map((t) => ({
        inicio: t.fechaHora,
        duracionMin: t.duracionMin,
      })),
    };
  }
}
