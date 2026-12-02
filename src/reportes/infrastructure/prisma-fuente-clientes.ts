// src/reportes/infrastructure/prisma-fuente-clientes.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { IFuenteClientes } from '../domain/fuente-clientes.port';
import type { ClienteConVisitas } from '../domain/reporte-inactivos';

@Injectable()
export class PrismaFuenteClientes implements IFuenteClientes {
  constructor(private readonly prisma: PrismaService) {}

  async clientesConVisitas(
    profesionalId: string,
    ahora: Date,
  ): Promise<ClienteConVisitas[]> {
    const filas = await this.prisma.cliente.findMany({
      where: { turnos: { some: { profesionalId, estado: 'COMPLETADO' } } },
      select: {
        id: true,
        nombre: true,
        telefono: true,
        esHabitual: true,
        turnos: {
          where: {
            profesionalId,
            OR: [
              { estado: 'COMPLETADO' },
              {
                estado: { in: ['PENDIENTE', 'CONFIRMADO'] },
                fechaHora: { gte: ahora },
              },
            ],
          },
          select: {
            estado: true,
            fechaHora: true,
            turnoServicios: {
              select: { servicio: { select: { nombre: true } } },
            },
          },
        },
      },
    });
    return filas.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
      esHabitual: c.esHabitual,
      visitas: c.turnos
        .filter((t) => t.estado === 'COMPLETADO')
        .map((t) => ({
          fecha: t.fechaHora,
          servicios: t.turnoServicios.map((ts) => ts.servicio.nombre),
        })),
      tieneTurnoProximo: c.turnos.some((t) => t.estado !== 'COMPLETADO'),
    }));
  }
}
