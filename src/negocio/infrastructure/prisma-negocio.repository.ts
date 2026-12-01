// src/negocio/infrastructure/prisma-negocio.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { DatosNegocio } from '../domain/negocio';
import type { INegocioRepository } from '../domain/negocio-repository.port';

const deHora = (d: Date) => d.toISOString().substring(11, 16);

@Injectable()
export class PrismaNegocioRepository implements INegocioRepository {
  constructor(private readonly prisma: PrismaService) {}

  datos(profesionalId: string): Promise<DatosNegocio | null> {
    return this.prisma.profesional.findUnique({
      where: { id: profesionalId },
      select: {
        nombreNegocio: true,
        direccion: true,
        telefono: true,
        email: true,
        instagram: true,
        threads: true,
      },
    });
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

  async guardar(profesionalId: string, datos: DatosNegocio) {
    await this.prisma.profesional.update({
      where: { id: profesionalId },
      data: datos,
    });
  }
}
