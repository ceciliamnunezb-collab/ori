// src/turnos/infrastructure/prisma-configuracion-agenda.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type {
  Franja,
  NuevoBloqueo,
} from '../domain/configuracion/configuracion-agenda';
import type {
  ConfiguracionAgenda,
  IConfiguracionAgendaRepository,
} from '../domain/puertos/configuracion-agenda.port';

// Columnas @db.Time y @db.Date: Prisma las maneja como Date en UTC.
const aHora = (h: string) => new Date(`1970-01-01T${h}:00.000Z`);
const deHora = (d: Date) => d.toISOString().substring(11, 16);
const aFecha = (f: string) => new Date(`${f}T00:00:00.000Z`);
const deFecha = (d: Date) => d.toISOString().substring(0, 10);

@Injectable()
export class PrismaConfiguracionAgendaRepository implements IConfiguracionAgendaRepository {
  constructor(private readonly prisma: PrismaService) {}

  async obtener(
    profesionalId: string,
    hoy: string,
  ): Promise<ConfiguracionAgenda | null> {
    const p = await this.prisma.profesional.findUnique({
      where: { id: profesionalId },
      include: {
        disponibilidad: {
          orderBy: [{ diaSemana: 'asc' }, { horaInicio: 'asc' }],
        },
        bloqueos: {
          where: { fechaFin: { gte: aFecha(hoy) } },
          orderBy: { fechaInicio: 'asc' },
        },
      },
    });
    if (!p) return null;
    return {
      maxSimultaneos: p.maxTurnosSimultaneos,
      franjas: p.disponibilidad.map((f) => ({
        diaSemana: f.diaSemana,
        horaInicio: deHora(f.horaInicio),
        horaFin: deHora(f.horaFin),
      })),
      bloqueos: p.bloqueos.map((b) => ({
        id: b.id,
        fechaInicio: deFecha(b.fechaInicio),
        fechaFin: deFecha(b.fechaFin),
        motivo: b.motivo ?? '',
      })),
    };
  }

  async guardarMaxSimultaneos(profesionalId: string, max: number) {
    await this.prisma.profesional.update({
      where: { id: profesionalId },
      data: { maxTurnosSimultaneos: max },
    });
  }

  // El horario se reemplaza completo, en una sola transacción
  async reemplazarFranjas(profesionalId: string, franjas: Franja[]) {
    await this.prisma.$transaction([
      this.prisma.disponibilidad.deleteMany({ where: { profesionalId } }),
      this.prisma.disponibilidad.createMany({
        data: franjas.map((f) => ({
          profesionalId,
          diaSemana: f.diaSemana,
          horaInicio: aHora(f.horaInicio),
          horaFin: aHora(f.horaFin),
        })),
      }),
    ]);
  }

  async agregarBloqueo(profesionalId: string, b: NuevoBloqueo) {
    const fila = await this.prisma.bloqueoFecha.create({
      data: {
        profesionalId,
        fechaInicio: aFecha(b.fechaInicio),
        fechaFin: aFecha(b.fechaFin),
        motivo: b.motivo,
      },
    });
    return fila.id;
  }

  async eliminarBloqueo(profesionalId: string, id: string) {
    const r = await this.prisma.bloqueoFecha.deleteMany({
      where: { id, profesionalId },
    });
    return r.count > 0;
  }
}
