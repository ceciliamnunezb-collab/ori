// src/negocio/infrastructure/prisma-negocio.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { DatosNegocio } from '../domain/negocio';
import type { INegocioRepository } from '../domain/negocio-repository.port';

const deHora = (d: Date) => d.toISOString().substring(11, 16);

@Injectable()
export class PrismaNegocioRepository implements INegocioRepository {
  constructor(private readonly prisma: PrismaService) {}

  async datos(profesionalId: string): Promise<DatosNegocio | null> {
    const fila = await this.prisma.profesional.findUnique({
      where: { id: profesionalId },
      select: {
        nombreNegocio: true,
        telefono: true,
        email: true,
        instagram: true,
        threads: true,
        direcciones: {
          orderBy: { orden: 'asc' },
          select: { direccion: true, aclaracion: true },
        },
      },
    });
    return fila;
  }

  async horario(profesionalId: string) {
    const filas = await this.prisma.disponibilidad.findMany({
      where: { profesionalId },
    });
    return filas.map((f) => ({
      diaSemana: f.diaSemana,
      horaInicio: deHora(f.horaInicio),
      horaFin: deHora(f.horaFin),
    }));
  }

  // Las direcciones se reemplazan todas juntas, en el orden en que llegan
  async guardar(profesionalId: string, datos: DatosNegocio) {
    const { direcciones, ...resto } = datos;
    await this.prisma.$transaction([
      this.prisma.profesional.update({
        where: { id: profesionalId },
        data: resto,
      }),
      this.prisma.direccionNegocio.deleteMany({ where: { profesionalId } }),
      this.prisma.direccionNegocio.createMany({
        data: direcciones.map((d, orden) => ({ ...d, orden, profesionalId })),
      }),
    ]);
  }
}
