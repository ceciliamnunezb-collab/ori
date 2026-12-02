// src/reportes/infrastructure/prisma-fuente-ingresos.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { CobroParaReporte } from '../domain/reporte-ingresos';
import type { IFuenteIngresos } from '../domain/fuente-ingresos.port';

@Injectable()
export class PrismaFuenteIngresos implements IFuenteIngresos {
  constructor(private readonly prisma: PrismaService) {}

  async cobrosEntre(
    profesionalId: string,
    desde: Date,
    hasta: Date,
  ): Promise<CobroParaReporte[]> {
    const filas = await this.prisma.cobro.findMany({
      where: {
        fechaHora: { gte: desde, lt: hasta },
        turno: { profesionalId },
      },
      orderBy: { fechaHora: 'asc' },
      include: {
        turno: {
          include: {
            cliente: { select: { nombre: true } },
            turnoServicios: {
              include: { servicio: { select: { nombre: true } } },
            },
          },
        },
      },
    });
    return filas.map((c) => ({
      fechaHora: c.fechaHora,
      importe: c.importe.toNumber(),
      medioPago: c.medioPago,
      transferenciaVerificada: c.transferenciaVerificada,
      clienta: c.turno.cliente.nombre,
      servicios: c.turno.turnoServicios.map((ts) => ({
        id: ts.servicioId,
        nombre: ts.servicio.nombre,
        precioAplicado: ts.precioAplicado ? ts.precioAplicado.toNumber() : null,
      })),
    }));
  }

  serviciosDelProfesional(profesionalId: string) {
    return this.prisma.servicio.findMany({
      where: { profesionalId },
      orderBy: { nombre: 'asc' },
      select: { id: true, nombre: true },
    });
  }
}
