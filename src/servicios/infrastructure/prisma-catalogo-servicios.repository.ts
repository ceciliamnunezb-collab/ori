// src/servicios/infrastructure/prisma-catalogo-servicios.repository.ts
import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import type { DatosServicio, ServicioVista } from '../domain/servicio';
import type { ICatalogoServiciosRepository } from '../domain/servicio-repository.port';

@Injectable()
export class PrismaCatalogoServiciosRepository implements ICatalogoServiciosRepository {
  constructor(private readonly prisma: PrismaService) {}

  async listar(profesionalId: string): Promise<ServicioVista[]> {
    const filas = await this.prisma.servicio.findMany({
      where: { profesionalId },
      orderBy: { nombre: 'asc' },
      include: {
        categoria: true,
        _count: { select: { turnoServicios: true } },
      },
    });
    return filas.map((s) => ({
      id: s.id,
      nombre: s.nombre,
      descripcion: s.descripcion,
      categoria: s.categoria?.nombre ?? null,
      duracionMin: s.duracionMin,
      precio: s.precio ? s.precio.toNumber() : null,
      visibilidadPrecio: s.visibilidadPrecio,
      diasSeguimiento: s.diasSeguimiento,
      activo: s.activo,
      cantidadTurnos: s._count.turnoServicios,
    }));
  }

  async categorias() {
    const filas = await this.prisma.servicioCategoria.findMany({
      orderBy: { nombre: 'asc' },
    });
    return filas.map((c) => c.nombre);
  }

  async existe(profesionalId: string, id: string) {
    return (
      (await this.prisma.servicio.count({ where: { id, profesionalId } })) > 0
    );
  }

  async existeNombre(profesionalId: string, nombre: string, salvoId?: string) {
    const n = await this.prisma.servicio.count({
      where: {
        profesionalId,
        nombre: { equals: nombre, mode: 'insensitive' },
        ...(salvoId ? { NOT: { id: salvoId } } : {}),
      },
    });
    return n > 0;
  }

  // La categoría se busca por nombre (sin distinguir mayúsculas) o se crea
  private async categoriaId(nombre: string | null): Promise<string | null> {
    if (!nombre) return null;
    const existente = await this.prisma.servicioCategoria.findFirst({
      where: { nombre: { equals: nombre, mode: 'insensitive' } },
    });
    if (existente) return existente.id;
    return (await this.prisma.servicioCategoria.create({ data: { nombre } }))
      .id;
  }

  private async columnas(datos: DatosServicio) {
    return {
      nombre: datos.nombre,
      descripcion: datos.descripcion,
      categoriaId: await this.categoriaId(datos.categoria),
      duracionMin: datos.duracionMin,
      precio: datos.precio,
      visibilidadPrecio: datos.visibilidadPrecio,
      diasSeguimiento: datos.diasSeguimiento,
      activo: datos.activo,
    };
  }

  async crear(profesionalId: string, datos: DatosServicio) {
    const s = await this.prisma.servicio.create({
      data: { profesionalId, ...(await this.columnas(datos)) },
    });
    return s.id;
  }

  async actualizar(id: string, datos: DatosServicio) {
    await this.prisma.servicio.update({
      where: { id },
      data: await this.columnas(datos),
    });
  }

  cantidadDeTurnos(id: string) {
    return this.prisma.turnoServicio.count({ where: { servicioId: id } });
  }

  async eliminar(id: string) {
    await this.prisma.servicio.delete({ where: { id } });
  }
}
