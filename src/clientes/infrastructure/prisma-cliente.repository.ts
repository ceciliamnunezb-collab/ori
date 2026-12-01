// src/clientes/infrastructure/prisma-cliente.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { ClienteVista, DatosCliente } from '../domain/cliente';
import type { IClienteRepository } from '../domain/cliente-repository.port';

const aFecha = (f: string | null) =>
  f ? new Date(`${f}T00:00:00.000Z`) : null;

@Injectable()
export class PrismaClienteRepository implements IClienteRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(): Promise<ClienteVista[]> {
    const filas = await this.prisma.cliente.findMany({
      orderBy: { nombre: 'asc' },
      include: {
        _count: { select: { turnos: true } },
        turnos: {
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
      fechaNacimiento: c.fechaNacimiento
        ? c.fechaNacimiento.toISOString().slice(0, 10)
        : null,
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
      data: { ...datos, fechaNacimiento: aFecha(datos.fechaNacimiento) },
    });
    return c.id;
  }

  async actualizar(id: string, datos: DatosCliente) {
    await this.prisma.cliente.update({
      where: { id },
      data: { ...datos, fechaNacimiento: aFecha(datos.fechaNacimiento) },
    });
  }

  cantidadDeTurnos(id: string) {
    return this.prisma.turno.count({ where: { clienteId: id } });
  }

  async eliminar(id: string) {
    await this.prisma.cliente.delete({ where: { id } });
  }
}
