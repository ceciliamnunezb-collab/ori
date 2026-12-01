// src/clientes/infrastructure/prisma-cliente.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { ContextoPedido } from '../../comun/contexto-pedido';
import type {
  ClienteVista,
  DatosCliente,
  VisitaCliente,
} from '../domain/cliente';
import type { IClienteRepository } from '../domain/cliente-repository.port';

@Injectable()
export class PrismaClienteRepository implements IClienteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(): Promise<ClienteVista[]> {
    const filas = await this.prisma.cliente.findMany({
      orderBy: { nombre: 'asc' },
      include: {
        _count: { select: { turnos: true } },
        // Última visita: el turno más reciente que ya pasó (no los futuros)
        turnos: {
          where: { fechaHora: { lte: new Date() } },
          select: { fechaHora: true },
          orderBy: { fechaHora: 'desc' },
          take: 1,
        },
      },
    });
    return filas.map((c) => ({
      id: c.id,
      nombre: c.nombre,
      telefono: c.telefono,
      email: c.email,
      cumpleDia: c.cumpleDia,
      cumpleMes: c.cumpleMes,
      esHabitual: c.esHabitual,
      aceptaPromociones: c.aceptaPromociones,
      cantidadTurnos: c._count.turnos,
      ultimoTurno: c.turnos[0]?.fechaHora.toISOString() ?? null,
    }));
  }

  async existe(id: string) {
    return (await this.prisma.cliente.count({ where: { id } })) > 0;
  }

  async duenoDelTelefono(telefono: string, salvoId?: string) {
    const c = await this.prisma.cliente.findUnique({
      where: { telefono },
      select: { id: true },
    });
    return c && c.id !== salvoId ? c.id : null;
  }

  async crear(datos: DatosCliente) {
    const c = await this.prisma.cliente.create({
      data: { ...datos, modificadoPorId: ContextoPedido.usuarioId() }, // auditoría
    });
    return c.id;
  }

  async actualizar(id: string, datos: DatosCliente) {
    await this.prisma.cliente.update({
      where: { id },
      data: { ...datos, modificadoPorId: ContextoPedido.usuarioId() }, // auditoría
    });
  }

  cantidadDeTurnos(id: string) {
    return this.prisma.turno.count({ where: { clienteId: id } });
  }

  // La baja se hace en una transacción que le avisa a la base quién la
  // hace (variable ori.usuario_id), para que la registre la auditoría.
  async eliminar(id: string) {
    await this.prisma.$transaction([
      this.prisma
        .$executeRaw`SELECT set_config('ori.usuario_id', ${ContextoPedido.usuarioId() ?? ''}, true)`,
      this.prisma.cliente.delete({ where: { id } }),
    ]);
  }

  async historial(id: string): Promise<VisitaCliente[]> {
    const turnos = await this.prisma.turno.findMany({
      where: { clienteId: id },
      orderBy: { fechaHora: 'desc' },
      include: {
        turnoServicios: { include: { servicio: { select: { nombre: true } } } },
        cobro: { select: { importe: true, medioPago: true } },
      },
    });
    return turnos.map((t) => ({
      turnoId: t.id,
      fechaHora: t.fechaHora.toISOString(),
      estado: t.estado,
      servicios: t.turnoServicios.map((ts) => ts.servicio.nombre),
      observaciones: t.observaciones,
      detalleServicio: t.detalleServicio,
      cobro: t.cobro
        ? { importe: t.cobro.importe.toNumber(), medioPago: t.cobro.medioPago }
        : null,
    }));
  }
}
